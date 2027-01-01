// Battle report. Move the live nodes so form listeners, targeting and the
// simulation remain shared with the HUD. Keep all controls out of the tab
// order until the corresponding panel is open.
const reportUI=(()=>{
 const body=document.body,root=document.querySelector('.wrap')
 const main=root.querySelector('main'),foot=root.querySelector('footer')
 const nav=document.querySelector('header nav')
 nav.insertAdjacentHTML('afterbegin','<button type="button" id="reportEntry" aria-controls="battle" onclick="reportUI.open(0)">战斗分析</button>')
 $('readout').insertAdjacentHTML('beforeend','<button type="button" id="inspect" aria-controls="battle" onclick="reportUI.open(0)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20V10m6 10V4m6 16v-7M2 20h20"/></svg>战斗分析 <i>↗</i></button>')
 body.insertAdjacentHTML('beforeend',`<button id="reportVeil" tabindex="-1" aria-label="收起战斗分析"></button>
 <aside id="battle" role="dialog" aria-modal="true" aria-labelledby="battleTitle" inert>
 <div class="battleHead"><div><div class="indexText">RIFTBOUND　 /　 ANALYSIS</div><h2 id="battleTitle">战斗分析</h2></div>
 <button type="button" id="closeReport" aria-label="关闭战斗分析">×</button></div>
 <div id="battleMeta"><span id="reportTarget"></span><div id="reportPhase"><button type="button" onclick="phase(0)">怒前</button><button type="button" onclick="phase(1)">怒后</button></div></div>
 <div id="battleEstimate" class="hand estimateHint"></div><div id="reportNav">${['伤害总览','部位肉质','命中明细','怪物信息'].map((n,i)=>'<button type="button" aria-controls="reportTab'+i+'" onclick="reportUI.open('+i+')">'+n+'</button>').join('')}</div>
 <div id="reportScroll">
 <section id="reportTab0"></section><section id="reportTab1"></section><section id="reportTab2"><div id="singleNote"></div></section><section id="reportTab3"></section>
 </div>
 <div class="battleFoot"><button class="flat" onclick="about()">数据来源与计算范围 ↗</button><button class="primary" onclick="showAudit()">逐段核算　↗</button></div>
 </aside>`)
 const drawer=$('battle'),tabs=[...$('reportNav').children],pages=[...$('reportScroll').children]
 const right=main.querySelector('.right'),parts=$('hitz').parentElement
 const split=$('split').parentElement,rank=$('rank').parentElement
 const estimate=document.createElement('div')
 estimate.className='estimateDetail'
 pages[0].append($('result'),estimate,split)
 pages[1].append(parts,main.querySelector('.values'),rank)
 pages[2].append($('route'))
 pages[3].append($('hpPanel'))
 const timingBlock=document.createElement('div')
 timingBlock.className='section timerBlock'
 timingBlock.append(...right.childNodes)
 pages[0].append(timingBlock)
 $('changeTech').onclick=()=>{close();rift.open(3)}
 $('jumpPart').onclick=()=>open(1)
 $('briefMeat').role='button';$('briefMeat').tabIndex=0
 $('briefMeat').setAttribute('aria-label','查看部位肉质及伤害对比')
 $('briefMeat').onclick=()=>open(1)
 $('briefMeat').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open(1)}}
 $('binding').removeAttribute('style')
 $('arena').appendChild($('binding'))
 main.remove()
 pages[3].append(foot)
 let current=-1,prior=null
 function sync(){
  const name=rows[zone[mode]][1]
  $('battleEstimate').textContent=$('kitEstimate').textContent
  estimate.textContent=combo.sec?'理论 DPS 按设定的命中部位、技能覆盖率和每轮耗时估算。实战中，怪物移动、走位闪避、攻击落空和技能触发时机都会影响输出。':'当前为单轮期望伤害，未计入耗时。实战伤害会随命中部位、命中次数和技能触发情况变化。'
  $('reportTarget').textContent=base(target)+'　/　'+types[w]+'　/　'+(readoutUI.piercing()?'贯通 · '+readoutUI.pathText():name)
  drawer.classList.toggle('huntOpen',current===4)
  if(current===4)huntUI.draw()
  tabs[3].textContent=training()?'木桩强度':'怪物信息'
  if(current>=0)statusUI.draw(current)
  if(current===0)latentUI.report()
  $('reportPhase').lastElementChild.textContent=training()?'模拟怒后':'怒后'
  $('angry').textContent=training()?'模拟怒后':'怒后'
  ;[...$('reportPhase').children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===mode)))
  const single=$('singleNote')
  single.hidden=!$('route').hidden
  if(!single.hidden){
   const c=cur[mode]
   single.innerHTML='<h2>'+esc(combo.name)+'</h2><p>'+esc(name)+'　/　当前招式按固定部位合计</p><div class="splitSingle"><div>物理<b>'+fmt(c.phys)+'</b></div><div>属性<b>'+fmt(c.element)+'</b></div><div>追加<b>'+fmt(c.added)+'</b></div></div>'
  }
  tabs[2].textContent=readoutUI.piercing()?'贯通路径':'命中明细'
  readoutUI.syncDetails()
  const trail=$('route').querySelector('.trail')
  if(trail&&trajectory.available()&&!$('showTrace')){
   const b=document.createElement('button')
   b.id='showTrace';b.type='button';b.textContent='查看贯通图 ›'
   b.onclick=trajectory.fromReport
   trail.after(b)
  }
  if(combo.sec)$('result').querySelector('.kpis>div:nth-child(2) small').textContent=(mode?'怒后':'怒前')+' DPS'
 }
 function headInert(){document.querySelector('header').inert=!matchMedia('(max-width:850px)').matches}
 function open(i){
  webActions.ensurePanels()
  if(current<0){
   rift.close();prior=document.activeElement;body.classList.add('showReport')
   drawer.inert=false
   root.inert=true;headInert()
   for(const el of [$('inspect'),$('reportEntry')])el.setAttribute('aria-expanded','true')
  }
  const previous=current
  current=i
  tabs.forEach((el,j)=>{el.setAttribute('aria-pressed',String(j===i));pages[j].hidden=i!==j})
  sync()
  huntUI.watch(i===4)
  $('reportScroll').scrollTop=0
  tabs[i].focus({preventScroll:true})
  window.rbMotion.tab(pages[i],previous,i)
 }
 function close(){
  if(current<0)return
  huntUI.watch(false)
  current=-1;drawer.inert=true;body.classList.remove('showReport')
  for(const el of [root,document.querySelector('header')])el.inert=false
  for(const el of [$('inspect'),$('reportEntry')])el.setAttribute('aria-expanded','false')
  prior?.focus({preventScroll:true})
 }
 $('reportVeil').onclick=$('closeReport').onclick=close
 document.addEventListener('keydown',e=>{
  if(current===-1||document.querySelector('dialog[open]')||e.defaultPrevented)return
  if(e.key==='Escape'){e.preventDefault();close()}
  if(e.key==='Tab'){
   const focus=[...drawer.querySelectorAll('button:not(:disabled),select:not(:disabled),input,a[href],summary')].filter(el=>el.getClientRects().length)
   if(e.shiftKey&&document.activeElement===focus[0]){e.preventDefault();focus.at(-1).focus()}
   else if(!e.shiftKey&&document.activeElement===focus.at(-1)){e.preventDefault();focus[0].focus()}
  }
 })
 return {open,close,sync}
})()
