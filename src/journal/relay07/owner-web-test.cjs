// Disposable loopback relay + two independent browser profiles, simulated dates.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http')
const {once}=require('node:events'),assert=require('node:assert/strict')
const {createHash,randomBytes}=require('node:crypto')
const {createRelay}=require('./server.cjs')
const [site,out]=process.argv.slice(2)
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rb-stats-'))
const listen=async s=>{s.listen(0,'127.0.0.1');await once(s,'listening');return 'http://127.0.0.1:'+s.address().port}
let api,relay,browser
const web=http.createServer((req,res)=>{
 const file=req.url.split('?')[0].slice(1)||'index.html'
 if(!/^[\w.-]+$/.test(file)||!fs.existsSync(path.join(site,file)))return res.writeHead(404).end()
 let data=fs.readFileSync(path.join(site,file))
 if(file==='index.html')data=data.toString().replace(/<meta name="rb-relay"[^>]*>/,'').replace('</head>','<meta name="rb-relay" content="'+api+'"></head>')
 res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript':file.endsWith('.html')?'text/html; charset=utf-8':'image/webp'})
 res.end(data)
})
async function run(){
 const origin=await listen(web)
 const state=path.join(dir,'state')
 relay=createRelay({dir:state,origin,now:()=>Date.parse('2027-01-03T08:00:00Z')})
 api=await listen(relay.server)
 const ticket=randomBytes(32).toString('hex')
 fs.writeFileSync(path.join(state,'owner-ticket.json'),JSON.stringify({digest:createHash('sha256').update(ticket).digest('hex'),expiresAt:Date.parse('2027-01-03T09:00:00Z')}),{mode:0o600})
 fs.writeFileSync(path.join(dir,'downloads-07.log'),'2027-01-02\n2027-01-02\n2027-01-03\n')
 const get=async(key,method='GET',src=origin)=>(await fetch(api+'/v1/owner/'+(method==='POST'?'claim':'stats'),{method,headers:{Origin:src,Authorization:'Bearer '+key}})).status
 assert.equal(await get(ticket),401)
 assert.equal(await get(ticket,'POST','https://example.org'),403)
 browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-gpu','--disable-background-networking']})
 let requests=0
 const problems=[]
 async function open(owner){
  const p=await browser.newPage({viewport:{width:390,height:864},reducedMotion:'reduce',serviceWorkers:'block'})
  p.on('pageerror',e=>problems.push(e.name))
  await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.pathname.startsWith('/v1/owner/'))requests++
   if(![origin,api].includes(u.origin)||u.search.includes(ticket))return r.abort()
   return r.continue()
  })
  await p.goto(origin+'/?hunts'+(owner?'#rbowner='+ticket:''),{waitUntil:'load'})
  assert(!p.url().includes(ticket))
  return p
 }
 const guest=await open(false),p=await open(true)
 assert.equal(requests,0)
 assert.equal(await guest.locator('.jrOwnerPanel').count(),0)
 assert.equal(await p.locator('[data-owner=claim]').count(),1)
 const figures=page=>page.evaluate(()=>[...document.querySelectorAll('.jrOwnerPanel dd')].map(el=>el.textContent))
 async function click(page,action,method){
  const ready=page.waitForResponse(r=>r.url()===api+'/v1/owner/stats'&&r.request().method()===method,{timeout:5000})
  await page.locator('[data-owner='+action+']').click()
  if(method==='DELETE')await page.locator('.jrConfirm button[value=accept]').click()
  assert.equal((await ready).status(),200)
 }
 await click(p,'claim','GET')
 await p.locator('.jrOwnerPanel dd').first().waitFor({timeout:4500})
 assert.deepEqual(await figures(p),['3','1','2','3'])
 assert.equal(await get(ticket,'POST'),401)
 await guest.reload()
 assert.equal(await guest.locator('.jrOwnerPanel').count(),0)
 for(const width of [320,390,1440]){
  await p.setViewportSize({width,height:888})
  assert(await p.evaluate(()=>document.querySelector('#rbJournal').scrollWidth<=innerWidth+1))
  if(out)await p.screenshot({path:path.join(out,'stats-demo-'+width+'.png'),animations:'disabled'})
 }
 const token=await p.evaluate(()=>localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('riftbound-owner-downloads-07:'))))
 assert(token&&!((await p.content()).includes(token)))
 await p.reload()
 await p.locator('.jrOwnerPanel dd').first().waitFor({timeout:4500})
 assert.equal(requests,3)
 fs.appendFileSync(path.join(dir,'downloads-07.log'),'2027-01-03\n')
 await click(p,'refresh','GET')
 await p.getByText('4',{exact:true}).first().waitFor({timeout:4500})
 assert.deepEqual(await figures(p),['4','2','2','4'])
 await click(p,'revoke','DELETE')
 assert.equal(await get(token),401)
 await p.reload()
 assert.equal(await p.locator('.jrOwnerPanel').count(),0)
 assert.deepEqual(problems,[])
 console.log('PASS distinct guest/owner, origin check, one-time link, persistence, date counters, manual refresh, revocation and reload.')
}
run().catch(e=>{console.error(e.name,e.message.replace(/[a-f0-9]{40,}/g,'[redacted]').slice(0,220));process.exitCode=1}).finally(async()=>{
 await browser?.close();relay?.close();web.closeAllConnections();web.close()
 fs.rmSync(dir,{recursive:true,force:true})
})
