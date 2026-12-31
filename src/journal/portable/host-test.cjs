// One-shot checks using disposable local data, a test port and real stdio pipes.
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const path=require('node:path'),os=require('node:os'),fs=require('node:fs'),net=require('node:net')
const {spawn}=require('node:child_process'),{once}=require('node:events'),readline=require('node:readline')
const {hub}=require('../server.cjs'),{example}=require('../archive.js')
const setup=t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'rb-host-'))
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const dir=path.join(root,'RIFTBOUND-Journal'),web=path.join(root,'journal/web')
 fs.mkdirSync(web,{recursive:true})
 fs.writeFileSync(path.join(web,'index.html'),'<head></head>')
 return {root,dir,web}
}
const sample={...example(2),source:'hunterpie'}
async function stream(url){
 const html=await (await fetch(url+'/?hunts')).text()
 assert.match(html,/name="rb-portable" content="06"/)
 const key=html.match(/name="rb-host" content="([a-f0-9]{64})"/)[1]
 const reply=await fetch(url+'/api/events',{headers:{Authorization:'Bearer '+key}})
 const reader=reply.body.pipeThrough(new TextDecoderStream()).getReader()
 let buf=''
 async function next(event){
  while(!buf.includes('\n\n')){
   const {done,value}=await reader.read()
   assert.ok(!done);buf+=value
  }
  const index=buf.indexOf('\n\n'),[type,body]=buf.slice(0,index).split('\n')
  buf=buf.slice(index+2);assert.equal(type,'event: '+event)
  return JSON.parse(body.slice(6))
 }
 return {key,next,close:()=>reader.cancel()}
}
test('portable first pair, private pipes, implicit restart, revoke, conflict and EOF', {timeout:18000},async t=>{
 const {root,dir}=setup(t)
 const prior=hub({dir})
 prior.writeRows([sample]);prior.close()
 const session=path.join(dir,'hunterpie-session.json')
 for(const file of ['server.cjs','archive.js'])fs.copyFileSync(path.join(__dirname,'..',file),path.join(root,'journal',file))
 fs.copyFileSync(path.join(__dirname,'host.cjs'),path.join(root,'host.cjs'))
 const allocator=net.createServer().listen(0,'127.0.0.1')
 await once(allocator,'listening')
 const port=allocator.address().port,url='http://127.0.0.1:'+port
 await new Promise(resolve=>allocator.close(resolve))
 function launch(){
  const child=spawn(process.execPath,['-e',`require('./host.cjs').serve(${port})`],{cwd:root,env:{...process.env,LOCALAPPDATA:root}})
  const lines=readline.createInterface({input:child.stdout})[Symbol.asyncIterator]()
  const done=once(child,'exit').then(([code])=>code)
  t.after(()=>{if(child.exitCode==null)child.kill()})
  return {done,read:async()=>JSON.parse((await lines.next()).value),send:data=>child.stdin.write('\ufeff'+JSON.stringify(data)+'\r\n'),eof:()=>child.stdin.end()}
 }
 const post=(route,key,body)=>fetch(url+'/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(body)})
 let parent=launch()
 assert.deepEqual(await parent.read(),{state:'ready',paired:false})
 let page=await stream(url)
 assert.deepEqual((await page.next('records')).items[0].row,sample)
 const first=await page.next('admin')
 assert.match(first.localCode,/^\d{6}$/);assert.equal(first.enabled,false)
 assert.equal(fs.existsSync(session),false)
 assert.equal((await post('enable',page.key,{accept:true})).status,409)
 assert.equal((await post('finish',first.localCode,sample)).status,403)
 for(let i=0;i<5;i++){
  parent.send({code:'000000'})
  assert.equal((await parent.read()).state,'retry')
 }
 const fresh=await page.next('admin')
 assert.match(fresh.localCode,/^\d{6}$/)
 parent.send({code:fresh.localCode})
 assert.deepEqual(await parent.read(),{state:'paired'})
 const active=JSON.parse(fs.readFileSync(session,'utf8'))
 assert.equal(active.port,port)
 const status=await page.next('admin')
 assert.equal(status.enabled,true);assert.equal(status.localCode,null)
 const second=launch()
 assert.equal((await second.read()).state,'error')
 assert.equal(await second.done,1)
 assert.deepEqual(JSON.parse(fs.readFileSync(session,'utf8')),active)
 // Record with no browser connected. Failed hunts remain transient.
 await page.close()
 const row={...sample,id:'portable-next'}
 assert.equal((await (await post('finish',active.upload,row)).json()).added,1)
 assert.equal((await (await post('finish',active.upload,row)).json()).added,0)
 assert.equal((await (await post('finish',active.upload,{...sample,id:'failed-123',result:'failed'})).json()).added,0)
 parent.send({stop:true})
 assert.equal(await parent.done,0)
 assert.equal(fs.existsSync(session),false)
 parent=launch()
 assert.deepEqual(await parent.read(),{state:'ready',paired:true})
 const renewed=JSON.parse(fs.readFileSync(session,'utf8'))
 assert.notEqual(renewed.upload,active.upload)
 assert.equal((await post('finish',active.upload,row)).status,403)
 page=await stream(url)
 const snapshot=await page.next('records')
 assert.deepEqual(snapshot.items.map(x=>x.row),[sample,row]);assert.equal(snapshot.temporary,null)
 assert.equal((await page.next('admin')).localCode,null)
 assert.equal((await post('enable',page.key,{accept:false})).status,200)
 assert.equal((await page.next('admin')).enabled,false)
 assert.equal(fs.existsSync(session),false)
 assert.equal((await post('finish',renewed.upload,row)).status,403)
 assert.equal((await post('enable',page.key,{accept:true})).status,409)
 parent.eof();assert.equal(await parent.done,0)
 parent=launch()
 assert.deepEqual(await parent.read(),{state:'ready',paired:false})
 page=await stream(url)
 await page.next('records')
 assert.match((await page.next('admin')).localCode,/^\d{6}$/)
 parent.eof();assert.equal(await parent.done,0)
 assert.equal(fs.existsSync(session),false)
})
test('mobile event stream only receives records even while the local code is active',{timeout:8000},async t=>{
 const {dir,web}=setup(t)
 const app=hub({dir,web,portable:true})
 t.after(()=>app.close())
 app.server.listen(0,'127.0.0.1');await once(app.server,'listening')
 app.preparePortable()
 const code=app.state().localCode
 assert.match(code,/^\d{6}$/)
 const crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite'),https=require('node:https')
 const key=crypto.randomBytes(32).toString('hex')
 const db=new DatabaseSync(path.join(dir,'hunterpie.sqlite'))
 db.prepare('INSERT INTO devices VALUES(?,?,?)').run('trusted-test-phone',crypto.createHash('sha256').update(key).digest('hex'),Date.now())
 db.close()
 const tls=require('../tls.cjs')(dir,'127.0.0.1')
 await app.startLan('127.0.0.1',0,tls)
 const client=https.get(app.state().lan.url+'/api/events',{ca:tls.cert,headers:{Cookie:'__Host-rb-hunterpie='+key}})
 const [res]=await once(client,'response')
 assert.equal(res.statusCode,200)
 for(let i=0;i<5;i++)app.confirmPortable('000000')
 app.writeRows([sample])
 let raw=''
 try{
  for await(const chunk of res){
   raw+=chunk
   if(raw.includes(sample.id))break
  }
 }finally{res.destroy();client.destroy()}
 assert.match(raw,/event: records/)
 assert.doesNotMatch(raw,/event: admin|localCode/)
})
