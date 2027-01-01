const rift=(()=>{
 const root=document.querySelector('.wrap'),main=document.querySelector('main'),head=document.querySelector('header')
 const names=Object.fromEntries([...modelList.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)/g)].map(m=>m.slice(1)))
 names['训练木桩']='TRAINING'
 const put=(parent,child)=>$(parent).appendChild(child)
 const fieldOf=id=>$(id).closest('.field')
 const button=(page,title)=>'<button type="button" data-open="'+page+'" aria-controls="labDrawer" onclick="rift.open('+page+')">'+title+'</button>'
 head.querySelector('.brand div').textContent='RIFTBOUND'
 head.querySelector('nav').insertAdjacentHTML('afterbegin',button(0,'配装工坊'))
 root.insertAdjacentHTML('afterbegin',`<section id="heroBoard">
  <div id="preamble"><div id="serial"></div><h1 id="monsterTitle"></h1>
   <div id="identity"></div><div id="essentials"></div>
   <div class="heroLine"><span>命中部位</span><button id="jumpPart" onclick="reportUI.open(1)"></button><div id="phaseSlot"></div></div>
   <button type="button" id="strikeBtn" onclick="strike()">模拟一轮攻击 <span>▶</span></button>
   <div id="dock">${button(0,'配装')}${button(1,'技能')}${button(2,'增益')}${button(3,'招式')}</div>
  </div><div id="arena"></div>
 </section>
 <section id="readout"><div id="nowDps"></div><div id="briefMeat"></div><div id="secondary"></div></section>
`)
 put('arena',view)
 put('identity',fieldOf('selectHunt'));put('identity',fieldOf('tier'))
 $('identity').insertAdjacentHTML('beforeend','<select aria-label="木桩强度" id="dummyStar" hidden onchange="dummyChoice(this.value)">'+Array.from({length:9},(_,i)=>'<option value="'+(i+1)+'">★ '+(i+1)+(i>6?'*':'')+'</option>').join('')+'</select>')
 put('essentials',fieldOf('type'));put('essentials',fieldOf('combo'));put('phaseSlot',fieldOf('calm'))
 $('essentials').insertAdjacentHTML('beforeend','<div id="quickCharge" hidden><span>蓄力等级</span>'+['Ⅰ','Ⅱ','Ⅲ'].map((v,i)=>'<button type="button" onclick="kit.change(\'charge\','+(i+1)+')">'+v+'</button>').join('')+'</div>')
 document.querySelector('.top').hidden=true
 document.body.insertAdjacentHTML('beforeend',`<button id="drawerMask" onclick="rift.close()" aria-label="收起侧栏" tabindex="-1"></button>
 <aside id="labDrawer" aria-label="配装工坊" inert><div class="drawerHead"><div><small>RIFTBOUND　/　LOADOUT</small><h2>配装工坊</h2></div><button id="closeLab" onclick="rift.close()" aria-label="关闭侧栏">×</button></div>
 <div id="liveBoard"></div><div id="kitEstimate" class="estimateHint"></div><div id="drawerTabs">${['装备','技能','增益','招式'].map((t,i)=>'<button onclick="rift.open('+i+')">'+t+'</button>').join('')}</div>
 <div id="drawerBody"><section id="d0"></section><section id="d1"><button type="button" id="trialBtn" onclick="cleanTrial()">试刀 · 关闭条件增益和追击</button><small>保留常驻效果、毅力、武器状态和道具。怒态和弱特自动判断。</small><div id="setPanel"></div><div id="automatic"></div><button class="flat" onclick="bonus()">设置覆盖率和手填加成 ›</button></section><section id="d2"></section>
 <section id="d3"><input id="moveQuery" type="search" aria-label="搜索招式" placeholder="搜索招式" autocomplete="off" oninput="singles.search(this.value)"><div id="moveMatches"></div><label class="field"><span>输出招式</span><select id="moveCopy" onchange="kit.selectMove(+this.value)"></select></label><div id="moveControls"></div><button class="primary full" onclick="timing()">调整耗时与参数</button></section></div>
 <div class="drawerFoot"><button onclick="saveBuild()">保存配装</button><button class="primary" onclick="rift.close()">完成　✓</button></div></aside>`)
 put('d0',$('equip'));put('automatic',$('triggers'));put('d2',$('supplies'));put('moveControls',$('shoot'))
 $('moveHeading').textContent='循环耗时'
 const right=main.querySelector('.right')
 const shot=right.querySelector('button[onclick="strike()"]')
 shot.outerHTML='<button class="primary full" onclick="rift.open(3)" id="changeTech"></button>'
 const center=main.querySelector('.center')
 center.insertBefore($('result'),$('route'))
 const titleEl=$('monsterTitle'),titleRange=document.createRange()
 function fitTitle(){
  titleRange.selectNodeContents(titleEl)
  const w=titleRange.getBoundingClientRect().width
  if(w>0){
   const available=titleEl.clientWidth*(view.classList.contains('artMode')||innerWidth<=850?.955:1.28)
   titleEl.style.scale=Math.min(1,parseFloat(titleEl.style.scale||1)*available/w)+' 1'
  }
 }
 new ResizeObserver(fitTitle).observe(titleEl)
 // A condensed face isn't available on every computer. Measure the actual
 // glyphs against their own grid cells and keep all eight hitzones uniform.
 const compactLayout=matchMedia('(max-width:850px)')
 let fitFrame=0
 function fitReadout(){
  fitFrame=0
  if(compactLayout.matches)return
  const score=$('nowDps').querySelector('strong'),zones=[...$('briefMeat').querySelectorAll('b')]
  if(!score||!zones.length)return
  const groups=[[score],zones]
  for(const el of [score,...zones])el.style.fontSize=''
  const sizes=groups.map(group=>{
   const ratio=Math.min(...group.map(el=>(el.parentElement.clientWidth-2)/el.getBoundingClientRect().width))
   return ratio>0&&ratio<1?Math.floor(parseFloat(getComputedStyle(group[0]).fontSize)*ratio)+'px':''
  })
  groups.forEach((group,i)=>{if(sizes[i])for(const el of group)el.style.fontSize=sizes[i]})
 }
 function queueReadoutFit(){
  if(!compactLayout.matches&&!fitFrame)fitFrame=requestAnimationFrame(fitReadout)
 }
 window.addEventListener('resize',queueReadoutFit)
 document.fonts?.addEventListener('loadingdone',queueReadoutFit)
 const page=$('labDrawer'),pages=[...$('drawerBody').children],tabs=[...$('drawerTabs').children]
 let chosen=-1,source=null,prior=null,priorSec=null,lastTarget=-1,lastPhase=null
 function open(i){
  webActions.ensurePanels()
  if(chosen<0){
   source=document.activeElement
   prior=cur[mode].all/(combo.sec||1);priorSec=!!combo.sec
   page.inert=false
   document.body.classList.add('showLab')
  }
  const previous=chosen
  chosen=i
  const hd=page.querySelector('.drawerHead')
  hd.dataset.page='0'+(i+1)
  hd.querySelector('small').textContent='RIFTBOUND   /   '+['LOADOUT','SKILLS','BUFFS','MOVES'][i]
  hd.querySelector('h2').textContent=['配装工坊','技能与套装','狩猎增益','招式与状态'][i]
  pages.forEach((p,n)=>{p.hidden=i!==n;tabs[n].setAttribute('aria-pressed',String(i===n))})
  $('drawerBody').scrollTop=0
  sync();tabs[i].focus({preventScroll:true})
  window.rbMotion.tab(pages[i],previous,i)
 }
 function close(){
  if(chosen<0)return
  document.body.classList.remove('showLab');chosen=-1;page.inert=true
  source?.focus({preventScroll:true})
 }
 document.addEventListener('keydown',e=>{
  if(chosen<0||document.querySelector('dialog[open]')||e.defaultPrevented)return
  if(e.key==='Escape'){e.preventDefault();close()}
  if(e.key==='Tab'){
   const a=[...page.querySelectorAll('button:not(:disabled),input,select,a[href],summary')].filter(x=>x.getClientRects().length)
   if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus()}
   else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus()}
  }
 })
 function showHitzone(r=rows[zone[mode]],step=0){
  const title=(step?'第 '+step+' 跳 · ':'')+r[1]
  $('briefMeat').innerHTML='<span>HITZONE　/　'+esc(title)+'</span><div>'+[...'斩打弹火水雷冰龙'].map((n,i)=>'<div class="'+(i===combo.dtype||i>2&&n===stats.gun[7]?'active':'')+'">'+n+'<b>'+r[6+8*mode+i]+'</b></div>').join('')+'</div>'
  queueReadoutFit()
 }
 function sync(aimOnly=false){
  if(chosen===1)latentUI.skill()
  const c=cur[mode],r=rows[zone[mode]],m=training()?(mode?'木桩模拟怒后':'木桩怒前'):mode?'怒后':'怒前'
  if(!aimOnly){
   let title=(names[base(target)]||base(target)).toUpperCase()
   $('serial').textContent=String(target+1).padStart(2,'0')+'　 /　 '+(training()?'TRAINING AREA':({'历战王':'ARCH-TEMPERED','历战':'TEMPERED','普通':'FIELD GUIDE'}[groups[target][0].split(' / ')[1]]||'FIELD GUIDE'))
   $('monsterTitle').textContent=title
   $('monsterTitle').style.setProperty('--fit',Math.min(1,7.6/title.length))
   if(lastTarget!==target){
    if(lastTarget!==-1)window.rbMotion.targetChange()
    lastTarget=target
   }
  }
  $('jumpPart').textContent=r[1]
  const v=c.all/(combo.sec||1),d=v-prior,cap=combo.sec?'理论 DPS':singles.get()?'单招期望':c.lines.length===1&&c.lines[0].count===1?'单击期望':'单轮期望'
  $('nowDps').innerHTML='<span>'+cap+' · '+m+'</span><strong>'+fmt(v)+'</strong><small class="estimateTag">'+(combo.sec?readoutUI.average():'未计时 · 仅显示伤害')+'</small>'
  $('kitEstimate').textContent=combo.sec?'理论 DPS 仅供参考，实战输出会有差异。':'单轮伤害为估算值，实际伤害会有差异。'
  if(!trajectory.showingStep())showHitzone(r)
  const a=c.lines.filter(x=>!x.special).map(x=>Math.round(100*x.cf))
  const af=!a.length?'—':(Math.min(...a)===Math.max(...a)?a[0]+'%':Math.min(...a)+'–'+Math.max(...a)+'%')
  readoutUI.sync(af)
  $('secondary').innerHTML='<div class="row">'+(combo.sec?'单轮伤害':'循环耗时')+'<button onclick="timing()">'+(combo.sec?fmt(c.all):'填写秒数 ↗')+'</button></div><div class="row">会心率<button onclick="showAudit()">'+af+' ↗</button></div>'
  queueReadoutFit()
  if(!aimOnly)$('liveBoard').innerHTML='<div><small>'+m+' · '+cap+'</small><strong>'+fmt(v)+'</strong></div><div><small>与打开时相比</small><b>'+(priorSec!==!!combo.sec?'—':(d>=0?'+':'')+fmt(d))+'</b></div><div><small>有效攻击</small><b>'+fmt(stats.raw+4*mode*stats.agi)+'</b></div>'
  if(combo.sec)$('kitEstimate').textContent=readoutUI.average()+' · 仅供参考'
  if(lastPhase!==null&&lastPhase!==mode)window.rbMotion.readout()
  lastPhase=mode
  $('angry').setAttribute('aria-pressed',String(!!mode))
  $('calm').setAttribute('aria-pressed',String(!mode))
  if(aimOnly)return
  $('quickCharge').hidden=!singles.chargeable()
  ;[...$('quickCharge').children].slice(1).forEach((e,j)=>e.setAttribute('aria-pressed',String(j+1===singles.charge())))
  $('moveQuery').placeholder='搜索'+types[w]+'招式'
  $('moveQuery').value='';$('moveMatches').replaceChildren()
  $('moveCopy').innerHTML=$('combo').innerHTML;$('moveCopy').value=$('combo').value;$('moveCopy').disabled=$('combo').disabled
  $('changeTech').textContent=combo.name+'　·　招式设置 ›'
  $('dock').children[2].classList.toggle('lit',!!stats.ext.flat||!!stats.ext.duty||stats.ext.cat>1||stats.ext.horn>1||fireMode===1)
  if(!localModel&&!training())$('status').textContent=base(target)+'　/　全身渲染图'
 }
 return {open,close,sync,fitTitle,showHitzone}
})()
