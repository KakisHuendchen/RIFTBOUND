function showContact(fixed){
 const info=impact(!fixed),stage=view.getBoundingClientRect()
 const anchor=view.querySelector('.partPoint.current')||view.querySelector('.pin.sel')
 const pin=anchor?.getBoundingClientRect()
 const x=pin?.width?pin.left+pin.width/2-stage.left:stage.width/2
 const y=pin?.height?pin.top+pin.height/2-stage.top:stage.height/2
 const tag=view.querySelector('.partText.current')?.getBoundingClientRect()
 const label=tag&&{left:tag.left-stage.left,width:tag.width,y:tag.top-stage.top+tag.height/2}
 const pos=contactLabel(info,x,y,stage.width,stage.height,label)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 showContact.clear?.()
 const number=document.createElement('div')
 number.className='impact-value '+info.color
 number.style.left=pos.x+'px';number.style.top=pos.y+'px'
 number.setAttribute('role','status')
 const digits=document.createElement('span'),note=document.createElement('span')
 digits.className='impact-digits';digits.textContent=info.value
 note.className='impact-note';note.textContent=info.caption
 number.append(digits,note)
 if(reduced)number.style.animation='none'
 view.appendChild(number)
 let frame,canvas,expiry
 showContact.clear=()=>{
  clearTimeout(expiry);if(frame)cancelAnimationFrame(frame)
  number.remove();canvas?.remove();showContact.clear=null
 }
 expiry=setTimeout(showContact.clear,1060)
 if(reduced||info.color==='zero')return
 canvas=document.createElement('canvas')
 const size=stage.width<540?212:288,px=Math.min(2,window.devicePixelRatio||1)
 canvas.width=canvas.height=Math.ceil(size*px)
 canvas.setAttribute('aria-hidden','true')
 canvas.style.cssText='display:block!important;position:absolute!important;pointer-events:none!important;filter:none!important;transform:none!important;z-index:11!important;inset:auto!important;left:'+(x-size/2)+'px!important;top:'+(y-size/2)+'px!important;width:'+size+'px!important;height:'+size+'px!important'
 view.appendChild(canvas)
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 const start=performance.now(),seed=Math.floor(start)
 function draw(now){
  const ms=Math.max(0,now-start)
  if(ms>=480){canvas.remove();return}
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save()
  ctx.translate(canvas.width/2,canvas.height/2);ctx.scale(canvas.width/212,canvas.height/212)
  paintContact(ctx,info,ms,seed);ctx.restore()
  frame=requestAnimationFrame(draw)
 }
 draw(start)
}
