// Offline, disposable, two origins, no timers to poll for changes.
const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {once}=require('node:events'),{DatabaseSync}=require('node:sqlite'),assert=require('node:assert/strict')
const archive=require('../archive.js'),{createRelay}=require('./server.cjs')
const [site,out]=process.argv.slice(2)
const random=()=>require('node:crypto').randomBytes(32).toString('hex')
const listen=async server=>{server.listen(0,'127.0.0.1');await once(server,'listening');return 'http://127.0.0.1:'+server.address().port}
const send=(p,data,auth)=>fetch(api+'/v1/'+p,{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})}})
let api,app,browser,db
const web=http.createServer((req,res)=>{
 const name=req.url.split('?')[0].slice(1)||'index.html'
 if(!/^[\w.-]+$/.test(name)||!fs.existsSync(path.join(site,name)))return res.writeHead(404).end()
 let data=fs.readFileSync(path.join(site,name))
 if(name==='index.html')data=data.toString().replace(/<meta name="rb-relay"[^>]*>/,'').replace('</head>','<meta name="rb-relay" content="'+api+'"></head>')
 res.writeHead(200,{'Content-Type':({html:'text/html; charset=utf-8',js:'text/javascript',webp:'image/webp',jpg:'image/jpeg'})[name.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'}).end(data)
})
function observed(page,selector,includes=''){
 return page.evaluate(([selector,includes])=>new Promise((ok,no)=>{
  let timeout
  const observer=new MutationObserver(check)
  function check(){
   const node=document.querySelector(selector)
   if(node&&node.innerText.includes(includes)){observer.disconnect();clearTimeout(timeout);ok(node.innerText)}
  }
  timeout=setTimeout(()=>{observer.disconnect();no(Error('Missing '+selector+' '+includes+' / '+document.querySelector('#rbJournal')?.innerText.slice(0,186).replace(/\d{6}/g,'…')))},6500)
  observer.observe(document,{subtree:true,childList:true,attributes:true});check()
 }),[selector,includes])
}
async function run(){
 const origin=await listen(web),dir=fs.mkdtempSync(path.join(out,'unit-'))
 app=createRelay({origin,dir})
 api=await listen(app.server)
 db=new DatabaseSync(path.join(dir,'relay.sqlite'),{readOnly:true})
 const count=()=>db.prepare('select count(*) n from reports').get().n
 browser=await chromium.launch({executablePath:process.env.CHROME,args:['--disable-gpu']})
 const ctx=await browser.newContext({viewport:{width:1380,height:894}})
 const errors=[],hits=[]
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
 ctx.on('request',r=>{if(r.url().startsWith(api))hits.push(r.url().slice(api.length))})
 await ctx.route('**/*',r=>[origin,api].includes(new URL(r.request().url()).origin)?r.continue():r.abort())
 const ticket=random(),writer=random()
 const fresh=()=>ctx.newPage()
 let p=await fresh()
 const go=page=>page.goto(origin+'/?hunts',{waitUntil:'load'})
 const ack=page=>page.waitForResponse(r=>r.url()===api+'/v1/ack'&&r.status()===200,{timeout:8000})
 const report=i=>({...archive.example(32,'锁刃龙 / 历战王','弓',Date.now()+i),source:'hunterpie',id:'hp-test-'+i})
 await go(p);await observed(p,'#rbJournal','用 HunterPie 自动记录')
 await p.locator('[data-do=preview]').click();await observed(p,'.jrEntry')
 await p.locator('[data-do=exit]').click()
 assert.equal(hits.length,0)
 await p.evaluate(()=>localStorage.setItem('wildsLab31saves',JSON.stringify([{name:'我常用的弓装',b:pack()}])))
 await p.goto('about:blank')
 await p.goto(origin+'/?hunts#rbpair='+ticket,{waitUntil:'load'})
 const code=(await observed(p,'.jrLocalCode')).trim()
 assert.match(code,/^\d{6}$/)
 assert(!p.url().includes(ticket))
 assert.equal(await p.locator('#rbStudio[open]').count(),0)
 if(!out.includes('noimages')){
  await p.addStyleTag({content:'#rbJournal .jrLocalCode {font-size:0!important} #rbJournal .jrLocalCode:after{content:"••••••";font-size:48px}'})
  await p.screenshot({path:path.join(out,'配对示意.png')})
 }
 assert.equal((await send('claim',{ticket,writer,code})).status,200)
 await observed(p,'#rbJournal','配对成功');await p.close()
 console.log('Unpaired site idle, first pairing, clean URL, empty history OK')
 for(let i=0;i<34;i++)assert.equal((await send('finish',report(i),writer)).status,200)
 assert.equal(count(),34)
 p=await fresh()
 const two=new Promise(ok=>{let n=0;p.on('response',res=>{if(res.url()===api+'/v1/ack'&&res.status()===200&&++n===2)ok()})})
 await p.goto(origin,{waitUntil:'load'})
 await Promise.race([two,new Promise((_,no)=>setTimeout(()=>no(Error('Expected both ACK batches')),7000).unref())])
 assert.equal(count(),0)
 await p.locator('#rbArchive').click()
 await observed(p,'#rbJournal','34 场')
 assert.ok((await p.evaluate(()=>localStorage.getItem('wildsLab31saves'))).includes('我常用的弓装'))
 await p.screenshot({path:path.join(out,'战报示意.png')})
 console.log('Closed site → homepage → two batches → browser commit → relay empty, existing loadout preserved')
 const got=ack(p)
 assert.equal((await send('finish',{id:'failed-011',result:'failed'},writer)).status,200)
 await got;await observed(p,'.jrEnd','任务失败')
 const got2=ack(p)
 assert.equal((await send('finish',{id:'abandon-012',result:'abandoned'},writer)).status,200)
 await got2;await observed(p,'.jrEnd','中途退出')
 await p.close()
 const test=report(51)
 assert.equal((await send('finish',test,writer)).status,200)
 p=await fresh()
 await p.addInitScript(()=>{
  const put=IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put=function(...args){
   const result=put.apply(this,args)
   if(this.name==='records')this.transaction.abort()
   return result
  }
 })
 await go(p);await observed(p,'#rbJournal','本地保存失败');assert.equal(count(),1)
 await p.close()
 p=await fresh()
 const recover=ack(p);await go(p);await recover
 await observed(p,'#rbJournal','35 场');assert.equal(count(),0)
 assert.equal(await p.locator('.jrEnd').count(),0)
 assert.equal((await send('finish',test,writer)).status,200);assert.equal(count(),0)
 console.log('SSE fail/quit, rejected IndexedDB commit → no ACK, reload/recovery and idempotent retries OK')
 await p.setViewportSize({width:375,height:812})
 await p.locator('[data-do=tab][data-arg=manage]').click()
 await observed(p,'#rbJournal','解除配对')
 await p.screenshot({path:path.join(out,'设备示意.png')})
 assert(await p.evaluate(()=>document.querySelector('#rbJournal').scrollWidth<=376))
 p.once('dialog',d=>d.accept())
 await p.locator('[data-do=unlink]').click()
 await observed(p,'#rbJournal','已解除')
 assert.equal((await send('finish',report(100),writer)).status,401)
 await go(p);await observed(p,'.jrEntry')
 await p.locator('[data-do=tab][data-arg=manage]').click()
 await observed(p,'#rbJournal','35 场')
 assert.deepEqual(errors,[])
 console.log('Revoked writer blocked; local records preserved; no page errors.')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await browser?.close();db?.close();app?.close();web.closeAllConnections();web.close()})
