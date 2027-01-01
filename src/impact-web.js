function showContact(fixed){
 showContact.clear?.()
 if(window.rbMotion.blocked)return false
 const reduced=window.rbMotion.reduced
 if(!fixed&&trajectory.available())trajectory.simulate()
 const info=impact(!fixed),stage=view.getBoundingClientRect()
 const first=!fixed&&trajectory.first()
 const anchor=first||view.querySelector('.partPoint.current')||view.querySelector('.pin.sel')
 const pin=anchor?.getBoundingClientRect()
 const x=pin?.width?pin.left+pin.width/2-stage.left:stage.width/2
 const y=pin?.height?pin.top+pin.height/2-stage.top:stage.height/2
 const tag=view.querySelector('.partText.current')?.getBoundingClientRect()
 const label=tag?.width?{left:tag.left-stage.left,width:tag.width,y:tag.top-stage.top+tag.height/2}:null
 const rail=first&&view.querySelector('.traceRail')?.getBoundingClientRect()
 const pos=contactLabel(info,x,y,stage.width,rail?.height?rail.top-stage.top:stage.height,label)
 const start=performance.now(),moving=!reduced&&info.color!=='zero'
 // Keep rapid repeats legible without restarting the initial pulse on each tap.
 const pulse=moving&&start-(showContact.lastPulse??-Infinity)>=350
 if(pulse)showContact.lastPulse=start
 const number=document.createElement('div')
 number.className='impact-value '+info.color+(pulse?' contact-pop':moving?' contact-repeat':'')
 number.style.left=pos.x+'px';number.style.top=pos.y+'px'
 number.setAttribute('role','status')
 number.setAttribute('aria-atomic','true')
 const digits=document.createElement('span'),note=document.createElement('span')
 digits.className='impact-digits';digits.textContent=info.value
 note.className='impact-note';note.textContent=info.caption
 number.append(digits,note)
 view.appendChild(number)

 let frame=null,canvas,expiry
 function clear(){
  // An obsolete callback must never cancel a newer hit or its viewer kick.
  if(showContact.clear!==clear)return
  showContact.clear=null
  window.removeEventListener('rbmotionchange',motionChanged)
  clearTimeout(expiry)
  if(frame!==null)cancelAnimationFrame(frame)
  number.remove();canvas?.remove()
  if(pulse)showContact.cancelKick?.()
 }
 function motionChanged(){
  if(window.rbMotion.blocked||window.rbMotion.reduced!==reduced)clear()
 }
 showContact.clear=clear
 window.addEventListener('rbmotionchange',motionChanged)
 expiry=setTimeout(clear,1060)
 if(!moving)return false
 canvas=document.createElement('canvas')
 canvas.className='impact-burst'
 const size=stage.width<540?212:288,px=Math.min(2,window.devicePixelRatio||1)
 canvas.width=canvas.height=Math.ceil(size*px)
 canvas.setAttribute('aria-hidden','true')
 Object.assign(canvas.style,{left:(x-size/2)+'px',top:(y-size/2)+'px',width:size+'px',height:size+'px',opacity:pulse?'.78':'.46'})
 const ctx=canvas.getContext('2d')
 if(!ctx)return pulse
 view.appendChild(canvas)
 // Start below the bright peak. Repeated hits only use the dispersing tail.
 const offset=pulse?65:170,seed=Math.floor(start)
 function draw(now){
  frame=null
  if(showContact.clear!==clear)return
  const ms=Math.max(0,now-start)
  if(ms+offset>=480){canvas.remove();return}
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save()
  ctx.translate(canvas.width/2,canvas.height/2);ctx.scale(canvas.width/212,canvas.height/212)
  paintContact(ctx,info,ms+offset,seed)
  // A short pair of arcs holds the contact point as the sparks disperse.
  if(pulse&&ms<270){
   const k=1-ms/270,r=13+23*(1-k*k)
   ctx.globalAlpha=k
   ctx.beginPath()
   for(const a of [-.6,Math.PI-.6]){
    ctx.moveTo(r*Math.cos(a),r*Math.sin(a))
    ctx.arc(0,0,r,a,a+1.2)
   }
   ctx.lineWidth=2.8;ctx.strokeStyle='#39210f99';ctx.stroke()
   ctx.lineWidth=1.2;ctx.strokeStyle='#fff3cb';ctx.stroke()
  }
  ctx.restore()
  frame=requestAnimationFrame(draw)
 }
 draw(start)
 return pulse
}
