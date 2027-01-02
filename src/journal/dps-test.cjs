// Offline. Optionally pass CHROME, PREVIEW (built journal HTML) and DPS_SHOTS.
const test=require('node:test'),a=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),path=require('node:path')
const {validate,dpsCurve,curveExample,example,examples}=require('./archive.js')
const report=(damage1s,duration=damage1s.length*1000)=>validate({
 ...example(7),v:3,states:{},damage1s,duration,total:damage1s.reduce((a,b)=>a+b,0),dps:12.34
})

test('满窗口才计算滚动值，首秒和末秒没有差一秒',()=>{
 const r=report(Array(30).fill(100)),before=structuredClone(r)
 for(const n of [5,10,30]){
  const {points,peak,gap}=dpsCurve(r,n)
  a.equal(peak.end,n*1000)
  a.equal(gap,null)
  points.forEach(({mean,rolling},i)=>{
   a.equal(mean,100)
   a.equal(rolling,i+1>=n?100:null)
  })
 }
 a.deepEqual(r,before)
 const s=dpsCurve(report([1000,...Array(10).fill(0),500,...Array(3).fill(0)]))
 a.equal(s.points[9].rolling,100)
 a.equal(s.points[10].rolling,0)
 a.equal(s.points[11].rolling,50)
 a.deepEqual(s.gap,{start:1000,end:11000})
})
test('短场、真实零伤害、半秒结算、无明细和连续静默段',()=>{
 const curve=dpsCurve(report([100,73,29,0,0,38],5150),5)
 a.equal(curve.points[4].rolling,40.4)
 a.deepEqual(curve.points.at(-1),{end:5150,mean:240000/5150,rolling:null})
 a.deepEqual(curve.gap,{start:3000,end:5000})
 a.deepEqual(dpsCurve(report([0,0],1140)).gap,{start:0,end:1140})
 a.equal(dpsCurve(report([50],500)).peak,null)
 a.equal(dpsCurve(report([50],500)).points[0].mean,100)
 a.equal(dpsCurve(report(Array(10).fill(0))).peak.rolling,0)
 a.equal(dpsCurve(example(1)),null)
 a.equal(dpsCurve(curveExample(1),0),null)
})
test('逐秒记录只接受匹配任务时长和总伤的非负整数数组',()=>{
 const r=report([1,1,0])
 for(const bad of [[0,2],[2,0,0,0],[1,,1],[0,-1,3],[0,.5,1.5],null,undefined,[2,0,'0'],[1,1,1]])
  a.throws(()=>validate({...r,damage1s:bad}))
 a.throws(()=>validate({...r,v:2}))
 a.throws(()=>validate({...r,duration:36000001}))
 const long=dpsCurve(report(Array(36000).fill(2)))
 a.equal(long.points.length,36000)
 a.equal(long.points.at(-1).mean,2)
 for(const item of examples()){
  a.equal(item.source,'demo')
  a.equal(dpsCurve(item).points.at(-1).mean.toFixed(1),item.dps.toFixed(1))
 }
})
test('每个整秒的曲线和直接按原始区间求和相符',()=>{
 const r=curveExample(8)
 for(const n of [5,10,30]){
  const {points}=dpsCurve(r,n)
  for(const [i,p] of points.entries()){
   const sum=from=>r.damage1s.slice(from,i+1).reduce((a,b)=>a+b,0)
   a.equal(p.rolling,i+1<n?null:sum(i+1-n)/n)
   a.equal(p.mean,sum(0)/(i+1))
  }
 }
})
test('单场入口、状态叠加、键盘和成长曲线往返',{skip:!process.env.CHROME||!process.env.PREVIEW},async()=>{
 const {chromium}=require('playwright')
 const b=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-gpu','--disable-background-networking']})
 const problems=[]
 try{
  for(const width of [1440,880,390,320]){
   const phone=width<500
   const p=await b.newPage({viewport:{width,height:phone?910:1110},isMobile:phone,hasTouch:phone,
    reducedMotion:'reduce',offline:true,serviceWorkers:'block'})
   p.on('pageerror',err=>problems.push(err.message))
   p.on('request',req=>{if(/^https?:/.test(req.url()))problems.push(req.url())})
   await p.goto(pathToFileURL(process.env.PREVIEW).href,{waitUntil:'load'})
   const run=fn=>p.evaluate(fn)
   const click=s=>p.evaluate(s=>document.querySelector(s).click(),s)
   const check=async()=>{
    const bad=await run(()=>[...document.querySelectorAll('#rbJournal,.jrDps,.jrDpsStats,.jrDpsValues,.jrDpsTop,.jrHuntStamp')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.id))
    a.deepEqual(bad,[],'overflow at '+width+' '+bad)
    a.equal(await run(()=>document.querySelector('.jrDps svg').innerHTML.includes('NaN')),false)
   }
   const shot=async name=>{
    if(process.env.DPS_SHOTS)await p.screenshot({path:path.join(process.env.DPS_SHOTS,name+'-'+width+'.png'),animations:'disabled'})
   }
   await run(()=>document.fonts.ready.then(()=>document.activeElement.blur()))
   if(!await p.locator('#rbJournal[open]').count()){
    await click(phone?'#mJournal':'#rbArchive')
    await click('[data-do="preview"]')
   }
   await check()
   await shot('entry')
   a.equal(await run(()=>document.querySelectorAll('.jrDps svg polyline').length),2)
   await click('.jrJumpDps')
   a.equal(await run(()=>document.activeElement.id),'jrDpsTitle')
   a.ok(await run(()=>document.querySelector('.jrDps').getBoundingClientRect().top<100))
   await click('.jrSkill [data-arg=counter]')
   a.equal(await run(()=>document.querySelector('.jrDps select').value),'counter')
   a.ok(await run(()=>document.querySelectorAll('.jrDps svg rect').length)>0)
   await run(()=>document.activeElement.blur())
   await check();await shot('curve')
   for(const n of [5,30,10]){
    await click('.jrDpsWindows [value="'+n+'"]')
    a.equal(await run(()=>document.querySelector('.jrDpsWindows [aria-pressed=true]').value),String(n))
    const peak=dpsCurve(curveExample(32),n).peak.rolling
    a.equal(await run(()=>document.querySelector('.jrDpsStats b').textContent),peak.toFixed(1))
   }
   await run(()=>document.getElementById('jrDpsSeek').focus())
   await p.keyboard.press('Home')
   await p.keyboard.press('ArrowRight')
   a.match(await run(()=>document.getElementById('jrDpsSeek').getAttribute('aria-valuetext')),/^0:02，近 10 秒 —/)
   await p.keyboard.press('End')
   a.match(await run(()=>document.querySelector('.jrDpsMean').textContent),/187.6/)
   await click('[data-do=timeline]')
   a.equal(await run(()=>document.querySelector('.jrDps select').value),'counter')
   await click('.jrNav [data-arg=trend]')
   await run(()=>document.querySelector('.jrSeek input').focus())
   await p.keyboard.press('ArrowLeft')
   const id=await run(()=>document.querySelector('.jrOpenPoint').dataset.arg)
   await click('.jrOpenPoint')
   a.equal(await run(()=>document.querySelector('.jrEntry.chosen').dataset.arg),id)
   a.equal(await run(()=>document.activeElement.id),'jrDpsTitle')
   await check()
   await click('[data-do=returnTrend]')
   a.equal(await run(()=>document.querySelector('.jrOpenPoint').dataset.arg),id)
   a.ok(await run(()=>document.activeElement.matches('.jrOpenPoint')))
   await click('.jrNav [data-arg=book]')
   await p.evaluate(()=>new Promise(done=>{
    const dialog=document.getElementById('rbJournal')
    dialog.addEventListener('close',()=>done(),{once:true})
    dialog.querySelector('[data-do=back]').click()
   }))
   const button=phone?'#mJournal':'#rbArchive'
   const box=await p.evaluate(s=>document.querySelector(s)?.getBoundingClientRect().toJSON(),button)
   a.ok(box?.width>0&&box.x>=0&&box.right<=width+1,'visible home entry at '+width)
   if(phone)await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
   else await p.mouse.click(box.x+box.width/2,box.y+box.height/2)
   a.ok(await run(()=>document.querySelector('#rbJournal[open] .jrDps')!=null),'reopened from home '+width)
   await check()
   await p.close()
  }
  a.deepEqual(problems,[])
 }finally{await b.close()}
})
