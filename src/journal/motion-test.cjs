// node src/journal/motion-test.cjs <fresh journal web>
// Only the supplied static files and bundled demo reports are used.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dir=process.argv[2],home='http://127.0.0.1:17664'
async function verify(browser,width,reducedMotion){
 const p=await browser.newPage({viewport:{width,height:850},reducedMotion,serviceWorkers:'block'})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',route=>{
  const u=new URL(route.request().url()),name=u.pathname.slice(1)||'index.html'
  if(u.origin!==home||!/^[\w.-]+$/.test(name))return route.abort()
  const file=path.join(dir,name)
  if(name==='index.html'){
   const html=fs.readFileSync(file,'utf8').replace('</head>','<meta name="rb-preview"></head>')
   return route.fulfill({contentType:'text/html;charset=utf-8',body:html})
  }
  return fs.existsSync(file)?route.fulfill({path:file}):route.abort()
 })
 await p.goto(home+'/',{waitUntil:'load'})
 const result=await p.evaluate(async reduced=>{
  const root=document.getElementById('rbJournal'),el=s=>root.querySelector(s)
  const all=s=>[...root.querySelectorAll(s)],check=(v,msg)=>{if(!v)throw Error(msg)}
  const expectMotion=(node,name,pseudo)=>check(getComputedStyle(node,pseudo).animationName===(reduced?'none':name),name)
  const click=(act,key='')=>el('[data-do="'+act+'"]'+key).click()
  const ready=selector=>new Promise((ok,no)=>{
   const timeout=setTimeout(()=>{observer.disconnect();no(Error(selector))},6000)
   function done(){if(el(selector)){clearTimeout(timeout);observer.disconnect();ok()}}
   const observer=new MutationObserver(done)
   observer.observe(root,{childList:true,subtree:true});done()
  })
  const original=JSON.stringify(pack())
  click('quickTrial');await ready('.jrResult')
  expectMotion(el('.jrQuick strong'),'jrResultIn')
  click('advise');await ready('.jaScores')
  expectMotion(el('.jaBody'),'jrResultIn')
  const state=()=>Object.fromEntries(all('[data-ja]').map(n=>[n.dataset.ja,n.textContent]))
  const selections=[]
  const verifyChange=before=>{
   const now=state(),changes=[]
   for(const node of all('[data-ja]')){
    const key=node.dataset.ja,changed=before[key]!==now[key]
    check(node.classList.contains('jaChanged')===changed,'Incorrect change '+key)
    expectMotion(node,changed?'jaUnderline':'none','::after')
    if(changed)changes.push(key)
   }
   check(root.scrollWidth<=root.clientWidth+1,'Overflow')
   const bounds=()=>all('.jaHero,.jaLocation,.jaScores,.jrSuggestions').map(n=>n.getBoundingClientRect().toJSON())
   const old=JSON.stringify(bounds())
   all('.jaChanged').forEach(n=>n.classList.remove('jaChanged'))
   check(JSON.stringify(bounds())===old,'Changed layout')
   selections.push(changes)
  }
  for(const i of [1,1,2,0]){
   const before=state()
   click('advicePick','[data-choice="'+i+'"]')
   check(document.activeElement.dataset.choice===String(i),'Lost selected choice')
   verifyChange(before)
  }
  const before=state()
  click('adviceOne');await ready('.jaScores');verifyChange(before)
  check(JSON.stringify(pack())===original,'Edited build')
  click('tab','[data-arg=trend]')
  expectMotion(el('.jrTrend'),'jrSectionIn')
  check(document.activeElement.dataset.arg==='trend','Lost tab focus')
  el('.jrSeek button').click()
  expectMotion(el('.jrPick'),'jrPointMark')
  const range=el('.jrSeek input')
  range.dispatchEvent(new PointerEvent('pointerdown'))
  range.value='2'
  range.dispatchEvent(new Event('input',{bubbles:true}))
  range.dispatchEvent(new Event('change',{bubbles:true}))
  expectMotion(el('.jrPick'),'none')
  check(el('.jrPick').dataset.arg===el('.jrOpenPoint').dataset.arg,'Wrong selected hunt')
  huntUI.draw()
  check(!el('.jrMarked,.jrSectionIn,.jrResultIn,.jaChanged'),'Replayed on refresh')
  // The default bow's three alternatives happen to share the same socket.
  // Exercise real changes of the removed jewel and socket on a second setup.
  if(innerWidth===1440){
   const weapon=document.getElementById('type')
   weapon.value=7;weapon.dispatchEvent(new Event('change'));webActions.ensurePanels()
   const sample=pack(),make=archiveCore.curveExample
   const fire=catalog.findIndex((v,i)=>v[1]==='武器珠'&&v[2]===1&&v[21]&&pieces[i]?.length===1)
   check(fire>=0,'Missing sample weapon jewel')
   sample.config.gems=sample.config.gems.map((slots,i)=>slots.map((_,j)=>!i&&catalog[sample.config.gear[i]][2+j]?fire:-1))
   restore(sample,true);restore(sample)
   archiveCore.curveExample=(...args)=>{
    const row=make(...args)
    row.states.evade=[[0,row.duration]]
    return row
   }
   click('demo')
   archiveCore.curveExample=make
   click('advise')
   await ready('.jaScores')
   const earlier=state()
   click('advicePick','[data-choice="1"]')
   verifyChange(earlier)
   check(selections.at(-1).includes('place')&&selections.at(-1).includes('old'),'Missing socket change '+JSON.stringify([earlier,state()]))
  }
  return selections
 },reducedMotion==='reduce')
 assert.ok(result[0].includes('new'))
 assert.deepEqual(result[1],[])
 assert.deepEqual(errors,[])
 await p.close()
 console.log('PASS',width,reducedMotion,JSON.stringify(result))
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-gpu']})
 try{
  for(const [width,motion] of [[1440,'no-preference'],[320,'no-preference'],[390,'reduce']])await verify(browser,width,motion)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
