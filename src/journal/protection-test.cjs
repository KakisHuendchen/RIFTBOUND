// Synthetic loopback services, disposable Chromium context and test databases.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {once}=require('node:events'),http=require('node:http'),{randomBytes}=require('node:crypto')
const {DatabaseSync}=require('node:sqlite'),{chromium}=require('playwright')
const {hub}=require('./server.cjs'),{createRelay}=require('./relay07/server.cjs'),{example}=require('./archive.js')
const key=()=>randomBytes(32).toString('hex')
const listen=async server=>{
 server.listen(0,'127.0.0.1');await once(server,'listening')
 return 'http://127.0.0.1:'+server.address().port
}
async function atomicDelete(dir){
 fs.writeFileSync(path.join(dir,'index.html'),'<head></head>')
 const app=hub({dir,web:dir,mode:'demo'})
 const db=new DatabaseSync(path.join(dir,'demo.sqlite'))
 try{
  const base=await listen(app.server)
  const token=(await (await fetch(base)).text()).match(/name="rb-host" content="(\w+)"/)[1]
  const send=async (route,body)=>(await fetch(base+'/api/'+route,{method:'POST',body:JSON.stringify(body),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'}})).status
  const count=()=>db.prepare('SELECT count(*) n FROM hunts').get().n
  const epoch=()=>db.prepare('SELECT epoch FROM meta').get().epoch
  const snapshot=()=>({epoch:epoch(),seq:db.prepare('SELECT max(seq) n FROM hunts').get().n||0,count:count()})
  const remove=body=>send('delete',{revision:snapshot(),...body})
  const a=example(2),b=example(3),initial=epoch()
  app.writeRows([a])
  const prior=snapshot()
  app.writeRows([b])
  assert.equal(await send('delete',{all:true}),409)
  assert.equal(await remove({all:true,revision:prior}),409)
  assert.equal(await send('import',{format:'riftbound-2',records:[example(4)],revision:prior}),409)
  assert.equal(count(),2)
  db.exec("CREATE TRIGGER fault BEFORE UPDATE ON meta BEGIN SELECT RAISE(ABORT,'synthetic error'); END")
  for(const body of [{id:a.id},{all:true}]){
   assert.equal(await remove(body),400)
   assert.equal(count(),2);assert.equal(epoch(),initial)
  }
  db.exec('DROP TRIGGER fault')
  assert.equal(await remove({id:a.id}),200);assert.equal(count(),1);assert.notEqual(epoch(),initial)
  const after=epoch()
  assert.equal(await remove({all:true}),200);assert.equal(count(),0);assert.notEqual(epoch(),after)
  console.log('PASS 06 SQLite delete and epoch change roll back together')
 }finally{db.close();app.close()}
}
async function mobile(page,base){
 await page.goto(base+'/phone')
 const first=await page.evaluate(async rows=>{
  const put=IDBObjectStore.prototype.put
  let fail=true
  IDBObjectStore.prototype.put=function(...args){
   if(this.name==='records'&&fail){
    fail=false;this.transaction.abort();throw new Error('synthetic quota failure')
   }
   return put.apply(this,args)
  }
  const batch=rows.map((row,i)=>({row,seq:i+1}))
  const frame=(items,reset)=>'event: records\ndata: '+JSON.stringify({items,reset,epoch:'test'})+'\n\n'
  window.fetch=async url=>{
   window.lastUrl=url
   return new Response(fail?frame(batch.slice(0,1),true)+frame(batch.slice(1),false):frame(batch,true))
  }
  window.localState=()=>new Promise((ok,no)=>{
   const req=indexedDB.open('rb-journal-mobile-demo')
   req.onerror=no
   req.onsuccess=()=>{
    const db=req.result,t=db.transaction(['records','state'])
    const count=t.objectStore('records').count(),pos=t.objectStore('state').get('cursor')
    t.oncomplete=()=>{db.close();ok([count.result,pos.result?.seq||0])}
   }
  })
  await new Promise(resolve=>archiveLink.init(()=>{
   if(archiveLink.list.length===2&&!archiveLink.state.online)resolve()
  }))
  return [archiveLink.list.length,archiveLink.state.status,await window.localState()]
 },[example(20),example(21)])
 assert.equal(first[0],2);assert.match(first[1],/未保存完整/);assert.deepEqual(first[2],[0,0])
 const recovered=await page.evaluate(async()=>{
  await archiveLink.connect()
  return [window.lastUrl,archiveLink.state.status,await window.localState()]
 })
 assert.deepEqual(recovered,['/api/events?since=0&epoch=','',[2,2]])
 console.log('PASS 06 browser write failure preserves durable cursor and forces complete reconnect')
 const cleared=await page.evaluate(async()=>{
  const old=archiveLink.list.slice(0,1)
  await archiveLink.erase(old)
  const stale=[archiveLink.state.status,await window.localState()]
  await archiveLink.erase()
  return [...stale,await window.localState(),archiveLink.list.length]
 })
 assert.match(cleared[0],/未清除/)
 assert.deepEqual(cleared.slice(1),[[2,2],[0,0],0])
 console.log('PASS 06 mobile stale clear rejected and confirmed clear resets records and cursor together')
}
async function pairing(page,base,relay){
 const ticket=key(),writer=key(),calls=[]
 page.on('request',r=>{if(r.url().startsWith(relay))calls.push(r.method()+' '+new URL(r.url()).pathname)})
 const post=async (p,body,auth)=>{
  const res=await fetch(relay+'/v1/'+p,{method:'POST',headers:{'Content-Type':'application/json',
   ...(auth?{Authorization:'Bearer '+auth}:{})},body:JSON.stringify(body)})
  assert.equal(res.status,200)
 }
 await page.goto(base+'/#rbpair='+ticket)
 const code=await page.evaluate(async()=>{await archiveLink.init(()=>{});return archiveLink.state.code})
 assert.match(code,/^\d{6}$/)
 await page.goto('about:blank')
 await post('claim',{writer,ticket,code})
 const report={...example(33),source:'hunterpie'}
 await post('finish',report,writer)
 calls.length=0
 await page.goto(base+'/#rbpair='+key())
 const ack=page.waitForResponse(r=>r.url()===relay+'/v1/ack'&&r.status()===200,{timeout:5000})
 await page.evaluate(()=>archiveLink.init(()=>{}))
 await ack
 assert.deepEqual(calls,['GET /v1/events','POST /v1/ack'])
 assert.deepEqual(await page.evaluate(()=>[archiveLink.state.info.paired,archiveLink.list[0].id]),[true,report.id])
 await assert.rejects(page.evaluate(()=>archiveLink.beginRevoke(true)()),/未取消配对码/)
 await post('finish',{...report,id:'after-cancel'},writer)
 const called=calls.length
 await assert.rejects(page.evaluate(async endpoint=>{
  const confirm=archiveLink.beginRevoke()
  await new Promise((ok,no)=>{
   const req=indexedDB.open('riftbound-personal-07')
   req.onerror=no
   req.onsuccess=()=>{
    const db=req.result,t=db.transaction('settings','readwrite')
    t.objectStore('settings').put({reader:'a'.repeat(64)},'pair:'+endpoint)
    t.oncomplete=()=>{db.close();ok()}
   }
  })
  await confirm()
 },relay),/配对状态已更改/)
 assert.equal(calls.length,called)
 console.log('PASS 07 claimed while closed, second link preserves reader, receives unread report, stale cancel refused')
}
async function run(){
 const dir=fs.mkdtempSync(path.join(process.argv[2],'protection-'))
 let url,relay,browser
 const web=http.createServer((req,res)=>{
  const file=req.url.slice(1)
  if(['client.js','archive.js','backup.js','cloud.js'].includes(file))
   return res.writeHead(200,{'Content-Type':'text/javascript'}).end(fs.readFileSync(path.join(__dirname,file)))
  const meta=file==='phone'?'name="rb-host" content="mobile-demo"':'name="rb-relay" content="'+url+'"'
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end('<meta '+meta+'>'+
   ['archive','backup','cloud','client'].map(s=>'<script src="/'+s+'.js"></script>').join(''))
 })
 try{
  await atomicDelete(dir)
  const origin=await listen(web)
  relay=createRelay({dir:path.join(dir,'relay'),origin})
  url=await listen(relay.server)
  browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-gpu']})
  const page=await browser.newPage({serviceWorkers:'block'}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>[origin,url].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
  await mobile(page,origin)
  await pairing(page,origin,url)
  assert.deepEqual(errors,[])
 }finally{
  await browser?.close();relay?.close();web.close();web.closeAllConnections()
  fs.rmSync(dir,{recursive:true,force:true})
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
