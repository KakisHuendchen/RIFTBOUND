// One-shot browser check of release payload. The test profile is created by verify.py.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {spawn}=require('node:child_process'),{once}=require('node:events'),{createInterface}=require('node:readline')
const path=require('node:path'),fs=require('node:fs')
const [v,probe,local]=process.argv.slice(2),session=path.join(local,'RIFTBOUND-Journal/hunterpie-session.json')
const url='http://127.0.0.1:48672/?hunts'
let host,answer,end,browser
const start=async expected=>{
 host=spawn('dotnet',[probe,local,process.execPath],{stdio:['pipe','pipe','inherit']})
 answer=createInterface({input:host.stdout})[Symbol.asyncIterator]()
 end=once(host,'exit')
 assert.equal((await answer.next()).value,expected)
}
const send=async(code,expected)=>{
 host.stdin.write(code+'\n')
 assert.equal((await answer.next()).value,expected)
}
const stop=async()=>{
 host.stdin.end('stop\n')
 assert.equal((await end)[0],0)
 assert.ok(!fs.existsSync(session))
 host=null
}
const requests=[],errors=[]
async function page(width=1440){
 const p=await browser.newPage({viewport:{width,height:width<800?920:960},isMobile:width<800,hasTouch:width<800})
 p.setDefaultTimeout(5000)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:48672/'))requests.push(r.url())})
 await p.goto(url)
 await p.getByText('HUNT LOG 06',{exact:false}).first().waitFor()
 return p
}
;(async()=>{
 try{
  await start('consent')
  assert.ok(!fs.existsSync(session))
  browser=await chromium.launch({executablePath:process.env.CHROME,args:['--disable-gpu']})
  const pc=await page()
  const code=await pc.locator('.jrLocalCode').innerText()
  assert.match(code,/^\d{6}$/)
  assert.equal(await pc.locator('[data-do=enable]').count(),0)
  await pc.screenshot({path:path.join(v,'pair.png')})
  const phone=await page(375)
  assert.equal(await phone.locator('.jrLocalCode').innerText(),code)
  assert.ok(await phone.locator('#rbJournal').evaluate(d=>d.scrollWidth<=d.clientWidth))
  await phone.screenshot({path:path.join(v,'pair-mobile.png')})
  await phone.close()
  await send('000000','retry');assert.ok(!fs.existsSync(session))
  await send(code,'confirmed')
  await pc.locator('.jrLocalCode').waitFor({state:'detached'})
  await pc.getByText(/已配对 · 本机接收已开启/).waitFor()
  await pc.screenshot({path:path.join(v,'confirmed.png')})
  await pc.close()
  const {upload}=JSON.parse(fs.readFileSync(session,'utf8'))
  const finish=async report=>{
   const r=await fetch(new URL('/api/finish',url),{method:'POST',headers:{authorization:'Bearer '+upload,'content-type':'application/json'},body:JSON.stringify(report)})
   assert.equal(r.status,200)
   return (await r.json()).added
  }
  const row={v:2,id:'test-case-0001',result:'success',source:'hunterpie',duration:60000,at:Date.now(),weapons:['双剑'],targets:['锁刃龙 / 普通'],dps:123.4,total:7404,states:{counter:[[0,45000]],rage:[[0,30000]]}}
  assert.equal(await finish(row),1)
  assert.equal(await finish(row),0)
  assert.equal(await finish({...row,id:'test-case-0002',result:'failed'}),0)
  await stop()
  await start('automatic')
  assert.notEqual(JSON.parse(fs.readFileSync(session,'utf8')).upload,upload)
  const again=await page()
  await again.locator('.jrHero h2').filter({hasText:'锁刃龙'}).waitFor()
  assert.equal(await again.locator('.jrLocalCode').count(),0)
  assert.equal(await again.locator('.jrEntry').count(),1)
  assert.match(await again.locator('.jrKPI').innerText(),/123\.4/)
  assert.match(await again.locator('.jrSkill').first().innerText(),/75%/)
  await again.screenshot({path:path.join(v,'record.png')})
  await again.locator('[data-do=tab][data-arg=manage]').click()
  again.on('dialog',d=>d.accept())
  await again.locator('[data-do=enable]').click()
  await again.getByText(/已停止接收。重新启动/).waitFor()
  assert.ok(!fs.existsSync(session))
  await again.close()
  await stop()
  await start('consent')
  assert.ok(!fs.existsSync(session));await stop()
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  console.log('PASS cache repair, C# parent → Node child, first pair / retry / relaunch, browser closed, success only, deduplication, revocation, no off-device web requests')
 }finally{
  if(host?.exitCode===null)host.stdin.end()
  if(browser)await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
