// SPDX-License-Identifier: GPL-3.0-or-later
// One relay process per private directory. No telemetry, polling or request logs.
'use strict'
const { createServer } = require('node:http')
const { createHash, randomInt } = require('node:crypto')
const { DatabaseSync } = require('node:sqlite')
const { isIP } = require('node:net')
const { mkdirSync, chmodSync, lstatSync } = require('node:fs')
const { resolve, join } = require('node:path')
const { validate, temporary } = require('../archive.js')
const { createOwner } = require('./owner.cjs')

const MiB = 1048576, minute = 60000, day = 1440 * minute
const digest = s => createHash('sha256').update(s, 'utf8').digest('hex')
const secret = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s)
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{6,80}$/.test(id)
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) &&
  Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k))
class Rejected extends Error {
  constructor(status) { super('Request rejected'); this.status = status }
}
function check(ok, status = 400) { if (!ok) throw new Rejected(status) }
function bearer(req) {
  const match = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization || '')
  check(match, 401)
  return digest(match[1])
}
async function body(req, max = 8192) {
  check(/^application\/json(?:\s*;\s*charset\s*=\s*"?utf-8"?)?$/i.test(req.headers['content-type'] || ''), 415)
  check(!req.headers['content-encoding'], 415)
  check(!(Number(req.headers['content-length']) > max), 413)
  const chunks = []
  let size = 0
  for await (const buf of req.iterator({ destroyOnReturn: false })) {
    size += buf.length
    check(size <= max, 413)
    chunks.push(buf)
  }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))) }
  catch { throw new Rejected(400) }
}
function reduce(report) {
  const success = report?.result === 'success'
  let r
  try { r = success ? validate(report) : temporary(report) }
  catch { throw new Rejected(422) }
  if (!success && exact(r, ['id', 'result'])) return r
  check(r.source === 'hunterpie', 422)
  // Only permit the archive fields. Discard original request formatting.
  const { v, id, result, source, at, duration, weapons, targets, total, dps, states } = r
  const row = { v, id, result, source, at, duration, weapons, targets, total, dps, states }
  if (v === 3) row.damage1s = r.damage1s
  return row
}

