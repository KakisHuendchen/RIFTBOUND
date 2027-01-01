// node src/journal/advice-test.cjs <fresh journal web> [<previous web directory or offline HTML>]
// Uses the actual lazy studio in a disposable context. Every file is served
// from the supplied directory by Playwright, without a listener or a relay.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const [site,before]=process.argv.slice(2)
const home='http://127.0.0.1:17664'
const errors=[]
async function open(browser,folder,hold){
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),name=url.pathname.slice(1)||'index.html'
  if(url.origin!==home||!/^[\w.-]+$/.test(name))return route.abort()
  if(name==='studio.js'&&hold){hold.ready.resolve();await hold.release.promise}
  const file=name==='index.html'&&/\.html$/i.test(folder)?folder:path.join(folder,name)
  if(name==='index.html'){
   const html=fs.readFileSync(file,'utf8')
   const body=html.includes('name="rb-preview"')?html:html.replace('</head>','<meta name="rb-preview"></head>')
   return route.fulfill({contentType:'text/html;charset=utf-8',body})
  }
  return fs.existsSync(file)?route.fulfill({path:file}):route.abort()
 })
 await page.goto(home+'/',{waitUntil:'load'})
 return page
}
async function scores(browser,folder){
 const p=await open(browser,folder)
 const data=await p.evaluate(async()=>{
  const output=[]
  for(let i=0;i<14;i++){
   const field=$('type')
   field.value=i;field.dispatchEvent(new Event('change'));webActions.ensurePanels()
   const build=pack(),original=JSON.stringify(build)
   const reports=Array.from({length:10},(_,j)=>archiveCore.example(j,groups[target][0],types[i],1798778800000-j))
   for(const records of [reports.slice(0,1),reports]){
    const averages=archiveCore.average(records)
    const result=await huntAdvice.calculate({build,targetId:target,averages,active:()=>true})
    if(!result.options.length||result.options.length>3)throw Error('Missing candidates '+i)
    if(original!==JSON.stringify(pack())||original!==JSON.stringify(build))throw Error('Changed editor '+i)
    output.push(result)
   }
  }
  return output
 })
 await p.close()
 return data
}
async function interactions(browser){
 const hold={ready:Promise.withResolvers(),release:Promise.withResolvers()}
 const p=await open(browser,site,hold)
 const call=(act,arg)=>p.evaluate(([act,arg])=>window.act(act,arg),[act,arg])
 const visible=selector=>p.evaluate(s=>window.observed(s),selector)
 const frame=()=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const state=()=>p.evaluate(()=>({
  cancelled:!!document.querySelector('[data-do=cancelTrial]'),
  advice:!!document.querySelector('.jrAdvice'),
  result:!!document.querySelector('.jrResult'),
  active:document.activeElement.dataset.arg,
  disabled:[...document.querySelectorAll('[data-do=advise],[data-do=adviceDetail]')].map(b=>b.disabled),
  pending:!!document.querySelector('.jaPending'),
  clipped:$('rbJournal').scrollWidth>$('rbJournal').clientWidth+1
 }))
 await p.evaluate(()=>{
  window.act=(act,arg)=>{
   const el=document.querySelector('[data-do="'+act+'"]'+(arg?'[data-arg="'+arg+'"]':''))
   if(!el||el.disabled)throw Error('Unavailable action '+act)
   el.click()
  }
  window.observed=selector=>new Promise((ok,no)=>{
   const timer=setTimeout(()=>{observer.disconnect();no(Error('Missing '+selector))},5000)
   const check=()=>{if(document.querySelector(selector)){observer.disconnect();clearTimeout(timer);ok()}}
   const observer=new MutationObserver(check)
   observer.observe($('rbJournal'),{childList:true,subtree:true});check()
  })
  window.started=0;window.painted=false
  const original=window.riftTrial
  window.finished=new Promise(resolve=>window.complete=resolve)
  window.riftTrial=Object.assign(async(...args)=>{
   const i=++window.started
   if(i===1&&!window.painted)throw Error('Started before busy frame')
   try{return await original(...args)}finally{if(i===1)window.complete()}
  },original)
  act('quickTrial')
  requestAnimationFrame(()=>{window.painted=!!document.querySelector('[data-do=cancelTrial]')})
 })
 await Promise.race([hold.ready.promise,new Promise((_,no)=>setTimeout(()=>no(Error('No lazy request')),5000).unref())])
 const waiting=await state()
 assert.ok(waiting.cancelled&&!waiting.clipped)
 assert.deepEqual(waiting.disabled,[true,true])
 await call('cancelTrial')
 assert.deepEqual((await state()).disabled,[false,false])
 await call('advise');await frame()
 assert.ok((await state()).pending)
 await call('adviceBack')
 assert.ok(!(await state()).advice)
 await call('quickTrial');await frame()
 await call('tab','counts')
 hold.release.resolve()
 await p.evaluate(()=>window.finished)
 await frame()
 assert.equal((await state()).active,'counts')
 await call('tab','book')
 const old=await state()
 assert.ok(!old.cancelled&&!old.result&&!old.advice)
 console.log('PASS delayed studio, busy paint, disabled advice, cancel, tab switch and stale completion')
 await p.evaluate(()=>{
  const field=document.querySelector('.jrCode textarea')
  field.closest('details').open=true;field.value='draft-code'
  act('trialImport');act('cancelTrial')
 })
 assert.equal(await p.locator('.jrCode textarea').inputValue(),'draft-code')
 await call('quickTrial');await visible('.jrResult')
 await p.setViewportSize({width:320,height:700})
 await call('advise')
 assert.ok(!(await state()).clipped)
 await call('adviceOne');await call('adviceRecent');await visible('.jaScores')
 assert.match(await p.locator('.jaCaption').innerText(),/最近 10 场/)
 assert.deepEqual(await p.locator('.jaScores b').allTextContents(),['183.2','190.2','+7.0'])
 await p.evaluate(()=>{act('adviceOne');act('tab','manage')})
 await frame()
 await call('tab','book')
 assert.ok((await state()).result&&!(await state()).advice)
 console.log('PASS import draft, rapid scope switch, retained completed trial and 320px layout')
 await p.evaluate(async()=>{
  const start=window.started
  act('advise');act('adviceBack')
  await huntAdvice.painted()
  if(window.started!==start)throw Error('Cancelled before paint but started scoring')
  act('advise')
  document.querySelector('[data-do=tab][data-arg=trend]').focus()
  await observed('.jaScores')
  if(document.activeElement.dataset.arg!=='trend')throw Error('Completion took keyboard focus')
  act('adviceBack')
  const input=document.querySelector('.jrTime input')
  input.closest('details').open=true
  input.value='4.5'
  act('trialTime')
  await observed('.jrResult [value="4.5"]:not([readonly])')
  if(!document.activeElement.matches('.jrResult'))throw Error('No focus after timed trial')
  act('advise')
  await observed('.jaScores')
  if(!document.querySelector('.jaCaption').textContent.includes('4.5 秒'))throw Error('Timing not retained')
  act('adviceBack')
  const scope=document.querySelector('[data-key=scope]')
  scope.value='all'
  scope.dispatchEvent(new Event('change',{bubbles:true}))
  act('quickTrial')
  await observed('.jrResult')
 })
 console.log('PASS pre-paint cancel, navigation focus, revised timing, all-history input')
 const details=await p.evaluate(async()=>{
  const scheduler=window.scheduler,original=scheduler.yield,run=window.riftTrial
  const checkpoints=[]
  let calls=0
  try{
   scheduler.yield=function(){checkpoints.push(calls);return original.call(this)}
   window.riftTrial=(...args)=>{calls++;return run(...args)}
   const data=archiveCore.examples()
   const averages=archiveCore.average(huntAdvice.recent(data,data[0],types[w]))
   const result=await huntAdvice.calculate({build:pack(),targetId:target,averages,active:()=>true})
   return {candidates:result.total,calls,checkpoints}
  }finally{scheduler.yield=original;window.riftTrial=run}
 })
 assert.ok(details.checkpoints.includes(1))
 console.log('Default bow scorer',details)
 const cancelled=await p.evaluate(async()=>{
  let calls=0,alive=true
  const run=window.riftTrial
  try{
   window.riftTrial=async(...args)=>{
    const scored=await run(...args)
    if(++calls===1)alive=false
    return scored
   }
   const result=await huntAdvice.calculate({build:pack(),targetId:target,averages:archiveCore.average(archiveCore.examples()),active:()=>alive})
   return {calls,aborted:result===null}
  }finally{window.riftTrial=run}
 })
 assert.deepEqual(cancelled,{calls:1,aborted:true})
 await p.evaluate(()=>Object.defineProperty(window,'scheduler',{value:undefined,configurable:true}))
 await call('advise');await visible('.jaScores')
 assert.deepEqual(await p.locator('.jaScores b').allTextContents(),['183.2','190.2','+7.0'])
 console.log('PASS early cancellation after one evaluation and no-scheduler fallback')
 await p.close()
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-gpu']})
 try{
  await interactions(browser)
  const current=await scores(browser,site)
  if(before)assert.deepEqual(current,await scores(browser,before))
  console.log('PASS 14 weapons × 2 scopes, input and editor unmodified'+(before?', exact pre-change parity':''))
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,1300));process.exitCode=1})
