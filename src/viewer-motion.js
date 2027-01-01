// Loaded together with the 3D viewer. One-off changes request one frame,
// only an active orbit or hit keeps the next frame scheduled.
let frameId=null
const orbitButton=document.getElementById('orbit')
const canRender=()=>!view.classList.contains('artMode')&&!window.rbMotion.blocked
function requestRender(){
 if(!canRender()){
  if(frameId!==null)cancelAnimationFrame(frameId)
  frameId=null
 }else if(frameId===null)frameId=requestAnimationFrame(animate)
}
function reflectOrbit(){
 const step=window.rbMotion.reduced
 orbitButton.textContent=step?'转 45°':'自转'
 orbitButton.classList.toggle('on',!step&&auto)
 if(step)orbitButton.removeAttribute('aria-pressed')
 else orbitButton.setAttribute('aria-pressed',String(auto))
}
orbitButton.onclick=()=>{
 if(window.rbMotion.reduced){auto=false;yaw+=Math.PI/4}
 else auto=!auto
 reflectOrbit();requestRender()
}
cv.addEventListener('pointerdown',reflectOrbit)
cv.addEventListener('pointermove',()=>{if(drag)requestRender()})
function syncViewerMotion(){
 if(!canRender()||window.rbMotion.reduced){hit=-10;last=0}
 reflectOrbit();requestRender()
}
showContact.cancelKick=()=>{
 if(hit!==-10){hit=-10;requestRender()}
}
window.addEventListener('rbmotionchange',syncViewerMotion)
new MutationObserver(requestRender).observe(view,{attributes:true,attributeFilter:['class']})
syncViewerMotion()
