// Stage effects share one lifecycle. A synchronous read handles actions like
// "close drawer and strike" before the mutation observer gets its turn.
window.rbMotion=(()=>{
 const preference=matchMedia('(prefers-reduced-motion: reduce)')
 const body=document.body
 let away=false,blocked,reduced=preference.matches
 const covered=()=>away||document.hidden||body.matches('.showReport,.showLab')||!!document.querySelector('dialog[open]')
 const effects=new Map()
 function reset(){
  for(const effect of effects.values())effect.cancel()
  effects.clear()
 }
 function sync(event){
  const next=covered()
  const reduce=event?.type==='change'?event.matches:reduced
  if(blocked===next&&reduced===reduce)return
  blocked=next;reduced=reduce
  body.toggleAttribute('data-stage-paused',blocked)
  if(blocked||reduced)reset()
  window.dispatchEvent(new Event('rbmotionchange'))
 }
 const observer=new MutationObserver(sync)
 observer.observe(body,{attributeFilter:['class'],childList:true})
 const dialogs=new MutationObserver(records=>{
  if(records.some(r=>r.target.localName==='dialog'))sync()
 })
 dialogs.observe(body,{subtree:true,attributeFilter:['open']})
 window.addEventListener('pagehide',()=>{away=true;sync()})
 window.addEventListener('pageshow',()=>{away=false;sync()})
 document.addEventListener('visibilitychange',sync)
 preference.addEventListener('change',sync)
 function cue(key,node,frames,duration){
  effects.get(key)?.cancel()
  if(!node?.animate||reduced||away||document.hidden)return
  const a=node.animate(frames,{duration,easing:'cubic-bezier(.2,.75,.2,1)'})
  effects.set(key,a)
  a.onfinish=a.oncancel=()=>{if(effects.get(key)===a)effects.delete(key)}
 }
 function targetChange(){
  if(covered())return
  cue('title',$('monsterTitle'),[{opacity:.45,translate:'-12px 0'},{opacity:1,translate:'0 0'}],260)
  cue('art',view,[{opacity:.58},{opacity:1}],260)
 }
 function tab(page,previous,current){
  if(previous<0||previous===current)return
  cue('section',page,[{opacity:.65,translate:(current>previous?10:-10)+'px 0'},{opacity:1,translate:'0 0'}],185)
 }
 function readout(){
  // Keep the number itself fixed. A short accent confirms a discrete change.
  if(covered())return
  cue('score',$('nowDps')?.querySelector('strong'),[{opacity:.68},{opacity:1}],170)
 }
 return {get blocked(){return covered()},get reduced(){return reduced},sync,targetChange,tab,readout}
})()
window.rbMotion.sync()
