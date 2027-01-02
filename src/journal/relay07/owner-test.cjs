// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const fs = require('node:fs')
const { createHash, randomBytes } = require('node:crypto')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { createOwner } = require('./owner.cjs')
const claim = 'POST /v1/owner/claim', stats = 'GET /v1/owner/stats', revoke = 'DELETE /v1/owner/stats'
const digest = s => createHash('sha256').update(s).digest('hex')
const fresh = () => randomBytes(32).toString('hex')

function fixture(t) {
  const root = fs.mkdtempSync(join(tmpdir(), 'riftbound-owner-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const dir = join(root, 'state'), ledger = join(root, 'downloads-07.log')
  fs.mkdirSync(dir, { mode: 0o700 })
  const ticket = join(dir, 'owner-ticket.json'), session = join(dir, 'owner-session.json')
  const now = () => Date.parse('2027-01-09T16:00:00.000Z') // Shanghai 10th at midnight
  let owner = createOwner({ dir, now })
  const issue = (text = fresh(), expiresAt = now() + 30000) => {
    fs.writeFileSync(ticket, JSON.stringify({ digest: digest(text), expiresAt }), { mode: 0o600 })
    return text
  }
  const request = async (route, text, expected) => {
    let code, body, headers
    const res = { writeHead(c, h) { code = c; headers = h }, end(b) { body = JSON.parse(b) } }
    await owner({ route, key: digest(text), res })
    a.equal(code, expected, route)
    a.match(headers['Cache-Control'], /no-store/)
    if (expected !== 200) a.deepEqual(body, { ok: false })
    return body
  }
  return { ticket, session, ledger, now, issue, request, restart() { owner = createOwner({ dir, now }) } }
}

test('owner endpoints fail closed on missing, malformed, insecure or expired tickets', async t => {
  const { ticket, now, issue, request } = fixture(t)
  for (const route of [claim, stats, revoke]) await request(route, fresh(), 401)
  const key = issue(fresh(), now())
  await request(claim, key, 401)
  issue(key, String(now() + 1000))
  await request(claim, key, 401)
  fs.writeFileSync(ticket, 'not JSON')
  await request(claim, key, 401)
  issue(key)
  fs.chmodSync(ticket, 0o644)
  await request(claim, key, 401)
  fs.chmodSync(ticket, 0o600)
  await request(claim, fresh(), 401)
  await request(stats, key, 401)
  await request(claim, key, 200)
})

test('one-use claim, persisted digest only, rotation and revocation', async t => {
  const { session, ticket, ledger, issue, request, restart } = fixture(t)
  fs.writeFileSync(ledger, '')
  const code = issue()
  const [first] = await Promise.all([request(claim, code, 200), request(claim, code, 401)])
  a.deepEqual(Object.keys(first), ['token'])
  a.match(first.token, /^[a-f0-9]{64}$/)
  a.equal(fs.existsSync(ticket), false)
  a.equal(fs.statSync(session).mode & 0o777, 0o600)
  a.deepEqual(JSON.parse(fs.readFileSync(session, 'utf8')), { digest: digest(first.token) })
  restart()
  await request(claim, code, 401)
  await request(stats, code, 401)
  await request(stats, digest(first.token), 401)
  await request(revoke, fresh(), 401)
  a.equal((await request(stats, first.token, 200)).total, 0)
  const next = await request(claim, issue(), 200)
  await request(stats, first.token, 401)
  await request(revoke, first.token, 401)
  a.deepEqual(await request(revoke, next.token, 200), { ok: true })
  restart()
  await request(stats, next.token, 401)
  await request(revoke, next.token, 401)
  a.equal(fs.existsSync(session), false)
})

test('Shanghai calendar days, inclusive rolling week and fixed-size reads', async t => {
  const { issue, ledger, request } = fixture(t)
  const { token } = await request(claim, issue(), 200)
  fs.writeFileSync(ledger, '2027-01-02\n2027-01-03\n2027-01-04\n' +
    '2027-01-09\n'.repeat(4111) + '2027-01-10\n'.repeat(2))
  a.deepEqual(await request(stats, token, 200), {
    version: '07', since: '2027-01-02', total: 4116, today: 2, yesterday: 4111, week: 4114
  })
  fs.appendFileSync(ledger, '2027-01-10\n')
  a.equal((await request(stats, token, 200)).today, 3)
})

test('missing or damaged ledger is unavailable, never reported as zero or leaked', async t => {
  const { issue, ledger, request, session } = fixture(t)
  const { token } = await request(claim, issue(), 200)
  await request(stats, token, 503)
  for (const bad of ['2027-01-10', '2027-01-11\n', '2027-01-00\n', '2027-01-0A\n', '1234567890\n']) {
    fs.writeFileSync(ledger, bad)
    await request(stats, token, 503)
    await request(stats, fresh(), 401)
  }
  fs.unlinkSync(ledger)
  fs.symlinkSync(session, ledger)
  await request(stats, token, 503)
  fs.writeFileSync(session, '{}')
  await request(stats, token, 401)
})
