// SPDX-License-Identifier: GPL-3.0-or-later
// Fixed, finite, loopback-only test. Never accepts a URL or player data.
// node loadtest.cjs /path/to/scratch
'use strict'
const http = require('node:http')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const assert = require('node:assert/strict')
const { DatabaseSync } = require('node:sqlite')
const { fork } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const { once } = require('node:events')
const { createRelay } = require('./server.cjs')
const { example } = require('../archive.js')
const origin = 'https://bench.example'
const N = 1000, parallel = 48, MiB = 1048576, host = '127.0.0.1'
const rounded = n => Math.round(n * 100) / 100
const token = () => randomBytes(32).toString('hex')

function serve(dir) {
  const app = createRelay({ dir, origin, trustProxy: true })
  app.server.listen(0,host, () => process.send({port:app.server.address().port}))
  process.on('message', cmd => {
    if (cmd === 'stop') {
      app.close()
      process.disconnect()
      return
    }
    const memory = process.memoryUsage()
    process.send({ cpu: process.cpuUsage(), rss:memory.rss, heap:memory.heapUsed, high:process.resourceUsage().maxRSS })
  })
  process.on('disconnect', app.close)
}

async function batch(items, fn) {
  for (let i=0; i<items.length; i+=parallel) await Promise.all(items.slice(i,i+parallel).map(x=>fn(x)))
}

function data(id) {
  const row = { ...example(6,undefined,undefined,1798778800000), source:'hunterpie', id }
  const windows = Array.from({length:277},(_,j)=>[j*1900,j*1900+800])
  row.states.guard=windows
  return row
}

async function run(scratch) {
  assert(scratch && fs.statSync(scratch).isDirectory(), 'Pass a scratch directory')
  const dir = fs.mkdtempSync(path.join(scratch,'relay-bench-'))
  const child = fork(__filename, ['--child',dir])
  const stopped = once(child,'exit')
  const guard = setTimeout(()=>child.kill(), 120000)
  const control = new http.Agent({keepAlive:true,maxSockets:parallel})
  const streams = new http.Agent({keepAlive:true,maxSockets:N})
  try {
    const [{port}] = await once(child,'message')
    const file = path.join(dir,'relay.sqlite')
    const people = Array.from({length:N},(_,i)=>({
      peer:'10.1.'+Math.floor(i/250)+'.'+(1+i%250),
      ticket:token(), reader:token(),writer:token(),
      offline:data(token().slice(0,32)), live:data(token().slice(0,32))
    }))
    let bytesOut=0,bytesIn=0
    function call(person,route,key,body) {
      const watching = route==='events'
      const headers={Origin:origin,'X-Real-IP':person.peer}
      if (key) headers.Authorization='Bearer '+key
      const payload = body && JSON.stringify(body)
      if (payload) {
        headers['Content-Type']='application/json'
        headers['Content-Length']=Buffer.byteLength(payload)
        bytesOut+=headers['Content-Length']
      }
      return new Promise((ok,no)=>{
        const req = http.request({host,port,agent:watching?streams:control,path:'/v1/'+route,
          method:watching?'GET':route==='pair'&&!body?'DELETE':'POST', headers },res=>{
          if(res.statusCode!==200){res.resume();return no(Error(route+' HTTP '+res.statusCode))}
          res.setEncoding('utf8')
          let rest=''
          if(watching) {
            person.close=()=>req.destroy()
            person.liveReceived=new Promise((resolve,reject)=>{
              res.on('data',chunk=>{
                bytesIn+=Buffer.byteLength(chunk)
                rest+=chunk
                const frames=rest.split('\n\n')
                rest=frames.pop()
                for(const frame of frames) {
                  const [,line]=frame.split('\n')
                  const {paired,items}=JSON.parse(line.slice(6))
                  if(!paired || items.length!==1) return reject(Error('unexpected SSE batch'))
                  if(items[0].id===person.offline.id) ok()
                  else if(items[0].id===person.live.id) resolve()
                  else reject(Error('unexpected id'))
                }
              })
            })
          } else {
            res.on('data',chunk=>{bytesIn+=Buffer.byteLength(chunk);rest+=chunk})
            res.on('end',()=>ok(JSON.parse(rest)))
          }
        })
        req.once('error',no)
        req.end(payload)
      })
    }
    let previous, start, peakFile=0
    const step=async(name, fn, expected)=>{
      bytesOut=bytesIn=0
      start=performance.now()
      await fn()
      const elapsed=performance.now()-start
      const done = once(child,'message')
      child.send('stats')
      const [s] = await done
      const sql = new DatabaseSync(file,{readOnly:true})
      const counts = sql.prepare('SELECT (SELECT count(*) FROM devices) AS paired, (SELECT count(*) FROM reports) AS reports, (SELECT count(*) FROM receipts) AS receipts, (SELECT coalesce(sum(size),0) FROM reports) AS payload').get()
      const size = fs.statSync(file).size, free = sql.prepare('PRAGMA freelist_count').get().freelist_count * 4096
      sql.close()
      peakFile=Math.max(peakFile,size)
      assert.equal(counts.reports,expected)
      const cpuMs=previous?(s.cpu.user+s.cpu.system-previous.cpu.user-previous.cpu.system)/1000:0
      const out={name,ms:rounded(elapsed),cpuMs:rounded(cpuMs),rssMiB:rounded(s.rss/MiB),peakRSSMiB:rounded(s.high/1024),
        heapMiB:rounded(s.heap/MiB),dbMiB:rounded(size/MiB),usedMiB:rounded((size-free)/MiB),...counts,bytesOut,bytesIn}
      console.log(JSON.stringify(out))
      previous=s
    }
    const bodyBytes=Buffer.byteLength(JSON.stringify(people[0].offline))
    console.log(JSON.stringify({node:process.version,cpu:os.cpus()[0].model,platform:os.platform(),
      systemGiB:rounded(os.totalmem()/MiB/1024),N,parallel,bodyBytes}))
    await step('baseline',async()=>{},0)
    await step('request-code',()=>batch(people,async p=>{
      p.code=(await call(p,'pair',null,{ticket:p.ticket,reader:p.reader})).code
    }),0)
    await step('claim',()=>batch(people,p=>call(p,'claim',null,{ticket:p.ticket,writer:p.writer,code:p.code})),0)
    await step('offline-upload',()=>batch(people,p=>call(p,'finish',p.writer,p.offline)),N)
    await step('open-SSE-and-read',()=>batch(people,p=>call(p,'events',p.reader)),N)
    await step('ack-while-1000-streams-idle',()=>batch(people,p=>call(p,'ack',p.reader,{ids:[p.offline.id]})),0)
    await step('live-upload-and-push',()=>batch(people,async p=>{
      await call(p,'finish',p.writer,p.live)
      await p.liveReceived
    }),N)
    await step('ack-live',()=>batch(people,p=>call(p,'ack',p.reader,{ids:[p.live.id]})),0)
    people.forEach(p=>p.close())
    await step('revoke',()=>batch(people,p=>call(p,'pair',p.reader)),0)
    console.log(JSON.stringify({peakCheckpointMiB:rounded(peakFile/MiB),allPassed:true}))
  } finally {
    clearTimeout(guard)
    control.destroy()
    streams.destroy()
    if (child.connected) child.send('stop')
    await stopped
    fs.rmSync(dir,{recursive:true,force:true})
  }
}
if(process.argv[2]==='--child'&&process.send) serve(process.argv[3])
else run(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1})
