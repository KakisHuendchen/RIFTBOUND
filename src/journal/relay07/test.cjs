// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const test = require('node:test')
const a = require('node:assert/strict')
const { once } = require('node:events')
const { randomBytes } = require('node:crypto')
const fs = require('node:fs')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { createRelay } = require('./server.cjs')
const { example, labels } = require('../archive.js')
const token = () => randomBytes(32).toString('hex')
const origin = 'https://my.hunts.example', auth = key => ({ Authorization: 'Bearer ' + key })
const report = () => ({ ...example(6), id: token().slice(0,32), source: 'hunterpie' })
const end = () => ({ id: token().slice(0,32), result: 'failed' })
const minute = 60000, day = minute*1440
async function setup(t, options = {}) {
  const dir = fs.mkdtempSync(join(tmpdir(), 'rift-relay-test-'))
  let app, url, time = Date.now()
  function bytes() { return fs.readFileSync(join(dir, 'relay.sqlite')) }
  async function restart() {
    app?.close()
    app = createRelay({ dir, origin, now: () => time, ...options })
    app.server.listen(0, '127.0.0.1')
    await once(app.server, 'listening')
    url = 'http://127.0.0.1:' + app.server.address().port + '/v1/'
  }
  t.after(() => {
    app?.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  await restart()
  const send = (path, options) => fetch(url + path, {...options, signal: AbortSignal.timeout(7000)})
  async function request(path, data, key, status = 200, method = 'POST') {
    const res = await send(path, {
      method, headers: { origin, 'Content-Type': 'application/json; charset=utf-8', ...(key && auth(key)) },
      body: data === undefined ? undefined : JSON.stringify(data)
    })
    const json = await res.json()
    a.equal(res.status, status, path + ' ' + JSON.stringify(json))
    a.equal(res.headers.get('access-control-allow-origin'), origin)
    if (status >= 400) a.deepEqual(json,{ok:false})
    return json
  }
  async function pair(claim = true) {
    const ticket=token(), reader=token(), writer=token()
    const { code, expires } = await request('pair', {ticket,reader})
    a.match(code,/^\d{6}$/)
    a.equal(expires,time + 5*minute)
    const credentials = { ticket, writer, code }
    if (claim) a.deepEqual(await request('claim', credentials), {ok:true})
    return {reader,writer,credentials}
  }
  const finish = (writer, row, status) => request('finish',row,writer,status)
  const ack = (reader, ids, status) => request('ack',{ids},reader,status)
  const revoke = (key,status) => request('pair',undefined,key,status,'DELETE')
  async function events(key, status = 200) {
    const response = await send('events',{headers:{origin, ...auth(key)}})
    a.equal(response.status,status)
    if (status!==200) { await response.text(); return }
    a.match(response.headers.get('content-type'),/^text\/event-stream/)
    const stream = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let pending = ''
    async function next(type='records') {
      while (!pending.includes('\n\n')) {
        const { value, done } = await stream.read()
        a.equal(done,false)
        pending += value
      }
      const i=pending.indexOf('\n\n'), frame=pending.slice(0,i)
      pending=pending.slice(i+2)
      const [event,data]=frame.split('\n')
      a.equal(event,'event: '+type)
      return JSON.parse(data.slice(6))
    }
    return {next,close:()=>stream.cancel().catch(()=>{})}
  }
  async function snapshot(reader) {
    const channel = await events(reader)
    const result = await channel.next()
    await channel.close()
    a.equal(result.paired, true)
    return result.items
  }
  return { send,request,pair,finish,ack,revoke,events,snapshot,restart,bytes,advance:ms=>{time+=ms} }
}

test('cancelling a displayed code cannot remove a claimed pairing or its unread reports',async t=>{
  const r=await setup(t), a1=await r.pair(false), a2=await r.pair(false)
  const cancel=(key,status)=>r.request('pending',undefined,key,status,'DELETE')
  await cancel(a1.reader,200)
  await r.request('claim',a1.credentials,undefined,401)
  await r.request('claim',a2.credentials)
  const unread=report()
  await r.finish(a2.writer,unread)
  await cancel(a2.reader,409)
  a.deepEqual(await r.snapshot(a2.reader),[unread])
})

test('pairing is event-driven, single-use and role separated', async t=>{
  const r=await setup(t), {reader,writer,credentials}=await r.pair(false)
  const stream=await r.events(reader)
  a.deepEqual(await stream.next(), {paired:false,items:[]})
  await r.finish(writer,report(),401)
  await r.request('claim',{...credentials,code:'000000'},undefined,401)
  await r.request('claim',credentials)
  a.deepEqual(await stream.next(),{paired:true,items:[]})
  await r.request('claim',credentials)
  await r.request('claim',{...credentials,writer:token()},undefined,401)
  await r.request('pair',{ticket:credentials.ticket,reader:token()},undefined,409)
  await r.request('pair',{ticket:token(),reader},undefined,409)
  await r.finish(reader,report(),401)
  await r.events(writer,401)
  await r.ack(writer,[],401)
  const row=report()
  await r.finish(writer,row)
  a.deepEqual(await stream.next(),{paired:true,items:[row]})
  await r.revoke(writer)
  a.deepEqual(await stream.next('revoked'),{})
  await r.events(reader,401)
  await r.finish(writer,report(),401)
  await r.revoke(writer,401)
  a.equal(r.bytes().includes(row.id),false)
})

test('only acknowledged records are removed, even after restart, tab closure or retries',async t=>{
  const r=await setup(t), {reader,writer,credentials}=await r.pair(), other=await r.pair()
  const first=report(),second=report()
  await r.finish(writer,first)
  await r.finish(writer,first)
  await r.finish(writer,second)
  await r.ack(other.reader,[first.id])
  a.deepEqual(await r.snapshot(other.reader),[])
  a.deepEqual(await r.snapshot(reader),[first,second])
  for (const key of [reader,writer,credentials.ticket]) a.equal(r.bytes().includes(key),false)
  await r.restart()
  a.deepEqual(await r.snapshot(reader),[first,second])
  await r.ack(reader,[first.id])
  a.equal(r.bytes().includes(first.id),false)
  a.equal(r.bytes().includes(second.id),true)
  await r.ack(reader,[first.id])
  await r.finish(writer,first)
  a.deepEqual(await r.snapshot(reader),[second])
  await r.ack(reader,[second.id])
  a.deepEqual(await r.snapshot(reader),[])
  await r.revoke(reader)
  await r.finish(writer,report(),401)
})

test('latest failed or abandoned is transient and never changes history',async t=>{
  const r=await setup(t), {reader,writer}=await r.pair()
  const success=report(),fail=end(),exit={...report(),result:'abandoned'}
  await r.finish(writer,success)
  await r.finish(writer,fail)
  a.deepEqual(await r.snapshot(reader),[success,fail])
  await r.finish(writer,exit)
  await r.finish(writer,fail)
  a.deepEqual(await r.snapshot(reader),[success,exit])
  a.equal(r.bytes().includes(fail.id),false)
  a.equal(r.bytes().includes(exit.id),false)
  await r.ack(reader,[fail.id])
  a.deepEqual(await r.snapshot(reader),[success,exit])
  await r.ack(reader,[exit.id])
  a.deepEqual(await r.snapshot(reader),[success])
  await r.finish(writer,end())
  await r.restart()
  a.deepEqual(await r.snapshot(reader),[success])
  await r.finish(writer,end())
  const second=report()
  await r.finish(writer,second)
  a.deepEqual(await r.snapshot(reader),[success,second])
})

test('v3 damage buckets survive live delivery and restart alongside v2; reject curves on incomplete hunts',async t=>{
  const r=await setup(t), {reader,writer}=await r.pair(), other=await r.pair()
  const old=report()
  const success={...report(),v:3,duration:3500,total:350,dps:100,states:{},damage1s:[120,0,180,50]}
  const failed={...report(),...end()}
  const stream=await r.events(reader)
  a.deepEqual((await stream.next()).items,[])
  for(const invalid of [
    {...success,v:2}, {...success,damage1s:undefined}, {...success,damage1s:[350]},
    {...success,damage1s:[120,-1,181,50]}, {...success,damage1s:[120,1,180,50]},
    {...success,damage1s:[120.5,0,179.5,50]}, {...success,teammateDamage:[350]},
    {...success,...end()}, {...success,...end(),result:'abandoned'}
  ]) await r.finish(writer,invalid,422)
  for(const row of [old,success,failed]){
    await r.finish(writer,row)
    a.deepEqual((await stream.next()).items,[row])
  }
  await stream.close()
  a.deepEqual(await r.snapshot(reader),[old,success,failed])
  a.deepEqual(await r.snapshot(other.reader),[])
  a.equal(r.bytes().includes(failed.id),false)
  await r.restart()
  a.deepEqual(await r.snapshot(reader),[old,success])
  await r.ack(reader,[success.id])
  a.equal(r.bytes().includes(JSON.stringify(success.damage1s)),false)
  await r.finish(writer,success)
  a.deepEqual(await r.snapshot(reader),[old])
})

test('deadlines, limited guesses and cancel pending pairing',async t=>{
  const r=await setup(t), first=await r.pair(false)
  for (let i=0;i<5;i++) await r.request('claim',{...first.credentials,code:'000000'},undefined,401)
  await r.request('claim',first.credentials,undefined,401)
  await r.events(first.reader,401)
  const cancelled=await r.pair(false)
  await r.revoke(cancelled.reader)
  await r.request('claim',cancelled.credentials,undefined,401)
  const old=await r.pair(false)
  r.advance(5*minute)
  await r.request('claim',old.credentials,undefined,401)
  const {reader,writer}=await r.pair()
  const row=report()
  await r.finish(writer,row)
  await r.finish(writer,end())
  r.advance(day)
  a.deepEqual(await r.snapshot(reader),[row])
  r.advance(6*day)
  a.deepEqual(await r.snapshot(reader),[])
  a.equal(r.bytes().includes(row.id),false)
})

test('strict site origin, minimal schema, body cap, rate limit and no URL credentials',async t=>{
  const r=await setup(t), {reader,writer}=await r.pair()
  const opts={method:'OPTIONS',headers:{origin,'Access-Control-Request-Method':'POST'}}
  const preflight=await r.send('ack',opts)
  a.equal(preflight.status,204)
  a.equal(preflight.headers.get('access-control-allow-origin'),origin)
  const wrong=await r.send('events',{headers:{...auth(reader),origin:'https://untrusted.example'}})
  a.equal(wrong.status,403)
  a.equal(wrong.headers.get('access-control-allow-origin'),null)
  a.equal((await r.send('events?reader='+reader,{})).status,404)
  for(const bad of [example(8),{...report(),name:'player'},{...end(),party:[]},{...report(),states:{damage:[]}}, {id:'short',result:'success'},null]) await r.finish(writer,bad,422)
  await r.finish(writer,{message:'x'.repeat(1048576)},413)
  await r.ack(reader, ['!'],400)
  a.deepEqual(await r.snapshot(reader),[])
  for(let i=1;i<15;i++) await r.pair(false)
  await r.request('pair',{reader:token(),ticket:token()},undefined,429)
})

test('prioritize ordered bounded delivery, multiple tabs, keep last temporary separate',async t=>{
  const r=await setup(t), {reader,writer}=await r.pair()
  const rows=Array.from({length:40},report)
  for(const row of rows) await r.finish(writer,row)
  const one=await r.events(reader),two=await r.events(reader)
  a.deepEqual(await one.next(),{paired:true,items:rows.slice(0,32),more:true})
  a.deepEqual((await two.next()).items,rows.slice(0,32))
  const failed=end()
  await r.finish(writer,failed)
  const ids=rows.slice(0,32).map(x=>x.id)
  await r.ack(reader,ids)
  await r.ack(reader,ids)
  const tail=[...rows.slice(32),failed]
  a.deepEqual(await one.next(),{paired:true,items:tail})
  a.deepEqual((await two.next()).items,tail)
  await r.ack(reader,tail.map(x=>x.id))
  a.deepEqual(await r.snapshot(reader),[])
  await one.close();await two.close()
})

test('the service does not schedule periodic queries',()=>{
  const code=fs.readFileSync(require.resolve('./server.cjs'),'utf8')
  a.doesNotMatch(code,/setInterval|setImmediate|\.refresh\(|node-cron/)
})

test('per-device cap and global pressure reject new rows, then ACK makes space',async t=>{
  const r=await setup(t, {maxMiB:8})
  const alice=await r.pair(), bob=await r.pair()
  const windows=Array.from({length:2940},(_,i)=>[300000+i*2,300001+i*2])
  const states=Object.fromEntries(Object.keys(labels).slice(0,22).map(k=>[k,windows]))
  const large=()=>({...report(),states})
  const first=large()
  await r.finish(alice.writer,first)
  for(let i=0;i<3;i++) await r.finish(alice.writer,large())
  await r.finish(alice.writer,large(),429)
  for(let i=0;i<3;i++) await r.finish(bob.writer,large())
  const deferred=large()
  await r.finish(bob.writer,deferred,507)
  await r.ack(alice.reader,[first.id])
  await r.finish(bob.writer,deferred)
  a.ok(r.bytes().length<=8*1048576)
})
