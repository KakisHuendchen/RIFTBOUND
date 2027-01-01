const phoneSize=matchMedia("(max-width:850px)")
const phoneUI=(()=>{
const icon={
dots:'<circle cx="5" cy="12" r="2.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="2.1" fill="currentColor" stroke="none"/>',
exit:'<circle cx="12" cy="12" r="9" stroke-width="2.1"/><circle cx="12" cy="12" r="3.8" fill="currentColor" stroke="none"/>',
cross:'<circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
kit:'<path d="M7 3 2 6l2 6 3-2-1 10 6 2 6-2-1-10 3 2 2-6-5-3-1 1q-4 5-8 0zM6 16l6 2 6-2M8 5l4 7 4-7"/>',
book:'<path d="M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15M5 8l4 1m-4 3 4 1"/>',
saved:'<path d="M5 3h14v18l-7-4-7 4zM9 8h6"/>',
down:'<path d="m6 9 6 6 6-6" stroke-width="2.8"/>',
next:'<path d="m9 5 7 7-7 7" stroke-width="2"/>',
zoom:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
play:'<path d="m6 4 13 8-13 8Z" fill="currentColor"/>',
arrow:'<path d="M5 19 19 5M6 5h13v13"/>',
tune:'<path d="M3 6h5m4 0h9M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
bow:'<path d="M3 7c1-2 8-5 12 0l2 2c5 4 2 11 0 12L3 7Zm1 13L21 3M17 3h4v4M2 22l4-1 1-3-3-1-2 5Z"/>',
move:'<path d="M4 7h14l-3-3m3 3-3 3M20 17H6l3 3m-3-3 3-3M3 11h6m6 2h6"/>',
chart:'<path d="M4 20v-6m6 6V9m6 11V4m5 16H2" stroke-width="2.5"/>'
}
const ic=(name,s=20)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icon[name]+'</svg>'
icon.hp='<path d="M2 12h5l3-8 4 16 3-8h5" stroke-width="2.2"/>'
icon.slash='<path d="M6 15 18 3l3-1-1 5L9 18m-5-5 7 7M6 17l-4 4 1 1 4-4"/>'
icon.crush='<path d="M2 8 9 1l12 12-7 7zM9 15l-7 7M5 10l7-6"/>'
icon.shot='<path d="m5 15 9-10 7-2-2 7-9 9ZM3 18l4 4M12 8l5 5"/>'
icon.fire='<path d="M13 1Q16 6 12 11Q9 10 9 6Q2 14 6 19Q10 24 17 20Q24 15 16 6Q17 11 15 11Q16 5 13 1Z" fill="currentColor" stroke-width="1"/><path d="M12 14q-6 6 0 7 5-1 0-7" stroke="none" fill="#fff9"/>'
icon.water='<path d="M12 2Q3 13 5 17a8 8 0 0 0 14 0Q21 13 12 2Z" fill="currentColor"/><path d="M8 14q0 3 3 4" stroke="#fffc"/>'
icon.thunder='<path d="M14 2 4 14h7l-2 8 11-13h-7Z" fill="currentColor"/>'
icon.ice='<path d="M12 2v20M3 7l18 10m0-10L3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m10 0-1 4 4 1M4 13l4 1-1 4m10 0-1-4 4-1"/>'
icon.dragon='<path d="m2 4 8 4 2-6 2 6 8-4-4 9-6 9-6-9ZM7 11l5 3 5-3m-5 3v7" stroke-width="2.4"/>'

let mounted=false
const header=document.querySelector('header')
// Keep the shared viewer and its two entry points (button and Escape). Only
// isolate siblings of the stage. The report and native dialogs can still open
// above it and manage their own focus, including after a layout change.
const zoomButton=view.querySelector('.focus'),toggleScene=expandScene
function isolateScene(expanded){
 document.body.classList.toggle('sceneExpanded',expanded)
 for(const node of [...header.children,...document.querySelectorAll('#heroBoard > :not(#arena),#readout')]){
  node.inert=expanded
 }
 zoomButton.title=expanded?'返回测伤':'放大全屏'
 zoomButton.setAttribute('aria-label',zoomButton.title)
}
zoomButton.setAttribute('aria-label','放大全屏')
expandScene=button=>{
 toggleScene(button)
 const expanded=view.classList.contains('fullscreen')
 isolateScene(expanded)
 const mobileExit=!expanded&&phoneSize.matches&&view.classList.contains('artMode')
 const destination=mobileExit?($('traceToggle').hidden?$('mHunt'):$('traceToggle')):zoomButton
 destination?.focus({preventScroll:true})
 if(mobileExit)destination?.scrollIntoView({block:'nearest'})
}
function menu(){
 const actions=[['分享配装',share],['导入配装',showImport],['保存配装',saveBuild],['我的装备',library],['捏脸码库',()=>openStudio('faces')],['模型图鉴',models],['技能库',showSkills],['模拟一轮攻击',strike],['逐段核算',showAudit],['计算说明',about],['模型设置',chooseModel]]
 modal('更多功能','<div id="handMenu">'+actions.map(([n],i)=>'<button type="button" data-fn="'+i+'">'+n+'</button>').join('')+'</div>')
 $('handMenu').onclick=e=>{let b=e.target.closest('button');if(!b)return;dlg.close();actions[+b.dataset.fn][1]()}
}
function showLab(){reportUI.close();rift.open(0)}
function showReport(){rift.close();reportUI.open(0)}
function mount(){
 mounted=true
 if(!document.fonts.check('24px Impact','RIFTBOUND')||/Android/i.test(navigator.userAgent))document.body.classList.add('compactTypeface')
 header.insertAdjacentHTML('beforeend','<div id="handNav" class="hand"><button id="mLoad" aria-controls="labDrawer">'+ic('kit',17)+'配装</button><button id="mReport" aria-controls="battle">'+ic('chart',17)+'分析</button><button type="button" id="mCompare" aria-label="配装对比">对比</button><button aria-label="更多功能" id="mMenu">'+ic('dots',22)+'</button></div>')
 $('mMenu').onclick=menu
 $('mCompare').onclick=()=>openStudio('compare')
 $('mLoad').onclick=()=>document.body.classList.contains('showLab')?rift.close():showLab()
 $('mReport').onclick=()=>document.body.classList.contains('showReport')?reportUI.close():showReport()
 $('heroBoard').insertAdjacentHTML('afterbegin','<div class="hand" id="huntBar"><button id="mHunt"></button><label><span id="mTierName"></span><select id="mTier" aria-label="个体类型"></select></label><button id="mStars"></button></div>')
 $('arena').insertAdjacentHTML('afterbegin','<div id="orbitSun" class="hand"></div><div id="mEnglish" class="hand"></div>')
 $('heroBoard').insertAdjacentHTML('beforeend','<div class="hand" id="handData"><button id="mHp"></button><div id="mChoice"><label>'+ic('cross',20)+'<span id="mSelected"></span>'+ic('down',15)+'<select id="mPart" aria-label="部位与状态"></select></label><div id="mStates"><button>怒前</button><button>怒后</button></div></div><button id="mHZ" aria-label="查看肉质与部位伤害对比"></button></div>')
 $('mStates').before(trajectory.hitzone)
 $('mHunt').onclick=()=>$('selectHunt').click()
 $('mTier').onchange=e=>forward('tier',e.target.value)
 $('mHp').onclick=$('mStars').onclick=()=>reportUI.open(3)
 $('mHZ').onclick=()=>reportUI.open(1)
 $('handData').insertAdjacentHTML('afterend','<button type="button" id="mReadout" aria-controls="battle"></button>')
 $('mReadout').onclick=showReport
 $('mPart').onchange=e=>{
   const i=+e.target.value,j=mode
   if(part(rows[i])!==part(rows[zone[j]]))pickPart(i)
   if(zone[j]!==i)changeState(j,i)
 }
 ;[...$('mStates').children].forEach((b,j)=>b.onclick=()=>phase(j))
 $('d0').insertAdjacentHTML('afterbegin','<div id="mEquip" class="hand"><select id="mType" aria-label="武器类型"></select><button onclick="saveBuild()">保存</button><button onclick="showImport()">导入</button><button onclick="share()">分享</button></div>')
 $('mType').onchange=e=>forward('type',e.target.value)
 $('d3').insertAdjacentHTML('beforeend','<button class="hand primary full" onclick="rift.close();strike()">模拟一轮攻击</button>')
 document.querySelector('.drawerFoot').insertAdjacentHTML('afterbegin','<button id="toAnalysis" class="hand">'+ic('chart',17)+' 战斗分析</button>')
 $('toAnalysis').onclick=showReport
 document.querySelector('.battleFoot').insertAdjacentHTML('beforeend','<button id="toWorkshop" class="hand">'+ic('kit',17)+' 调整配装</button><button class="hand primary" onclick="reportUI.close()">✓　完成</button>')
 $('toWorkshop').onclick=showLab
 $('battleMeta').insertAdjacentHTML('afterend','<div id="handBattle" class="hand"></div>')
 $('liveBoard').insertAdjacentHTML('afterend','<div id="handWorkshop" class="hand"></div>')
 $('reportTab0').insertAdjacentHTML('afterbegin','<div class="hand" id="mSummary"></div>')
 $('split').parentElement.insertAdjacentHTML('afterend','<button id="mPath" class="hand" onclick="reportUI.open(2)"></button>')
 $('reportTab0').insertAdjacentHTML('beforeend','<div id="mDetails" class="hand"><button onclick="showAudit()">'+ic('move',17)+'逐段核算</button><button onclick="about()">'+ic('book',17)+'计算说明</button></div>')
 new MutationObserver(state).observe(document.body,{attributes:true,attributeFilter:['class']})
 if(view.classList.contains('fullscreen'))isolateScene(true)
 state()
}
function state(){
 if(!mounted)return
 let lab=document.body.classList.contains('showLab'),report=document.body.classList.contains('showReport')
 $('mLoad').setAttribute('aria-expanded',String(lab));$('mReport').setAttribute('aria-expanded',String(report))
 header.inert=report&&!phoneSize.matches
}
function forward(id,v){$(id).value=v;$(id).dispatchEvent(new Event('change',{bubbles:true}))}
function mirror(id,src){
 let s=$(src),d=$(id)
 if(s.innerHTML!==d.innerHTML)d.innerHTML=s.innerHTML
 d.value=s.value;d.disabled=s.disabled
}
function values(r){
 let items=[...'斩打弹火水雷冰龙'].map((label,i)=>'<span><i style="color:'+['inherit','inherit','inherit','#ff6d41','#57bbff','#ffce42','#5ad8f2','#cf8cfa'][i]+'">'+ic(['slash','crush','shot','fire','water','thunder','ice','dragon'][i],15)+'</i>'+label+'<b>'+r[6+8*mode+i]+'</b></span>')
 return '<div><small>物理肉质</small><div>'+items.slice(0,3).join('')+'</div></div><div><small>属性吸收</small><div>'+items.slice(3).join('')+'</div></div>'
}
function metrics(){
 const v=cur[mode],phase=mode?'怒后':'怒前'
 const items=combo.sec?[[phase+' DPS',fmt(v.dps)],['单轮伤害',fmt(v.all)]]:[[phase+'伤害',fmt(v.all)],['循环耗时','未计时']]
 items.push(['会心率',readoutUI.affinity()])
 return '<span class="mMetrics">'+items.map(([l,d])=>'<span><small>'+l+'</small><strong'+(String(d).length>6?' data-long':'')+'>'+d+'</strong></span>').join('')+'</span>'
}
function sync(aimOnly=false){
 if(!phoneSize.matches){readoutUI.place();return}
 if(!mounted)mount()
 readoutUI.place()
 const r=rows[zone[mode]],m=training(),c=cur[mode]
 if(!aimOnly){
  $('mEnglish').textContent=$('monsterTitle').textContent
  $('mEnglish').style.setProperty('--letters',Math.min(1,8.5/$('mEnglish').textContent.length))
  $('mHunt').innerHTML='<b>'+esc(base(target))+'</b>'+ic('down',17)
  mirror('mTier','tier')
  $('mTierName').textContent=$('mTier').selectedOptions[0]?.textContent||''
  $('mTier').parentElement.hidden=!$('mTier').options.length
  const [star,pick,num]=hpPanel.save(),low=$('hpMin')?.textContent,high=$('hpMax')?.textContent
  $('mStars').innerHTML=(m?'★ '+dummyStar:'★ '+star+'　│　'+(num===1?'单人':num+'人'))+ic('down',14)
  $('mHp').innerHTML=ic('hp',21)+'<span>'+(m?'训练场':'血量')+'</span><strong>'+(m?'木桩强度':low?(low===high?low:low+' – '+high):'调查参考')+'</strong><small>'+esc(m?'★ '+dummyStar:($('hpQuest')?.selectedOptions[0]?.textContent||''))+'</small>'+ic('next',13)
 }
 $('mSelected').textContent=r[1]
 const list=opt(ind(rows,x=>x[3+mode]).map(([x,i])=>[i,x[1]]),zone[mode])
 if($('mPart').innerHTML!==list)$('mPart').innerHTML=list
 $('mPart').value=zone[mode]
 ;[...$('mStates').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)))
 $('mStates').lastElementChild.textContent=m?'模拟怒后':'怒后'
 $('mHZ').innerHTML=values(r)
 const scores=metrics()
 $('mReadout').innerHTML=scores+'<span class="mFoot"><span class="mAverage">'+(combo.sec?readoutUI.average():'填写耗时后计算 DPS')+'</span><b>分析 '+ic('arrow',14)+'</b></span>'
 if(aimOnly)return
 mirror('mType','type')
 const compare=[...$('split').querySelectorAll('.row')].slice(0,2)
 const max=Math.max(...cur.map(a=>a.all),1)
 compare.forEach((e,i)=>e.style.setProperty('--ratio',(100*cur[i].all/max)+'%'))
 $('mPath').hidden=$('route').hidden
 $('mPath').textContent=(readoutUI.piercing()?'贯通路径　':'命中明细　')+(compare[mode]?.querySelector('small')?.textContent?.slice(2).trim()||'')+'　›'
 const caption=readoutUI.piercing()?'贯通 · '+readoutUI.pathText():r[1]
 const board='<div class="mCaption"><span>'+esc(base(target))+'　/　'+esc(caption)+'</span><span>'+esc(types[w])+'</span></div>'+scores
 $('handBattle').innerHTML=board
 $('handWorkshop').innerHTML=board
 $('mSummary').innerHTML='<div class="row"><h2>单轮伤害构成</h2><button onclick="timing()">'+(combo.sec?combo.sec+' 秒 / 轮':'填写耗时')+' ›</button></div><div class="mMix">'+[['物理',c.phys],['追加',c.added],['属性',c.element]].map(([l,v])=>'<b style="width:'+100*v/(c.all||1)+'%"></b>').join('')+'</div><div class="row mBreak"><span>物理 <b>'+fmt(c.phys)+'</b></span>'+(c.added?'<span>追加 <b>'+fmt(c.added)+'</b></span>':'')+'<span>属性 <b>'+fmt(c.element)+'</b></span></div>'
}
phoneSize.addEventListener('change',()=>{state();sync();requestAnimationFrame(()=>{plates.align();rift.fitTitle()})})
return {sync}
})()
// Rotate both the artwork and its normalized hit points about the same center.
function phoneAlign({name,w,h,iw,ih,img,preview,visible}){
 const king=name==='锁刃龙'
 const angle=king?36:0,t=angle*Math.PI/180,s=Math.sin(t),c=Math.cos(t)
 let width=king?Math.min(w*470/414,(h-10)*470/473):Math.min(w-14,(h-26)*iw/ih)
 const ht=width*ih/iw,cx=w/2+(king?.0766*width:0),cy=h/2
 img.style.cssText='width:'+width+'px;height:'+ht+'px;left:'+(cx-width/2)+'px;top:'+(cy-ht/2)+'px;transform:rotate('+angle+'deg)'
 preview.style.cssText=img.style.cssText
 const pts=visible.map(p=>{
   const x=(p.x/300-.5)*width,y=(p.y/250-.5)*ht
   return {p,x:Math.max(13,Math.min(w-13,cx+x*c-y*s)),y:Math.max(14,Math.min(h-14,cy+x*s+y*c))}
 })
 for(const {p,x,y} of pts){
   const nearest=Math.min(...pts.filter(q=>q.p!==p).map(q=>Math.hypot(q.x-x,q.y-y)))
   p.dot.style.setProperty('--touch',Math.max(15,Math.min(42,nearest*1.35))+'px')
   p.dot.style.left=x+'px';p.dot.style.top=y+'px'
   if(!p.dot.classList.contains('current'))continue
   const bw=Math.min(w-12,p.label.length*13+26)
   let best=null
   for(const dx of [1,-1])for(const dy of [-1,1])for(const len of [64,40,92]){
    let end=x+dx*len,left=end-(dx<0?bw:0),ty=y+dy*38
    if(left<4||left+bw>w-4||ty<19||ty>h-19)continue
    let penalty=pts.filter(q=>q.p!==p&&q.x>left-19&&q.x<left+bw+19&&Math.abs(ty-q.y)<34).length*100+Math.abs(len-64)
    if(!best||penalty<best.penalty)best={penalty,left,ty,end,dx}
   }
   const {left,ty,end,dx}=best||{left:8,ty:20,end:8+bw,dx:-1}
   p.btn.style.cssText='width:'+bw+'px;left:'+left+'px;top:'+ty+'px'
   p.line.setAttribute('d','M '+x+' '+y+' L '+(x+dx*34)+' '+ty+' H '+end)
 }
}
