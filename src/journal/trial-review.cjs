// Integration test for the loopback site's real editor, saves and end-of-hunt UI.
// All data lives in this test's disposable server and browser contexts.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const {once}=require('node:events'),fs=require('node:fs'),path=require('node:path')
const {hub}=require('./server.cjs')
const t=process.env.T,dir=fs.mkdtempSync(path.join(t,'trial-'))
const app=hub({dir,web:process.argv[2]||path.join(t,'RIFTBOUND-Journal/web')})
const record={v:2,source:'hunterpie',id:'legacy-001',at:Date.now(),duration:60000,result:'success',
 weapons:['双剑'],targets:['锁刃龙 / 未知'],total:6636,dps:110.6,states:{rage:[[0,47580]]}}
const other={...record,id:'known-000',at:record.at-1000,targets:['锁刃龙 / 普通'],
 states:{rage:[[0,12000]],counter:[[0,27000]],latent:[[0,36000]],fury:[[0,19800]],evade:[[0,3500]],burst:[[0,55000]]}}
;(async()=>{
 let br
 try{
  app.writeRows([record,other,{...other,id:'known-001',at:record.at-2000,states:{rage:[[0,54000]]}},
   {...other,id:'no-match',at:record.at-3000,states:{burst:[[0,53000]]}},
   {...other,id:'multi-00',at:record.at-4000,targets:['锁刃龙 / 普通','海龙 / 普通']}])
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening')
  br=await chromium.launch({executablePath:process.env.CHROME,args:['--disable-gpu']})
  const errors=[]
  for(const width of [1440,390,320]){
   const p=await br.newPage({viewport:{width,height:960},isMobile:width<800,hasTouch:width<800})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('request',r=>{if(r.url().startsWith('https://'))errors.push('external request')})
   p.setDefaultTimeout(4500)
   const act=a=>p.locator('#rbJournal [data-do="'+a+'"]').first().click()
   const pick=(k,v)=>p.locator('.jrTrial [data-key="'+k+'"]').selectOption(v)
   const choose=async name=>pick('loadout',await p.locator('[data-key=loadout] option').filter({hasText:name}).getAttribute('value'))
   const selectReport=id=>p.locator('.jrEntry[data-arg="'+id+'"]').click()
   const state=()=>p.evaluate(()=>({b:pack(),other:work[3],saves:localStorage.getItem('wildsLab31saves')}))
   const run=async()=>{
    await act('apply')
    const box=p.locator('.jrResult,.jrTrialError')
    await box.waitFor()
    assert.ok(await p.locator('#rbJournal').evaluate(d=>d.open&&d.scrollWidth<=d.clientWidth))
    return box.innerText()
   }
   await p.goto('http://127.0.0.1:'+app.server.address().port+'/')
   const data=await p.evaluate(()=>{
    const prev=pack()
    target=groups.findIndex(g=>g[0]==='海龙 / 历战');w=3;setup()
    const saved=pack(),c=saved.config
    c.gear[6]=ix('全开护石Ⅲ');c.gems[6]=[-1,-1,-1]
    c.triggers={6:false,7:true,14:false,23:true};c.boost[4]=13;c.boost[5]=63;c.boost[7]=93;c.latentUptime=10
    c.partsByHit={unused:[[1],[1]]}
    const starter={...pack(),config:beginner()}
    restore(saved,true);restore(starter,true)
    localStorage.setItem('wildsLab31saves',JSON.stringify([{name:'弓的存档',b:prev},{name:'损坏',b:{}},
     {name:'开荒双剑',b:starter},{name:'双剑 · 雷装',b:saved}]))
    restore(prev);config.boost[0]=22;loadGear()
    return {saved,starter,normal:String(groups.findIndex(g=>g[0]==='锁刃龙 / 普通'))}
   })
   const initial=await state()
   const open=()=>p.locator(width>850?'#rbArchive':'#mJournal').click()
   await open()
   await selectReport(record.id)
   assert.equal(await p.locator('[data-key=loadout]').inputValue(),'')
   assert.equal(await p.locator('[data-key=loadout] option').count(),3)
   assert.equal(await p.locator('.jrTrial [data-key=scope]').count(),0)
   await choose('双剑 · 雷装')
   assert.equal(await p.locator('[data-do=apply]').count(),0)
   await pick('variant',data.normal)
   await p.locator('.jrGear summary').click()
   assert.match(await p.locator('.jrGear').innerText(),/全开护石Ⅲ/)
   assert.match(await run(),/怪物愤怒 79.3%/)
   assert.match(await p.locator('.jrHero').innerText(),/未知/)
   assert.deepEqual(await state(),initial)
   await selectReport(other.id)
   await choose('双剑 · 雷装')
   await pick('scope','ten')
   assert.match(await run(),/怪物愤怒 55%/)
   await act('reset');await selectReport(other.id)
   assert.equal(await p.locator('[data-key=scope]').inputValue(),'one')
   await choose('开荒双剑')
   const first=await run()
   assert.doesNotMatch(first,/逆袭 45%/)
   await choose('双剑 · 雷装')
   assert.equal(await p.locator('.jrResult').count(),0)
   const second=await run()
   for(const text of ['双剑 · 雷装','怪物愤怒 20%','逆袭 45%','力量解放 60%','海龙的涡雷 33%'])assert.ok(second.includes(text),second)
   assert.doesNotMatch(second,/巧击|连击/)
   assert.match(second,/单轮伤害/)
   const hits=await p.locator('.jrScores b').allTextContents()
   await p.locator('.jrTime input').fill('4.5')
   await act('trialTime')
   await p.locator('.jrScores').filter({hasText:'整场估算 DPS'}).waitFor()
   assert.deepEqual(await state(),initial)
   await p.locator('.jrTrial').screenshot({path:path.join(t,'saved'+width+'.png')})
   const values=await p.locator('.jrScores b').allTextContents()
   values.forEach((v,i)=>assert.ok(Math.abs(+v-hits[i]/4.5)<0.07))
   await act('loadTrial')
   const actual=await p.evaluate(()=>({b:pack(),score:latentReport().mean.toFixed(1),label:$('gear').innerText,
    visible:document.body.classList.contains('showLab')&&!$('d0').hidden&&!$('rbJournal').open}))
   assert.ok(actual.visible);assert.match(actual.label,/全开护石Ⅲ/)
   assert.equal(actual.score,values[1])
   assert.equal(actual.b.w,3);assert.equal(String(actual.b.target),data.normal)
   assert.equal(actual.b.rate,20)
   const c=actual.b.config
   for(const key of ['gear','art','gems','move','raw','charm'])assert.deepEqual(c[key],data.saved.config[key])
   assert.equal(c.partsByHit?.unused,undefined)
   assert.equal(c.boost[4],45);assert.equal(c.boost[5],63);assert.equal(c.boost[7],33)
   assert.deepEqual(c.triggers,{7:true,23:true});assert.equal(c.latentUptime,60)
   assert.equal((await state()).saves,initial.saves)
   await p.evaluate(()=>huntUI.open());await act('undo')
   assert.deepEqual(await state(),initial)
   await selectReport(other.id)
   const paste=async code=>{
    if(!await p.locator('.jrCode').evaluate(d=>d.open))await p.locator('.jrCode summary').click()
    await p.locator('.jrCode textarea').fill(code);await act('trialImport')
    // The previous selection stays visible while the calculator is loading.
    // Observe completion, including the case where it already finished.
    await p.evaluate(()=>new Promise((resolve,reject)=>{
     const root=document.getElementById('rbJournal')
     const observer=new MutationObserver(done)
     const deadline=setTimeout(()=>{observer.disconnect();reject(Error('配装导入未完成'))},4500)
     function done(){
      if(!root.querySelector('.jrCode [data-do=trialImport]:enabled'))return
      observer.disconnect();clearTimeout(deadline);resolve()
     }
     observer.observe(root,{childList:true,subtree:true,attributes:true});done()
    }))
   }
   await paste(await p.evaluate(()=>encode(pack())))
   assert.match(await p.locator('.jrCode [role=alert]').innerText(),/弓/)
   const raw=require('node:zlib').deflateSync(Buffer.from(JSON.stringify(data.saved))).toString('base64url')
   await paste('https://example.invalid/#RB2.'+raw)
   assert.match(await p.locator('[data-key=loadout] option:checked').innerText(),/临时导入/)
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.key),'loadout')
   assert.match(await run(),/逆袭 45%/)
   assert.deepEqual(await p.locator('.jrScores b').allTextContents(),hits)
   assert.deepEqual(await state(),initial)
   await selectReport('no-match');await choose('双剑 · 雷装')
   assert.match(await run(),/没有能代入/)
   assert.equal(await p.locator('[data-do=loadTrial]').count(),0)
   await selectReport('multi-00');assert.equal(await p.locator('[data-do=apply]').count(),0)
   assert.deepEqual(await state(),initial)
   await p.close()
   console.log(width,'PASS 双剑配装、个体确认、平均与重置、临时导入、工坊、撤销',values)
  }
  assert.deepEqual(errors,[])
 }finally{if(br)await br.close();app.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
