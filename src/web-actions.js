// Browser-only actions. Neither the mini program nor comparisons share this state.
const webActions=(()=>{
 let pending=null,detailsDirty=false
 function flush(){
  if(pending===null)return
  clearTimeout(pending)
  pending=null
  store('last',pack())
 }
 function saveSoon(){
  clearTimeout(pending)
  pending=setTimeout(flush,150)
 }
 window.addEventListener('pagehide',flush)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
 $('rate').addEventListener('change',flush)
 // Neither phase's path, hit calculations or gear depend on their time weights.
 function mean(){
  return combo.sec?cur[0].dps*(1-rate/100)+cur[1].dps*rate/100
                  :(cur[0].all*(100-rate)+cur[1].all*rate)/100
 }
 function weight(value){
  if(rate===value)return
  rate=value
  latentUI.refresh()
  $('ratio').textContent=rate+'%'
  $('avg').textContent=fmt(mean())
  if(combo.sec&&phoneSize.matches){
   const metric=$('handBattle').querySelector('.mMetrics strong')
   if(metric){
    metric.textContent=$('avg').textContent
    metric.toggleAttribute('data-long',metric.textContent.length>6)
   }
  }
  saveSoon()
 }
 // On aim and weapon changes the hero and contact animation update immediately.
 // Rebuild hidden report tables and editor controls once, when a drawer opens.
 function deferPanels(reason){
  detailsDirty=(reason==='aim'||reason==='weapon')&&!localModel&&!training()&&
    !document.body.matches('.showReport,.showLab')&&view.classList.contains('artMode')
  if(!detailsDirty)return false
  if(reason==='weapon'){
   $('combo').disabled=false
   $('combo').innerHTML=kit.choices()
   $('moveLabel').textContent=singles.get()?'单招测试':w===13||w===1?'招式与循环':'测试招式'
  }
  $('avg').textContent=fmt(mean())
  rift.sync(reason==='aim')
  plates.sync()
  phoneUI.sync(reason==='aim')
  saveSoon()
  return true
 }
 function ensurePanels(){if(detailsDirty)update()}
 function refreshLibrary(){
  try{
   const raw=localStorage.getItem('wildsLab31saves')
   const rows=raw===null?[]:JSON.parse(raw)
   if(!Array.isArray(rows))throw Error()
   libraryData=rows
   return true
  }catch{toast('无法读取本地存档，已取消写入');return false}
 }
 function commit(rows){
  if(!store('saves',rows)){toast('未能保存，请检查浏览器可用存储');return false}
  libraryData=rows
  return true
 }
 function appendBuild(){
  // The save dialog might have stayed open while a second tab saved a build.
  if(!refreshLibrary())return false
  const added={name:$('name').value,b:pack(),d:fmt(cur[mode].dps)}
  if(!commit([added,...libraryData]))return false
  toast('已保存至我的配装')
 }
 function removeBuild(index){
  const old=libraryData
  if(!refreshLibrary())return
  if(JSON.stringify(old)!==JSON.stringify(libraryData)){
   toast('存档已在其他页面更改，请重新选择')
   library()
   return
  }
  if(commit(libraryData.filter((_,i)=>i!==index)))library()
 }
 return {mean,saveSoon,weight,deferPanels,ensurePanels,refreshLibrary,appendBuild,removeBuild}
})()
