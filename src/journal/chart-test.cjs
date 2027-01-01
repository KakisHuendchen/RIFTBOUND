// Synthetic records only. Set CHROME and NODE_PATH to include the isolated
// browser test when running node --test src/journal/chart-test.cjs.
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const core=require('./archive.js')

test('区间并集及单指标序列保留实测零值，跳过缺项，不改动原始区间',()=>{
 const r={...core.example(1),duration:100,states:{burst:[[20,50],[0,10],[10,30],[12,16],[80,85]],evade:[]}}
 const zero={...r,id:'zero-01',states:{burst:[]},dps:0}
 const missing={...r,id:'missing-01',states:{},dps:null}
 const data=[r,missing,zero],before=structuredClone(data)
 assert.deepEqual(core.rows(r),[
  {key:'burst',active:55,spans:[[0,50],[80,85]],coverage:55},
  {key:'evade',active:0,spans:[],coverage:0}
 ])
 const sums=new Map()
 for(const x of data)core.sumCoverage(sums,x)
 assert.deepEqual(core.finishCoverage(sums),core.average(data))
 assert.deepEqual(core.average(data),[{key:'burst',coverage:27.5,n:2},{key:'evade',coverage:0,n:1}])
 assert.deepEqual(core.trendSeries(data,'burst'),{values:[{r:zero,v:0},{r,v:55}],min:0,max:55,avg:27.5})
 assert.equal(core.trendSeries(data,'dps').values.length,2)
 assert.deepEqual(core.trendSeries(data,'draw'),{values:[],min:null,max:null,avg:null})
 assert.deepEqual(data,before)
})

test('全量统计保持 5000 场顺序，随可用宽度取首尾及每段极值',()=>{
 const data=Array.from({length:5000},(_,i)=>({id:i,dps:i%103,duration:600000-i*100})).reverse()
 const {values,min,max,avg}=core.trendSeries(data,'dps')
 assert.equal(values.length,5000)
 assert.equal(values[0].r.id,0);assert.equal(values.at(-1).r.id,4999)
 assert.equal(min,0);assert.equal(max,102)
 assert.equal(avg,data.slice(0,10).reduce((sum,r)=>sum+r.dps,0)/10)
 assert.equal(core.trendSeries(data,'duration').min,data[0].duration)
 for(const width of [0,280,565,912]){
  const indices=core.trendIndices(values,width),bins=Math.max(1,Math.floor(width/14))
  assert.equal(indices[0],0);assert.equal(indices.at(-1),4999)
  assert.ok(indices.length<=2*bins+2)
  assert.ok(indices.every((x,i)=>!i||indices[i-1]<x))
  for(let b=0;b<bins;b++){
   const left=Math.floor(5000*b/bins),right=Math.floor(5000*(b+1)/bins)
   const segment=values.slice(left,right).map(x=>x.v)
   const kept=indices.filter(i=>i>=left&&i<right).map(i=>values[i].v)
   assert.equal(Math.min(...kept),Math.min(...segment))
   assert.equal(Math.max(...kept),Math.max(...segment))
  }
 }
 assert.deepEqual(core.trendIndices([],800),[])
 assert.deepEqual(core.trendIndices([{v:0}],800),[0])
 const flat=Array.from({length:5000},()=>({v:0}))
 const flatIds=core.trendIndices(flat,360)
 assert.equal(flatIds.at(-1),4999);assert.equal(new Set(flatIds).size,flatIds.length)
})

