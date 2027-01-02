// SPDX-License-Identifier: GPL-3.0-or-later
// One relay process for this private directory. No visitor IDs or polling.
'use strict'
const { createHash, randomBytes, timingSafeEqual } = require('node:crypto')
const fs = require('node:fs')
const { join, resolve } = require('node:path')
const readFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK
const digest = text => createHash('sha256').update(text, 'utf8').digest('hex')
const hex = text => typeof text === 'string' && /^[0-9a-f]{64}$/.test(text)
const matches = (a, b) => hex(a) && hex(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const day = 86400000
const since = '2027-01-02'
const dateInShanghai = ms => new Date(ms + 8 * 3600000).toISOString().slice(0, 10)

// Enable only when an administrator provisioned a private, regular ticket file.
// The administrator writes {digest, expiresAt} with expiry in Unix milliseconds.
function readPrivate(file) {
  let fd
  try {
    fd = fs.openSync(file, readFlags)
    const st = fs.fstatSync(fd)
    if (!st.isFile() || st.size > 512 || (st.mode & 0o077) || st.nlink !== 1) return null
    return JSON.parse(fs.readFileSync(fd, 'utf8'))
  } catch { return null }
  finally { if (fd !== undefined) fs.closeSync(fd) }
}

// Only complete responses generate a YYYY-MM-DD line. Use a bounded snapshot:
// appends after the initial stat are included on the next explicit request.
async function countDownloads(file, now) {
  const current = dateInShanghai(now), previous = dateInShanghai(now - day)
  const firstOfWeek = dateInShanghai(now - 6 * day)
  const counts = { version: '07', total: 0, today: 0, yesterday: 0, week: 0, since }
  const handle = await fs.promises.open(file, readFlags)
  try {
    const stat = await handle.stat()
    if (!stat.isFile() || stat.size % 11 !== 0) throw Error('Invalid download ledger')
    const buf = Buffer.alloc(11 * 4096)
    let last = ''
    for (let pos = 0; pos < stat.size;) {
      const size = Math.min(buf.length, stat.size - pos)
      let filled = 0
      while (filled < size) {
        const { bytesRead } = await handle.read(buf, filled, size - filled, pos + filled)
        if (!bytesRead) throw Error('Truncated download ledger')
        filled += bytesRead
      }
      for (let i = 0; i < size; i += 11) {
        const date = buf.toString('latin1', i, i + 10)
        if (buf[i + 10] !== 10) throw Error('Invalid download ledger')
        if (date !== last) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < since || date > current ||
              new Date(date).toISOString().slice(0, 10) !== date) throw Error('Invalid date')
          last = date
        }
        counts.total++
        if (date === current) counts.today++
        if (date === previous) counts.yesterday++
        if (date >= firstOfWeek) counts.week++
      }
      pos += size
    }
    return counts
  } finally { await handle.close() }
}

function createOwner({ dir, now = Date.now }) {
  const root = resolve(dir)
  const ticket = join(root, 'owner-ticket.json'), session = join(root, 'owner-session.json')
  const ledger = join(root, '..', 'downloads-07.log')
  const authorized = key => matches(readPrivate(session)?.digest, key)
  return async function ownerStats({ route, key, res }) {
    function reply(status, payload = { ok: false }) {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, no-transform' })
      res.end(JSON.stringify(payload))
    }
    try {
      if (route === 'POST /v1/owner/claim') {
        const pending = readPrivate(ticket)
        if (!matches(pending?.digest, key) || !Number.isSafeInteger(pending.expiresAt) ||
            pending.expiresAt <= now()) return reply(401)
        // No await across verification, consumption and replacement. A second
        // claim cannot replay this ticket, including after a process restart.
        const token = randomBytes(32).toString('hex')
        const temp = session + '.' + randomBytes(16).toString('hex')
        fs.writeFileSync(temp, JSON.stringify({ digest: digest(token) }),
          { flag: 'wx', mode: 0o600, flush: true })
        try {
          fs.unlinkSync(ticket)
          fs.renameSync(temp, session)
        } catch (e) {
          fs.unlinkSync(temp)
          throw e
        }
        return reply(200, { token })
      }
      if (!authorized(key)) return reply(401)
      if (route === 'DELETE /v1/owner/stats') {
        fs.unlinkSync(session)
        return reply(200, { ok: true })
      }
      if (route !== 'GET /v1/owner/stats') return reply(401)
      const counts = await countDownloads(ledger, now())
      // The owner may have revoked or replaced this session during file I/O.
      return authorized(key) ? reply(200, counts) : reply(401)
    } catch { return reply(503) }
  }
}
module.exports = { createOwner }
