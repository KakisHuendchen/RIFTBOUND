// The drawing is an ordered map of the current calculation, not a 3D raycast.
// Reuse the same transformed points as the body-part picker, including on mobile.
const trajectory=(()=>{
 const guide=$('fieldGuide'),hero=$('heroBoard')
 const NS='http://www.w3.org/2000/svg'
 const ink='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="16" r="3"/><circle cx="19" cy="7" r="3"/><path d="M8 16h8a3 3 0 1 0 0-6H9a3 3 0 0 1 0-6h4"/></svg>'
 const overlay=document.createElementNS(NS,'svg')
 overlay.id='traceMap'
 overlay.setAttribute('aria-hidden','true')
 guide.append(overlay)
 view.insertAdjacentHTML('beforeend',`
  <button type="button" id="traceToggle" aria-controls="tracePanel" aria-expanded="false" hidden>${ink}<span>贯通图</span></button>
  <section id="tracePanel" aria-label="贯通命中顺序示意" hidden>
   <div class="traceHead"><b>命中示意</b><span id="traceSummary"></span></div>
   <div class="traceRail">
    <div class="traceNote" title="同名部位共用一个标记。每跳显示物理和属性伤害之和，追加伤害另计。"><span id="traceInfo"></span><span id="traceMeta"></span></div>
    <div class="traceControls">
     <button type="button" id="tracePlay" aria-label="播放贯通顺序"></button>
     <div id="traceSteps" role="group" aria-label="逐跳伤害"></div>
     <button type="button" id="traceEdit" aria-label="编辑贯通路径" aria-controls="battle">编辑</button>
    </div>
   </div>
  </section>`)
 const toggle=$('traceToggle'),panel=$('tracePanel'),steps=$('traceSteps'),play=$('tracePlay')
 const hitzone=document.createElement('div')
 hitzone.id='traceHZ';hitzone.hidden=true
 const reduced=()=>window.rbMotion.reduced
 const allowed=()=>!window.rbMotion.blocked&&!reduced()
 const hopMs=800,holdMs=225,flyMs=550
 let dots=new Map(),index=0,enabled=false,playing=false,seq=null,clock=null
 let started=0,flight=null,route=''
 const two=x=>String(x).padStart(2,'0')
 const current=()=>cur[mode]
 const isOpen=()=>!panel.hidden
 function svg(type,attrs,parent=overlay){
  const el=document.createElementNS(NS,type)
  for(const key in attrs)el.setAttribute(key,attrs[key])
  parent.append(el)
  return el
 }
 function locate(row){
  const dot=dots.get(part(row))
  return dot&&{x:parseFloat(dot.style.left),y:parseFloat(dot.style.top)}
 }
 // The report tables can be deferred while aiming. The fullscreen card is
 // visible immediately, including when the last aim predates fullscreen.
 function syncFocus(){
  if(!view.matches('.artMode.fullscreen'))return
  const row=rows[zone[mode]],title=document.createElement('strong')
  const piercing=readoutUI.piercing()
  title.textContent=(piercing?'贯通':row[1])+'　'+(mode?'怒后':'怒前')+'　'+fmt(current().all)+' / 轮'
  const values=piercing?readoutUI.pathText():[...'斩打弹火水雷冰龙'].map((k,i)=>k+' '+row[6+mode*8+i]).join('　')
  $('focusInfo').replaceChildren(title,document.createElement('br'),values)
 }
 view.querySelector('.focus').addEventListener('click',syncFocus)
 // The path is a quadratic with a perpendicular bend. Compute the position
 // and tangent directly, without measuring a newly inserted SVG on every hop.
 function fly(g,p,dx,dy,d,bend){
  const elapsed=performance.now()-started
  if(elapsed>=holdMs+flyMs||typeof g.animate!=='function')return
  const pulse=svg('g',{class:'tracePulse',opacity:0},g)
  svg('ellipse',{cx:-7,rx:10,ry:2.5,fill:'#ffbc73',opacity:.9},pulse)
  svg('circle',{r:4.5,fill:'#fff9e6',stroke:'#ae301b','stroke-width':2},pulse)
  const angle=Math.atan2(dy,dx)
  const frames=Array.from({length:25},(_,i)=>{
   const t=i/24,offset=2*t*(1-t)*bend/d
   const x=p.x+t*dx-offset*dy,y=p.y+t*dy+offset*dx
   const turn=angle+Math.atan2(2*(1-2*t)*bend,d)
   return {transform:'translate('+x+'px,'+y+'px) rotate('+turn+'rad)',opacity:i===0||i===24?0:1}
  })
  // Re-aligning a resized or fullscreen plate must not restart the flight.
  flight=pulse.animate(frames,{delay:holdMs-elapsed,duration:flyMs,easing:'cubic-bezier(.36,0,.24,1)'})
 }
 function render(arrival=false){
  if(!isOpen()||seq!==current())return
  flight?.cancel();flight=null
  overlay.replaceChildren()
  const runs=new Map(),hits=seq.path
  for(const [i,row] of hits.entries()){
   const key=part(row),at=locate(row)
   if(!at||!Number.isFinite(at.x+at.y))return
   if(!runs.has(key))runs.set(key,{...at,ids:[]})
   runs.get(key).ids.push(i)
  }
  // Draw one connector per ordered pair. Two opposite arcs keep return hits
  // distinguishable even if the illustration has only one point for both sides.
  const edges=new Map()
  for(let i=1;i<hits.length;i++){
   const a=part(hits[i-1]),b=part(hits[i])
   if(a===b)continue
   const k=a+'|'+b
   if(!edges.has(k))edges.set(k,{a,b,ids:[]})
   edges.get(k).ids.push(i)
  }
  const mobile=guide.clientWidth<530
  // Always mark the leg that reached this hop (first leg for the first hop).
  // Only the moving dot previews the next one, even on an out-and-back route.
  const activeFrom=Math.max(1,index)
  const moving=playing&&allowed()
  const order=Array.from(edges.values()).sort((a,b)=>Number(a.ids.includes(activeFrom))-Number(b.ids.includes(activeFrom)))
  for(const {a,b,ids} of order){
   const p=runs.get(a),q=runs.get(b),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)
   if(d<1)continue
   const tx=dx/d,ty=dy/d,bend=edges.has(b+'|'+a)?Math.min(d*.52,86):Math.min(d*.17,58)
   const cx=(p.x+q.x)/2,cy=(p.y+q.y)/2
   const g=svg('g',{class:'traceEdge'+(ids.includes(activeFrom)?' selected':'')})
   const points='M'+p.x+' '+p.y+' Q'+(cx-ty*bend)+' '+(cy+tx*bend)+' '+q.x+' '+q.y
   svg('path',{d:points,class:'rim'},g)
   svg('path',{d:points,class:'arrow'},g)
   if(d>(mobile?31:48))svg('polygon',{points:'-5,-6 7,0 -5,6 -2,0',transform:'translate('+(cx-ty*bend/2)+' '+(cy+tx*bend/2)+') rotate('+Math.atan2(dy,dx)*180/Math.PI+') scale('+Math.min(1,d/52)+')'},g)
   if(moving&&ids.includes(index+1))fly(g,p,dx,dy,d,bend)
  }
  const nodes=[...runs.values()].sort((a,b)=>Number(a.ids.includes(index))-Number(b.ids.includes(index)))
  for(const {x,y,ids} of nodes){
   const selected=ids.includes(index)
   const nearest=Math.min(...nodes.filter(n=>n.x!==x||n.y!==y).map(n=>Math.hypot(n.x-x,n.y-y)))
   const r=Math.max(8,Math.min(mobile?12:16,nearest*.31))
   const g=svg('g',{transform:'translate('+x+' '+y+')',class:'traceNode'+(selected?' selected':'')})
   const same=ids.length===hits.length
   const text=same&&ids.length>1?'×'+ids.length:ids.length===2&&ids[1]<9?ids.map(i=>i+1).join('·'):selected?String(index+1):String(ids[0]+1)
   const w=r*2+Math.max(0,text.length-1)*5
   svg('rect',{x:-w/2,y:-r,width:w,height:2*r,rx:r},g)
   svg('text',{y:'.345em','font-size':Math.min(15,r+1)},g).textContent=text
   if(selected)svg('rect',{x:-w/2-5,y:-r-5,width:w+10,height:2*r+10,rx:r+5,class:arrival&&allowed()?'halo arriving':'halo'},g)
  }
 }
 function select(i,reveal=true,arrival=false){
  index=i
  const line=current().lines[i],n=current().path.length
  // Selecting a hop only changes the readout. Never change the aimed part or recalculate.
  rift.showHitzone(line.r,i+1)
  hitzone.hidden=n===1||pathMode===0
  // The absorbing blade's table lists its first hit only. A hop can group
  // several arrows, so its element can include subsequent hits as well.
  const rest=line.r[1]==='锁翼刃 单刃/吸收'&&line.et>0
   ?rows.find(x=>x[1]==='锁翼刃 单刃')[8+8*mode+attr.indexOf(stats.gun[7])]:null
  const absorption=rest==null?line.abs:line.abs+'→'+rest
  hitzone.textContent='肉质 '+line.meat+'　吸收 '+absorption+'　会心 '+pct(line.cf)
  $('traceInfo').textContent='第 '+(i+1)+' 跳 · '+line.r[1]+'　'+line.count+' 次命中'
  $('traceMeta').textContent=(rest==null?'':'首击吸收 '+line.abs+'，后续 '+rest+'　')+'物理 '+fmt(line.ph)+' · 属性 '+fmt(line.et)
  for(const [j,el] of [...steps.children].entries())el.setAttribute('aria-pressed',String(j===index))
  const active=steps.children[index]
  if(reveal&&active)steps.scrollLeft=active.offsetLeft-(steps.clientWidth-active.offsetWidth)/2
  $('traceSummary').textContent=(mode?'怒后':'怒前')+'　'+two(i+1)+' / '+two(n)
  controls()
  render(arrival)
 }
 function controls(){
  const manual=reduced(),last=index===seq.path.length-1
  const label=manual?(last?'回到首跳':'下一跳'):playing?'停止播放':'播放贯通顺序'
  if(play.getAttribute('aria-label')===label&&play.firstChild)return
  play.setAttribute('aria-label',label)
  play.title=label
  play.classList.toggle('manual',manual)
  if(manual)play.textContent=label
  else play.innerHTML=playing
   ?'<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="4" width="12" height="12" fill="currentColor"/></svg>'
   :'<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3L17 10 5 17Z" fill="currentColor"/></svg>'
 }
 function stop(redraw=true){
  clearTimeout(clock);clock=null;playing=false
  flight?.cancel();flight=null
  if(redraw&&isOpen()&&seq===current()){
   controls()
   render()
  }
 }
 function advance(i){
  if(!isOpen()||seq!==current()||!allowed()){stop();return}
  playing=i<seq.path.length-1
  started=performance.now()
  select(i,true,true)
  if(playing)clock=setTimeout(()=>advance(i+1),hopMs)
 }
 function start(i){
  stop(false)
  if(seq!==current()||seq.path.length<2)return
  advance(i)
 }
 function fill(){
  stop(false)
  showContact.clear?.()
  const c=current()
  // Opening a drawer may rebuild the same report without changing its route.
  const nextRoute=JSON.stringify([w,target,mode,pathMode,config.move,c.path.map(r=>[r[1],r[2]])])
  const chosen=route===nextRoute?index:0
  route=nextRoute
  seq=c
  const max=Math.max(1,...c.lines.map(line=>line.ph+line.et))
  play.disabled=c.path.length===1
  steps.innerHTML=c.lines.map(({r,ph,et,count},i)=>{
   const value=fmt(ph+et)
   const label='第 '+(i+1)+' 跳，'+r[1]+'，'+count+' 次命中，伤害 '+value
   return '<button type="button" aria-label="'+esc(label)+'" title="'+esc(label)+'" style="--share:'+((ph+et)*100/max)+'%"><i>'+two(i+1)+'</i><span>'+esc(part(r))+'</span><strong>'+value+'</strong></button>'
  }).join('')
  select(chosen,chosen!==0)
  if(!chosen)steps.scrollLeft=0
 }
 function open(){
  if(!enabled)return
  hero.classList.add('tracing');panel.hidden=false
  toggle.setAttribute('aria-expanded','true')
  toggle.querySelector('span').textContent='返回部位'
  plates.align()
  fill()
 }
 function close(){
  showContact.clear?.()
  stop(false);seq=null;route=''
  hitzone.hidden=true
  rift.showHitzone()
  panel.hidden=true;hero.classList.remove('tracing')
  toggle.setAttribute('aria-expanded','false')
  toggle.querySelector('span').textContent='贯通图'
  overlay.replaceChildren()
  plates.align()
 }
 function sync(points){
  syncFocus()
  const on=readoutUI.piercing()&&points.length>0
  dots=on?new Map(points.map(p=>[p.label,p.dot])):new Map()
  enabled=!!on&&current().path.every(r=>dots.has(part(r)))
  toggle.hidden=!enabled
  if(!enabled&&isOpen())close()
  else if(isOpen()&&seq!==current())fill()
 }
 function fromReport(){
  reportUI.close();open()
  toggle.focus({preventScroll:true})
 }
 function simulate(){
  if(!enabled||window.rbMotion.blocked)return
  if(!isOpen())open()
  if(!reduced())start(0)
  else {stop(false);select(0)}
 }
 toggle.onclick=()=>isOpen()?close():open()
 steps.onclick=e=>{
  const el=e.target.closest('button')
  if(el){
   showContact.clear?.()
   const i=[...steps.children].indexOf(el)
   stop(false);select(i,true,i!==index)
  }
 }
 play.onclick=()=>{
  showContact.clear?.()
  if(playing){stop();return}
  if(window.rbMotion.blocked||seq!==current())return
  if(reduced())select((index+1)%seq.path.length)
  else start(index===seq.path.length-1?0:index)
 }
 $('traceEdit').onclick=()=>{stop();reportUI.open(2)}
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&isOpen()&&!e.defaultPrevented&&!document.querySelector('dialog[open]')&&!document.body.matches('.showLab,.showReport')&&!view.classList.contains('fullscreen')){
   e.preventDefault();close();toggle.focus({preventScroll:true})
  }
 },true)
 window.addEventListener('rbmotionchange',()=>{
  if(!isOpen()||seq!==current())return
  if(!allowed())stop()
  else controls()
 })
 return {sync,render,simulate,fromReport,hitzone,showingStep:()=>isOpen()&&seq===current(),available:()=>enabled,first:()=>overlay.querySelector('.traceNode.selected rect')}
})()