function fixture(){
 const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
 return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <style>${source('journal.css')}</style><body><header><nav><button data-open="0"></button></nav></header>
  <script>${source('archive.js')}
  const $=id=>document.getElementById(id),phoneSize=matchMedia('(max-width:850px)')
  const reportUI={close(){}},rift=reportUI,portraits={logo:()=>''},plates={studioAsset:()=>null}
  let rows=Array.from({length:5000},(_,i)=>{
   const report=archiveCore.example(i,undefined,'弓',1700000000000+i*60000)
   return {...report,id:'sample-'+i,dps:i===512?500:i===513?1:10+i%79}
  }).reverse(),notify,cancelled=0
  const archiveLink={host:'fixture',init(fn){notify=fn},state:{online:true,info:{}},get list(){return rows.slice()}},journalBackup={}
  function createJournalTrial(){
   return {render:r=>({shortcut:'',panel:'<b id="current">'+r.id+'</b>'}),undoButton:()=>'',cancel(){cancelled++},reset(){},change(){return false}}
  }
  ${source('ui.js')}
  </script></body></html>`
}

test('离线档案 · 5000 场按屏幕取点、缩放、键盘和逐场查看',{skip:!process.env.CHROME},async()=>{
 const {chromium}=require('playwright')
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true,args:['--disable-gpu','--disable-background-networking']})
 try{
  const page=await browser.newPage({viewport:{width:1440,height:970},offline:true,serviceWorkers:'block'})
  const problems=[]
  page.on('request',r=>problems.push(r.url()))
  page.on('pageerror',e=>problems.push(e.message))
  await page.setContent(fixture())
  await page.evaluate(()=>huntUI.open())
  const tab=id=>page.evaluate(id=>document.querySelector('.jrNav [data-arg="'+id+'"]').click(),id)
  const check=()=>page.evaluate(()=>{
   const svg=document.querySelector('.jrChart svg')
   const ids=[...svg.querySelectorAll('circle')].map(c=>c.dataset.arg)
   return {
    width:svg.clientWidth,count:ids.length,unique:new Set(ids).size,
    retained:['sample-0','sample-512','sample-513','sample-4999'].every(id=>ids.includes(id)),
    selected:svg.querySelector('.jrPick').dataset.arg,
    vertices:svg.querySelector('polyline').points.length,
    noOverflow:$('rbJournal').scrollWidth===$('rbJournal').clientWidth,
    selectedRow:document.querySelector('.jrOpenPoint').dataset.arg
   }
  })
  const elapsed=await page.evaluate(()=>{
   const target=document.querySelector('.jrNav [data-arg=trend]')
   const start=performance.now()
   target.click()
   document.querySelector('.jrChart svg').getBoundingClientRect()
   return performance.now()-start
  })
  const full=await check()
  assert.ok(full.retained&&full.noOverflow&&full.count<150&&full.count===full.vertices)
  assert.equal(full.count,full.unique)
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-current')),'page')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.arg),'trend')
  assert.ok(await page.evaluate(()=>cancelled>0))
  assert.equal(await page.evaluate(()=>document.querySelector('.jrSummary div:nth-child(2) b').textContent),'500.0')
  assert.equal(await page.evaluate(()=>document.querySelector('.jrSeek input').max),'5000')
  const id=await page.evaluate(async()=>{
   const slider=document.querySelector('.jrSeek input')
   const i=rows.findIndex((r,j)=>j>2000&&!document.querySelector('circle[data-arg="'+r.id+'"]'))
   slider.focus();slider.value=rows.length-i
   slider.dispatchEvent(new Event('input',{bubbles:true}))
   await new Promise(requestAnimationFrame)
   return rows[i].id
  })
  const selected=await check()
  assert.equal(selected.selected,id);assert.equal(selected.selectedRow,id)
  assert.equal(selected.count,full.count+1);assert.equal(selected.count,selected.vertices)
  await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft')
  const current='sample-'+(Number(id.slice(7))-2)
  assert.equal((await check()).selected,current)
  assert.equal(await page.evaluate(()=>document.activeElement.type),'range')
  assert.ok(await page.evaluate(()=>{
   const svg=document.querySelector('.jrChart svg'),first=document.querySelector('.jrPoint')
   document.querySelector('[data-do=more]').click()
   return svg.isConnected&&first.isConnected&&document.querySelectorAll('.jrPoint').length===56
  }))
  await page.evaluate(()=>document.querySelector('.jrZoom').click())
  const zoom=await check()
  assert.ok(zoom.count<full.count&&zoom.selected===current&&zoom.count===zoom.unique)
  await page.evaluate(()=>document.querySelector('.jrOpenPoint').click())
  assert.equal(await page.evaluate(()=>$('current').textContent),current)
  assert.equal(await page.evaluate(()=>document.querySelector('.jrEntry.chosen').dataset.arg),current)
  assert.equal(await page.evaluate(()=>document.querySelectorAll('.jrEntry').length),16)
  await tab('trend')
  assert.equal((await check()).selected,current)
  await page.setViewportSize({width:320,height:830})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  const narrow=await check()
  assert.ok(narrow.retained&&narrow.noOverflow&&narrow.selected===current&&narrow.count<full.count)
  console.log({firstRenderMs:elapsed,desktopWidth:full.width,desktopPoints:full.count,mobileWidth:narrow.width,mobilePoints:narrow.count})
  await page.evaluate(()=>document.querySelector('circle[data-arg="sample-0"]').dispatchEvent(new MouseEvent('click',{bubbles:true})))
  assert.equal(await page.evaluate(()=>$('current').textContent),'sample-0')
  await tab('trend')
  await page.evaluate(()=>{
   const sel=document.querySelector('select[data-key=metric]')
   sel.focus();sel.value='burst';sel.dispatchEvent(new Event('change',{bubbles:true}))
  })
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.key),'metric')
  assert.equal((await check()).selected,'sample-0')
  await page.evaluate(()=>{rows=[{...rows[0],dps:0,states:{}}];notify()})
  assert.equal((await check()).count,1)
  assert.equal(await page.evaluate(()=>document.querySelector('.jrSeek').hidden),true)
  await page.evaluate(()=>{rows=[{...rows[0],dps:null}];notify()})
  assert.match(await page.evaluate(()=>document.querySelector('.jrTrend').innerText),/没有符合条件的实测值/)
  await tab('counts')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.arg),'counts')
  assert.deepEqual(problems,[])
 }finally{await browser.close()}
})
