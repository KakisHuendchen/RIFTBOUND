// Static artwork uses the same part-selection and damage code as the STL.
const plates=(()=>{
 const assets=PLATE_ASSETS
 const thumbUrl=PLATE_THUMBS
 const layer=document.createElement('div')
 layer.id='fieldGuide'
 layer.innerHTML='<img draggable="false" alt=""><svg aria-hidden="true"></svg><div class="zones"></div><small>部位图　/　点击部位</small><button type="button" class="reloadArt">图片加载失败 · 重试</button>'
 view.appendChild(layer)
 const img=layer.querySelector('img'),svg=layer.querySelector('svg'),zones=layer.querySelector('.zones')
 const preview=document.createElement('img')
 preview.className='fastPlate';preview.alt='';preview.draggable=false;preview.setAttribute('aria-hidden','true')
 img.after(preview);img.decoding='async';img.fetchPriority='high'
 let name='',visible=[],stamp='',hoverTimer=0
 const recent=new Map()
 let fetching=false,previewsReady=false
 function loadPreviews(){
  if(!thumbUrl||previewsReady||fetching||navigator.connection?.saveData)return
  fetching=true
  const tag=document.createElement('script')
  tag.src=thumbUrl;tag.fetchPriority='low'
  tag.onload=tag.onerror=()=>{fetching=false;tag.remove()}
  document.head.appendChild(tag)
 }
 function setPreviews(images){
  previewsReady=true
  for(const [key,url] of Object.entries(images))if(assets[key])assets[key][4]=url
  const quick=assets[name]?.[4]
  if(!quick||!['loading','error'].includes(layer.dataset.state))return
  preview.src=quick
  layer.dataset.state=layer.dataset.state==='error'?'fallback':'preview'
  layer.querySelector('small').textContent='预览图　/　点击部位'
 }
 function remember(url,photo){
  recent.delete(url);recent.set(url,photo)
  if(recent.size>5)recent.delete(recent.keys().next().value)
 }
 // Warm only deliberate hovers, never the entire gallery.
 function warm(e){
  const button=e.target.closest('[data-hunt]')
  if(!button||button.contains(e.relatedTarget)||navigator.connection?.saveData||e.pointerType==='touch')return
  const entry=assets[names[+button.dataset.hunt]]
  if(!thumbUrl||!entry||recent.has(entry[0]))return
  clearTimeout(hoverTimer)
  hoverTimer=setTimeout(()=>{
   if(!button.isConnected||(!button.matches(':hover')&&document.activeElement!==button))return
   const photo=new Image();photo.fetchPriority='low';photo.decoding='async'
   photo.onerror=()=>recent.delete(entry[0])
   photo.src=entry[0];remember(entry[0],photo)
  },180)
 }
 dlg.addEventListener('pointerover',warm);dlg.addEventListener('focusin',warm)
 function source(entry){
  const quick=entry[4]
  if(quick)preview.src=quick
  layer.dataset.state=quick?'preview':'loading'
  img.src=entry[0]
  layer.querySelector('small').textContent=quick?'预览图　/　点击部位':'部位图　/　点击部位'
 }
 const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
 let tiltFrame=null
 function resetAngle(){
  if(tiltFrame!==null)cancelAnimationFrame(tiltFrame)
  tiltFrame=null;layer.style.transform=''
 }
 function tilt(){
  tiltFrame=null
  const rect=view.getBoundingClientRect()
  if(!rect.width||!rect.height)return
  const x=(pointerX-rect.left)/rect.width-.5,y=(pointerY-rect.top)/rect.height-.5
  layer.style.transform='perspective(1500px) rotateX('+(-y*3)+'deg) rotateY('+(x*4)+'deg)'
 }
 let pointerX,pointerY
 view.addEventListener('pointermove',event=>{
  if(!name||reduceMotion.matches||event.pointerType!=='mouse'||event.buttons)return
  if(document.body.hasAttribute('data-stage-paused')||!$('tracePanel')?.hidden||showContact.clear)return
  pointerX=event.clientX;pointerY=event.clientY
  if(tiltFrame===null)tiltFrame=requestAnimationFrame(tilt)
 })
 view.addEventListener('pointerleave',resetAngle)
 window.addEventListener('rbmotionchange',resetAngle)
 img.onload=()=>{
  if(!name||!img.complete||!img.naturalWidth||img.getAttribute('src')!==assets[name][0])return
  layer.dataset.state='ready';layer.querySelector('small').textContent='部位图　/　点击部位'
  if(assets[name][4])remember(assets[name][0],img.cloneNode())
 }
 img.onerror=()=>{
  if(!name||!img.complete||img.naturalWidth)return
  if(!assets[name][4])loadPreviews()
  layer.dataset.state=assets[name][4]?'fallback':'error'
  layer.querySelector('.reloadArt').textContent=assets[name][4]?'重试高清图':'图片加载失败 · 重试'
 }
 layer.querySelector('.reloadArt').onclick=()=>{
  if(name)source(assets[name])
 }
 function choose(label){
  const a=ind(rows,r=>part(r)===label&&r[3+mode])
  const p=a.find(x=>x[0][2]==='常规')||a[0]
  if(p)pickPart(p[1])
 }
 function align(){
  if(!name||!visible.length)return
  const w=layer.clientWidth,h=layer.clientHeight
  if(!w||!h)return
  const narrow=w<525,compact=w<355,edge=narrow?6:Math.min(62,w*.05)
  const top=narrow?19:26,bottom=narrow?37:48,space=h-top-bottom
  const [,,iw,ih]=assets[name]
  if(phoneSize.matches&&!view.classList.contains("fullscreen")){
   phoneAlign({name,w,h,iw,ih,img,preview,visible})
   trajectory.render()
   return
  }
  const scale=Math.min((w-(narrow?78:178))/iw,space/ih)
  const width=iw*scale,height=ih*scale,y0=top+(space-height)*.5,x0=(w-width)*.5
  img.style.cssText='width:'+width+'px;height:'+height+'px;top:'+y0+'px;left:'+x0+'px'
  preview.style.cssText=img.style.cssText
  let sorted=[...visible].sort((a,b)=>a.x-b.x),mid=Math.ceil(sorted.length/2)
  const minWidth=compact?48:narrow?54:Math.min(92,w*.125)
  for(let [j,set] of [sorted.slice(0,mid),sorted.slice(mid)].entries()){
   set.sort((a,b)=>a.y-b.y)
   set.forEach((p,i)=>{
    let ty=top+space*((i+.5)/set.length),tx=j?w-edge-minWidth:edge
    let x=x0+p.x*width/300,y=y0+p.y*height/250
    p.btn.style.cssText='width:'+minWidth+'px;left:'+tx+'px;top:'+ty+'px'
    p.dot.style.left=x+'px';p.dot.style.top=y+'px'
    let end=tx+(j?0:minWidth)
    p.line.setAttribute('d','M '+x+' '+y+' L '+(end+(x-end)*.29)+' '+ty+' H '+end)
   })
  }
  trajectory.render()
 }
 function sync(){
  const n=base(target),entry=!localModel&&assets[n]
  view.classList.toggle('artMode',!!entry)
  $('arena').classList.toggle('flatMode',!!entry)
  if(!entry){
   resetAngle()
   name='';stamp='';visible=[];zones.replaceChildren();svg.replaceChildren();img.removeAttribute('src');preview.removeAttribute('src')
   trajectory.sync(visible)
   return
  }
  const labels=keys.filter(k=>rows.some(x=>part(x)===k&&x[3+mode]))
  const id=n+'|'+labels.join('|')
  const changed=stamp!==id
  if(changed){
   if(name!==n){
    resetAngle()
    img.alt=n+' · 全身渲染图';source(entry)
    view.classList.remove('noPins')
   }
   name=n;stamp=id;zones.replaceChildren();svg.replaceChildren()
   visible=labels.map(label=>{
    const [x,y]=entry[1][label],btn=document.createElement('button'),dot=document.createElement('button'),line=document.createElementNS('http://www.w3.org/2000/svg','path')
    btn.type=dot.type='button';btn.textContent=label;btn.className='partText';dot.className='partPoint'
    dot.setAttribute('aria-label',label+'定位点');dot.title=label;dot.tabIndex=-1
    btn.onclick=dot.onclick=()=>choose(label)
    zones.append(btn,dot);svg.appendChild(line)
    for(const el of [btn,dot]){
     el.onmouseenter=()=>[btn,dot,line].forEach(a=>a.classList.add('hover'))
     el.onmouseleave=()=>[btn,dot,line].forEach(a=>a.classList.remove('hover'))
    }
    return {x,y,btn,dot,line,label}
   })
  }
  const key=part(rows[zone[mode]])
  const moveLabel=phoneSize.matches&&visible.some(p=>p.label===key&&!p.dot.classList.contains('current'))
  for(const p of visible){
   const selected=p.label===key
   p.btn.setAttribute('aria-pressed',String(selected))
   for(const el of [p.btn,p.dot,p.line])el.classList.toggle('current',selected)
  }
  if(changed||moveLabel)align()
  trajectory.sync(visible)
 }
 new ResizeObserver(align).observe(layer)
 return {sync,align,loadPreviews,setPreviews,studioAsset:n=>assets[n]?.[0]||'',available:n=>Object.hasOwn(assets,n)}
})()
