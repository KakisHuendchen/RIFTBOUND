// CHROME=<headless shell> node src/journal/storage-test.cjs [built web directory]
// Each scenario has a new Chromium profile. All requests intercepted locally.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const web=process.argv[2],origin='https://archive.invalid'
const source=['archive','backup','cloud'].map(x=>fs.readFileSync(path.join(__dirname,x+'.js'),'utf8')).join('\n;\n')
const meta='<meta name="rb-relay" content="https://relay.invalid">'
async function context(browser,built=false){
 const ctx=await browser.newContext({serviceWorkers:'block'})
 await ctx.route('**/*',route=>{
  const u=new URL(route.request().url())
  if(u.origin!==origin)return route.abort()
  if(u.pathname==='/'){
   const body=built?fs.readFileSync(path.join(web,'index.html'),'utf8').replace(/<meta name="rb-relay"[^>]*>/,'').replace('</head>',meta+'</head>'):
    '<meta charset="utf-8">'+meta+'<script>'+source+'</script>'
   return route.fulfill({contentType:'text/html; charset=utf-8',body})
  }
  if(built&&/^\/[\w.-]+$/.test(u.pathname)){
   const file=path.join(web,u.pathname.slice(1))
   if(fs.existsSync(file))return route.fulfill({path:file})
  }
  return route.abort()
 })
 return ctx
}
async function page(ctx){
 const p=await ctx.newPage()
 await p.goto(origin+'/?hunts')
 await p.evaluate(()=>{
  window.make=n=>({...archiveCore.example(n),id:'sample-'+n,source:'hunterpie'})
  window.until=fn=>new Promise(resolve=>{
   if(fn())return resolve()
   const observer=new MutationObserver(()=>{if(fn()){observer.disconnect();resolve()}})
   observer.observe(document.body||document.documentElement,{childList:true,subtree:true})
  })
 })
 return p
}
async function isolated(browser,cloud){
 const ctx=await context(browser)
 const a=await page(ctx),b=await page(ctx)
 for(const p of [a,b])await p.evaluate(async cloud=>{
  // Simulate a suspended tab or browser without BroadcastChannel.
  window.BroadcastChannel=undefined
  window.link=cloud?createJournalSync():journalBackup.localJournal()
  await link.init(()=>{})
 },cloud)
 await a.evaluate(()=>link.merge([make(1)]))
 await b.evaluate(()=>link.merge([make(2)]))
 await assert.rejects(a.evaluate(()=>link.checkSnapshot(link.list)),/已变化/)
 await assert.rejects(a.evaluate(()=>link.remove('')),/未删除/)
 assert.equal(await a.evaluate(()=>link.list.length),2)
 await b.evaluate(async()=>{
  const row=link.list.find(r=>r.id==='sample-1')
  await link.remove(row.id)
  await link.merge([{...row,total:77}])
 })
 await assert.rejects(a.evaluate(()=>link.remove('sample-1')),/未删除/)
 assert.equal(await a.evaluate(()=>link.list.find(r=>r.id==='sample-1').total),77)
 await a.evaluate(async()=>{
  await link.remove('')
  await link.checkSnapshot([])
 })
 console.log('PASS',cloud?'07':'offline','stale clear, stale single deletion, refreshed clear without BroadcastChannel')
 await ctx.close()
}
async function patchRead(browser,cloud){
 const ctx=await context(browser),a=await page(ctx),b=await page(ctx)
 for(const p of [a,b])await p.evaluate(async cloud=>{
  window.link=cloud?createJournalSync():journalBackup.localJournal()
  await link.init(()=>window.updated?.())
 },cloud)
 const result=await a.evaluate(async()=>{
  window.reads=0
  const getAll=IDBObjectStore.prototype.getAll
  IDBObjectStore.prototype.getAll=function(...args){
   if(this.name==='records')window.reads++
   return getAll.apply(this,args)
  }
  window.arrived=new Promise(resolve=>{window.updated=()=>{if(link.list.length===1)resolve()}})
  return link.list===link.list
 })
 assert(result)
 await b.evaluate(()=>link.merge([make(3)]))
 assert.deepEqual(await a.evaluate(async()=>{
  await arrived
  return [link.list[0].id,reads,link.list===link.list]
 }),['sample-3',0,true])
 console.log('PASS',cloud?'07':'offline','cross-tab delta reads no full table and repeated list access does not sort again')
 await ctx.close()
}
async function largeRead(browser,cloud){
 const ctx=await context(browser),p=await page(ctx)
 const result=await p.evaluate(async cloud=>{
  const name=cloud?'riftbound-personal-07':'riftbound-journal-offline-v1'
  const writer=await new Promise((resolve,reject)=>{
   const req=indexedDB.open(name,1)
   req.onerror=()=>reject(req.error)
   req.onupgradeneeded=()=>{
    req.result.createObjectStore('records',{keyPath:'id'})
    if(cloud)req.result.createObjectStore('settings')
   }
   req.onsuccess=()=>resolve(req.result)
  })
  const bus=new BroadcastChannel(cloud?'rb-sync-07':'rb-journal-offline-v1')
  const sample=make(6),row=i=>({...sample,id:'sample-'+String(i).padStart(5,'0'),at:sample.at+i})
  await new Promise((resolve,reject)=>{
   const tx=writer.transaction('records','readwrite'),store=tx.objectStore('records')
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
   for(let i=0;i<10000;i++)store.add(row(i))
  })
  const scans=new Set(),sizes=[],seen=[],keys=[],limits=new Set()
  const proto=IDBObjectStore.prototype,getAll=proto.getAll,get=proto.get
  proto.get=function(key){
   if(this.name==='records')keys.push(key)
   return get.call(this,key)
  }
  const link=cloud?createJournalSync():journalBackup.localJournal()
  let finish
  const appended=new Promise(resolve=>{finish=resolve})
  proto.getAll=function(...args){
   const request=getAll.apply(this,args)
   if(this.name==='records'){
    scans.add(this.transaction);limits.add(args[1])
    request.addEventListener('success',()=>{
     sizes.push(request.result.length)
     if(sizes.length!==1)return
     // A different connection requests a write before page 2 is requested.
     // It can only commit after the original read transaction completes.
     const tx=writer.transaction('records','readwrite'),store=tx.objectStore('records')
     const added=row(10000)
     store.add(added)
     tx.oncomplete=()=>bus.postMessage([added.id])
    })
   }
   return request
  }
  await link.init(()=>{
   const records=link.list
   seen.push(records.length)
   if(records.length===10001)finish()
  })
  await appended
  const answer={sizes,transactions:scans.size,limits:[...limits],keys,seen,
   complete:link.list.every((r,i)=>r.id===row(10000-i).id)}
  proto.getAll=getAll;proto.get=get
  // A later invalid row must leave the last complete in-memory view intact.
  await new Promise((resolve,reject)=>{
   const tx=writer.transaction('records','readwrite')
   tx.objectStore('records').put({...row(8400),result:'failed'})
   tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
  })
  const rejected=new Promise(resolve=>{finish=resolve})
  bus.postMessage(null)
  await rejected
  answer.unchanged=!!link.state.status&&link.list.length===10001&&link.list.every(r=>r.result==='success')
  bus.close();writer.close()
  return answer
 },cloud)
 assert.deepEqual(result,{sizes:[...Array(19).fill(512),272],transactions:1,limits:[512],keys:['sample-10000'],
  seen:[10000,10001,10001],complete:true,unchanged:true})
 console.log('PASS',cloud?'07':'offline','10,000 records in 20 batches / 1 read transaction, concurrent append = 1 key read, invalid later batch rolled back')
 await ctx.close()
}
async function replay(browser){
 const ctx=await context(browser),p=await page(ctx)
 await p.evaluate(async()=>{
  await new Promise((resolve,reject)=>{
   const request=indexedDB.open('riftbound-personal-07',1)
   request.onupgradeneeded=()=>{
    const db=request.result
    db.createObjectStore('records',{keyPath:'id'})
    db.createObjectStore('settings').put({reader:'a'.repeat(64)},'pair:https://relay.invalid')
   }
   request.onerror=reject
   request.onsuccess=()=>{request.result.close();resolve()}
  })
  window.remote=make(4);window.ack=0;window.fail=true
  window.fetch=async url=>{
   if(url.endsWith('/events'))return new Response('event: records\ndata: '+JSON.stringify({paired:true,items:[remote]})+'\n\n')
   if(url.endsWith('/ack')){window.ack++;if(fail)throw Error('lost ACK')}
   else if(!url.endsWith('/pair'))throw Error('unexpected request')
   return new Response('{"ok":true}')
  }
  window.link=createJournalSync()
  await new Promise(resolve=>link.init(()=>{if(link.state.status.includes('本地已接收'))resolve()}))
 })
 assert.equal(await p.evaluate(()=>link.list.length),1)
 const after=await p.evaluate(async()=>{
  await link.remove(remote.id)
  window.fail=false
  await link.connect()
  await link.checkSnapshot([])
  return [link.list.length,ack]
 })
 assert.deepEqual(after,[0,2])
 assert.deepEqual(await p.evaluate(async()=>{
  await link.merge([remote])
  const restored=link.list.length
  window.remote=make(5)
  await link.merge([{...remote,total:77}])
  const put=IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put=function(...args){
   const req=put.apply(this,args)
   if(this.name==='settings'&&args[1]?.[0]==='conflicts')this.transaction.abort()
   return req
  }
  await link.connect()
  IDBObjectStore.prototype.put=put
  const rollback=ack===2&&!link.conflicts.length&&link.state.status.includes('本地保存失败')
  await link.connect();await link.connect()
  const [file]=await journalBackup.encode(link.list)
  const rows=await journalBackup.decode([file.blob])
  return [rollback,restored,rows.length,rows.find(r=>r.id===remote.id).total,
   link.conflicts.length,link.conflicts[0].total===remote.total,ack]
 }),[true,1,2,77,1,true,4])
 assert.deepEqual(await p.evaluate(async()=>{
  await link.remove('')
  await link.connect()
  const count=link.conflicts.length
  await link.discardCopy(link.conflicts[0])
  await link.connect();await link.revoke()
  const keys=await new Promise(resolve=>{
   const req=indexedDB.open('riftbound-personal-07')
   req.onsuccess=()=>{
    const db=req.result,read=db.transaction('settings').objectStore('settings').getAllKeys()
    read.onsuccess=()=>{db.close();resolve(read.result)}
   }
  })
  return [count,link.list.length,link.conflicts.length,keys]
 }),[1,0,0,[]])
 console.log('PASS 07 lost ACK, delete and redelivery, manual restore, isolated same-ID copies, cleanup on explicit unlink')
 await ctx.close()
}
async function dialog(browser){
 const ctx=await context(browser,true),a=await page(ctx),b=await page(ctx)
 for(const p of [a,b])await p.evaluate(async()=>{
  await until(()=>archiveLink.state.info.ready);huntUI.manage()
 })
 await a.evaluate(()=>archiveLink.merge([make(1)]))
 await b.evaluate(()=>until(()=>archiveLink.list.length===1))
 const dg=a.waitForEvent('dialog',{timeout:4000})
 const pending=a.evaluate(()=>document.querySelector('#rbJournal [data-do="clear"]').click())
 const prompt=await dg
 assert.match(prompt.message(),/1 场/)
 await b.evaluate(()=>archiveLink.merge([make(2)]))
 await prompt.accept();await pending
 const count=await a.evaluate(async()=>{
  await until(()=>document.querySelector('#rbJournal').textContent.includes('未删除'))
  await archiveLink.checkSnapshot(archiveLink.list)
  return archiveLink.list.length
 })
 assert.equal(count,2)
 console.log('PASS built UI confirms 1 record, concurrent merge, dialog accepted, 2 records preserved')
 await a.evaluate(()=>new Promise((resolve,reject)=>{
  const req=indexedDB.open('riftbound-personal-07')
  req.onerror=reject
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('settings','readwrite')
   const row={...archiveLink.list[0],total:77}
   tx.objectStore('settings').put([row],['conflicts',row.id])
   tx.oncomplete=()=>{db.close();resolve()}
   tx.onabort=reject
  }
 }))
 const c=await page(ctx)
 await c.evaluate(async()=>{await until(()=>archiveLink.state.info.ready);huntUI.manage()})
 const download=c.waitForEvent('download',{timeout:4000})
 await c.evaluate(()=>document.querySelector('#rbJournal [data-do="exportCopy"]').click())
 const stream=await (await download).createReadStream(),chunks=[]
 for await(const chunk of stream)chunks.push(chunk)
 const file=JSON.parse(Buffer.concat(chunks))
 assert.deepEqual([file.format,file.records.length,file.records[0].total],['riftbound-2',1,77])
 c.once('dialog',d=>d.accept())
 assert.deepEqual(await c.evaluate(async()=>{
  document.querySelector('#rbJournal [data-do="discardCopy"]').click()
  await until(()=>!archiveLink.conflicts.length)
  return [archiveLink.list.length,archiveLink.conflicts.length]
 }),[2,0])
 console.log('PASS conflict-only backup and confirmed discard preserve ordinary archive')
 await ctx.close()
}
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true})
 const timeout=setTimeout(()=>{console.error('Expected browser event did not arrive');browser.close()},30000)
 try{
  for(const cloud of [false,true]){
   await isolated(browser,cloud)
   await patchRead(browser,cloud)
   await largeRead(browser,cloud)
  }
  await replay(browser)
  if(web)await dialog(browser)
 }finally{clearTimeout(timeout);await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