function createRelay({ dir, origin, trustProxy = false, maxMiB = 1024, now = Date.now } = {}) {
  if (!dir || !origin) throw Error('Set RB_DIR and RB_ORIGIN')
  if (!Number.isSafeInteger(maxMiB) || maxMiB < 8 || maxMiB > 4096) throw Error('RB_MAX_MIB must be 8..4096')
  const url = new URL(origin)
  if (origin !== url.origin || !(url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname)))) {
    throw Error('Use one exact HTTPS website origin without slash or path')
  }
  const root = resolve(dir)
  mkdirSync(root, { mode: 0o700, recursive: true })
  if (!lstatSync(root).isDirectory()) throw Error('Private directory required')
  const ownerStats = createOwner({dir:root, now})
  const file = join(root, 'relay.sqlite')
  const old = lstatSync(file, { throwIfNoEntry: false })
  if (old && !old.isFile()) throw Error('Invalid relay file')
  const db = new DatabaseSync(file, { allowExtension: false })
  chmodSync(file, 0o600)
  // Avoid persistent write-ahead logs retaining deleted reports.
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=DELETE;
    PRAGMA secure_delete=ON;
    PRAGMA temp_store=MEMORY;
    PRAGMA synchronous=FULL;
    PRAGMA page_size=4096;
    PRAGMA max_page_count=${256 * maxMiB};
    CREATE TABLE IF NOT EXISTS devices(
      reader TEXT PRIMARY KEY, writer TEXT UNIQUE NOT NULL,
      ticket TEXT UNIQUE NOT NULL, proof TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS reports(
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      reader TEXT NOT NULL REFERENCES devices(reader) ON DELETE CASCADE,
      tag TEXT NOT NULL, reduced TEXT NOT NULL, size INTEGER NOT NULL,
      until INTEGER NOT NULL, UNIQUE(reader,tag)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS delivery ON reports(reader,seq);
    CREATE INDEX IF NOT EXISTS deadlines ON reports(until);
    CREATE TABLE IF NOT EXISTS receipts(
      reader TEXT NOT NULL REFERENCES devices(reader) ON DELETE CASCADE,
      tag TEXT NOT NULL, until INTEGER NOT NULL, PRIMARY KEY(reader,tag)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS receipt_deadlines ON receipts(until);
    CREATE INDEX IF NOT EXISTS reader_deadlines ON receipts(reader,until);
  `)
  const sql = new Map()
  const q = text => {
    if (!sql.has(text)) sql.set(text, db.prepare(text))
    return sql.get(text)
  }
  const pageLimit = 256 * maxMiB
  if (q('PRAGMA page_size').get().page_size !== 4096 || q('PRAGMA max_page_count').get().max_page_count !== pageLimit) {
    db.close()
    throw Error('Incompatible or oversized existing relay database')
  }
  // Keep headroom for acknowledgements, index changes and revocation.
  function room(bytes) {
    const used = q('PRAGMA page_count').get().page_count - q('PRAGMA freelist_count').get().freelist_count
    check(used + Math.ceil(bytes / 4096) + 64 <= pageLimit, 507)
  }
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try { const result = fn(); db.exec('COMMIT'); return result }
    catch (error) { if (db.isTransaction) db.exec('ROLLBACK'); throw error }
  }
  const pending = new Map(), codes = new Map(), latest = new Map(), seen = new Map()
  const subscribers = new Map(), rates = new Map()
  let streamCount = 0, volatileBytes = 0, timer, planned = Infinity, closed = false
  const exists = key => !!q('SELECT 1 FROM devices WHERE reader=?').get(key)
  const paired = key => q('SELECT reader FROM devices WHERE reader=? OR writer=?').get(key,key)?.reader
  const owner = key => q('SELECT reader FROM devices WHERE writer=?').get(key)?.reader
  const tagFor = (reader, id) => digest(reader + ':' + id)
  function forgetTemporary(reader) {
    const slot = latest.get(reader)
    if (!slot) return
    volatileBytes -= slot.size
    latest.delete(reader)
  }
  function revokeStreams(reader) {
    for (const stream of subscribers.get(reader) || []) {
      stream.end('event: revoked\ndata: {}\n\n')
    }
    subscribers.delete(reader)
  }
  function unstage(reader, revoke = true) {
    const pair = pending.get(reader)
    if (pair) {
      pending.delete(reader)
      codes.delete(pair.ticket)
      if (revoke) revokeStreams(reader)
    }
  }
  // All expiry work is driven by the earliest actual deadline. There is
  // no tick when empty and no timer checking for new data.
  function schedule(deadline) {
    if (closed || deadline >= planned) return
    clearTimeout(timer)
    planned = deadline
    timer = setTimeout(expire, Math.max(1, deadline - now())).unref()
  }
  function expire() {
    if (closed) return
    clearTimeout(timer)
    planned = Infinity
    const t = now()
    q('DELETE FROM reports WHERE until<=?').run(t)
    q('DELETE FROM receipts WHERE until<=?').run(t)
    for (const [reader, value] of pending) if (value.until <= t) unstage(reader)
    for (const [reader, value] of latest) if (value.until <= t) forgetTemporary(reader)
    for (const table of [seen, rates]) {
      for (const [key, value] of table) if (value.until <= t) table.delete(key)
    }
    let next = Infinity
    for (const table of [pending, latest, seen, rates]) {
      for (const entry of table.values()) next = Math.min(next, entry.until)
    }
    for (const name of ['reports', 'receipts']) {
      const due = q('SELECT min(until) AS due FROM ' + name).get().due
      if (due !== null) next = Math.min(next, due)
    }
    schedule(next)
  }
  function ensureCurrent() {
    check(!closed, 503)
    if (now() >= planned) expire()
  }
  expire()
  function limit(category, key, maximum) {
    const id = category + ':' + key
    let slot = rates.get(id)
    if (!slot || slot.until <= now()) {
      check(rates.size < 8192, 429)
      slot = { until: (Math.floor(now() / minute) + 1) * minute, count: 0 }
      rates.set(id, slot)
      schedule(slot.until)
    }
    check(++slot.count <= maximum, 429)
  }
  function snapshot(reader) {
    const items = []
    let size = 0, more = false
    const append = entry => {
      if (items.length && (items.length >= 32 || size + entry.size > MiB)) {
        more = true
        return false
      }
      items.push(JSON.parse(entry.reduced))
      size += entry.size
      return true
    }
    for (const row of q('SELECT reduced,size FROM reports WHERE reader=? ORDER BY seq LIMIT 33').iterate(reader)) {
      if (!append(row)) break
    }
    if (!more && latest.has(reader)) append(latest.get(reader))
    return { items, more }
  }
  function push(stream, isPaired, items, more = false) {
    if (stream.destroyed || stream.writableEnded) return
    if (stream.writableLength > MiB * 2) { stream.destroy(); return }
    stream.hasMore = more
    stream.write('event: records\ndata: ' + JSON.stringify({ paired: isPaired, items, ...(more ? { more: true } : {}) }) + '\n\n')
  }
  function deliver(reader, items) {
    for (const stream of subscribers.get(reader) || []) {
      if (!stream.hasMore) push(stream, true, items)
    }
  }
  function watch(reader, res) {
    const isPaired = exists(reader)
    check(isPaired || pending.has(reader), 401)
    const peers = subscribers.get(reader) || new Set()
    check(peers.size < 8 && streamCount < 1500, 429)
    const page = snapshot(reader)
    subscribers.set(reader, peers)
    peers.add(res)
    streamCount++
    res.once('close', () => {
      streamCount--
      peers.delete(res)
      if (!peers.size && peers === subscribers.get(reader)) subscribers.delete(reader)
    })
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' })
    push(res, isPaired, page.items, page.more)
  }
  function begin(data) {
    check(exact(data, ['ticket', 'reader']) && secret(data.ticket) && secret(data.reader) && data.ticket !== data.reader)
    const ticket = digest(data.ticket), reader = digest(data.reader)
    check(!paired(reader) && !pending.has(reader) && !codes.has(ticket) &&
      !q('SELECT 1 FROM devices WHERE ticket=?').get(ticket), 409)
    check(pending.size < 1500 && q('SELECT COUNT(*) n FROM devices').get().n < 5000, 503)
    const code = String(randomInt(100000, 1000000))
    const expires = now() + 5 * minute
    pending.set(reader, { ticket, proof: digest(data.ticket + ':' + code), until: expires, misses: 0 })
    codes.set(ticket, reader)
    schedule(expires)
    return { code, expires }
  }
  function claim(data) {
    check(exact(data, ['ticket', 'writer', 'code']) && secret(data.ticket) && secret(data.writer) &&
      data.ticket !== data.writer && typeof data.code === 'string' && /^\d{6}$/.test(data.code))
    const ticket = digest(data.ticket), writer = digest(data.writer), reader = codes.get(ticket)
    const proof = digest(data.ticket + ':' + data.code)
    const p = pending.get(reader)
    if (!p) {
      // Response lost after the first commit. Only the original writer can retry.
      check(q('SELECT 1 FROM devices WHERE ticket=? AND writer=? AND proof=?').get(ticket, writer, proof), 401)
      return
    }
    if (p.proof !== proof) {
      if (++p.misses >= 5) unstage(reader)
      throw new Rejected(401)
    }
    check(writer !== reader && !pending.has(writer) && !paired(writer), 409)
    check(q('SELECT COUNT(*) n FROM devices').get().n < 5000, 503)
    room(4096)
    q('INSERT INTO devices(reader, writer, ticket, proof) VALUES(?,?,?,?)').run(reader, writer, ticket, proof)
    unstage(reader, false)
    deliver(reader, [])
  }
  function remove(key) {
    if (pending.has(key)) return unstage(key)
    const reader = paired(key)
    check(reader, 401)
    q('DELETE FROM devices WHERE reader=?').run(reader)
    forgetTemporary(reader)
    for (const [tag, value] of seen) if (value.reader === reader) seen.delete(tag)
    revokeStreams(reader)
  }
  function finish(key, data) {
    const reader = owner(key)
    check(reader, 401)
    const report = reduce(data), tag = tagFor(reader, report.id)
    if (seen.has(tag) || q('SELECT 1 FROM reports WHERE reader=? AND tag=? UNION ALL SELECT 1 FROM receipts WHERE reader=? AND tag=?').get(reader, tag, reader, tag)) return
    const reduced = JSON.stringify(report), size = Buffer.byteLength(reduced)
    check(size <= MiB, 413)
    if (report.result === 'success') {
      const quota = q('SELECT COUNT(*) n, COALESCE(SUM(size),0) used FROM reports WHERE reader=?').get(reader)
      check(quota.n < 256 && quota.used + size <= 4*MiB, 429)
      room(size)
      const until = now() + 7*day
      q('INSERT INTO reports(reader,tag,reduced,size,until) VALUES(?,?,?,?,?)').run(reader,tag,reduced,size,until)
      forgetTemporary(reader)
      schedule(until)
    } else {
      check(volatileBytes - (latest.get(reader)?.size || 0) + size <= 8*MiB && seen.size < 16384, 503)
      forgetTemporary(reader)
      const until = now() + day
      latest.set(reader, { tag, reduced, size, until })
      volatileBytes += size
      seen.set(tag, { reader, until })
      schedule(until)
    }
    deliver(reader, [report])
  }
  function acknowledge(reader, data) {
    check(exists(reader), 401)
    check(exact(data, ['ids']) && Array.isArray(data.ids) && data.ids.length <= 256 && data.ids.every(validId))
    const tags = new Set(data.ids.map(id => tagFor(reader, id)))
    let changed = false
    transaction(() => {
      for (const tag of tags) {
        const removed = q('DELETE FROM reports WHERE reader=? AND tag=? RETURNING until').get(reader,tag)
        if (!removed) continue
        changed = true
        // Suppress the same hunter's repeat upload after an HTTP response loss.
        q('INSERT INTO receipts(reader,tag,until) VALUES(?,?,?)').run(reader,tag,removed.until)
      }
      if (changed) q('DELETE FROM receipts WHERE reader=? AND rowid IN (SELECT rowid FROM receipts WHERE reader=? ORDER BY until DESC,rowid DESC LIMIT -1 OFFSET 512)').run(reader,reader)
    })
    if (tags.has(latest.get(reader)?.tag)) {
      forgetTemporary(reader)
      changed = true
    }
    if (!changed) return
    let page
    for (const stream of subscribers.get(reader) || []) {
      if (!stream.hasMore) continue
      page ||= snapshot(reader)
      push(stream,true,page.items,page.more)
    }
  }
  const ownerRoutes = new Set(['POST /v1/owner/claim','GET /v1/owner/stats','DELETE /v1/owner/stats'])
  const routes = new Set([...ownerRoutes,'POST /v1/pair', 'DELETE /v1/pair', 'DELETE /v1/pending', 'POST /v1/claim',
    'POST /v1/finish', 'GET /v1/events', 'POST /v1/ack'])
  async function handle(req, res) {
    const ip = req.socket.remoteAddress
    const real = req.headers['x-real-ip']
    const peer = trustProxy && (ip === '127.0.0.1' || ip === '::1') && isIP(real) ? real : ip
    res.setHeader('Cache-Control','no-store, no-transform')
    res.setHeader('Vary','Origin')
    res.setHeader('X-Content-Type-Options','nosniff')
    const src = req.headers.origin
    if (src !== undefined) {
      check(src === origin, 403)
      res.setHeader('Access-Control-Allow-Origin', origin)
    }
    ensureCurrent()
    const method = req.method === 'OPTIONS' ? req.headers['access-control-request-method'] : req.method
    const route = method + ' ' + req.url
    check(routes.has(route), 404)
    if (req.method === 'OPTIONS') {
      check(src, 403)
      res.writeHead(204, { 'Access-Control-Allow-Methods': 'POST, GET, DELETE',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '600' })
      return res.end()
    }
    limit('ip', peer, 600)
    if (ownerRoutes.has(route)) {
      check(src === origin, 403)
      check(!req.headers['transfer-encoding'] && Number(req.headers['content-length'] || 0) === 0, 400)
      limit(route, peer, 60)
      return ownerStats({route, key:bearer(req), res})
    }
    let result = { ok: true }
    if (route === 'POST /v1/pair' || route === 'POST /v1/claim') {
      const pair = route === 'POST /v1/pair'
      limit(route, peer, pair ? 15 : 60)
      const data = await body(req)
      ensureCurrent()
      if (pair) result = begin(data)
      else claim(data)
    } else {
      const key = bearer(req)
      if (route === 'GET /v1/events') return watch(key, res)
      if (route === 'DELETE /v1/pending') {
        // Claim and cancellation can race. Never revoke a completed pairing
        // just because an old tab is still displaying the six-digit code.
        check(pending.has(key), exists(key) ? 409 : 401)
        unstage(key)
      } else if (route === 'DELETE /v1/pair') remove(key)
      else {
        const isFinish = route === 'POST /v1/finish'
        check(isFinish ? owner(key) : exists(key), 401)
        limit(route, key, isFinish ? 120 : 300)
        const data = await body(req, isFinish ? MiB : 32768)
        // Pair may have been revoked while a large body was arriving.
        ensureCurrent()
        if (isFinish) finish(key, data)
        else acknowledge(key, data)
      }
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(result))
  }
  const server = createServer({ maxHeaderSize: 8192, requestTimeout: 20000, headersTimeout: 10000 }, (req, res) => {
    handle(req,res).catch(e => {
      if (res.headersSent || res.destroyed) return res.destroy()
      const status = e instanceof Rejected ? e.status : (e.errcode === 13 ? 507 : 503)
      res.writeHead(status, { 'Content-Type': 'application/json', 'Connection': 'close' })
      res.end('{"ok":false}')
    })
  })
  server.maxConnections = 1700
  function close() {
    if (closed) return
    closed = true
    clearTimeout(timer)
    for (const peers of subscribers.values()) for (const stream of peers) stream.end()
    server.close()
    server.closeAllConnections()
    db.close()
  }
  return { server, close }
}
module.exports = { createRelay }
if (require.main === module) {
  process.umask(0o077)
  const { RB_DIR: dir, RB_ORIGIN: origin, PORT = '48707', RB_TRUST_PROXY, RB_MAX_MIB = '1024' } = process.env
  const app = createRelay({ dir, origin, trustProxy: RB_TRUST_PROXY === '1', maxMiB: Number(RB_MAX_MIB) })
  app.server.listen(Number(PORT), '127.0.0.1')
  process.once('SIGINT', app.close)
  process.once('SIGTERM', app.close)
}
