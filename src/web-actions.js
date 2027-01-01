// Browser-only actions. Neither the mini program nor comparisons share this state.
const webActions=(()=>{
 let pending=null,detailsDirty=false
 // Repainting dependent controls must not send a keyboard user back to the
 // document. Only restore the active control within the panel being replaced.
 function redraw(panel,markup){
  const old=document.activeElement
  const active=panel.contains(old)&&old!==panel
  const scroll=active&&old.closest('.scroll')
  const left=scroll?.scrollLeft
  panel.innerHTML=markup
  if(!active)return
  const replacement=old.id?document.getElementById(old.id):
   [...panel.querySelectorAll('select[aria-label]')].find(el=>el.getAttribute('aria-label')===old.getAttribute('aria-label'))
  if(!replacement||!panel.contains(replacement)||replacement.disabled)return
  if(left)replacement.closest('.scroll')?.scrollTo({left})
  replacement.focus({preventScroll:true})
 }
 function flush(){
  if(pending===null)return
  clearTimeout(pending)
  pending=null
  store('last',window.rbOriginalBuild?.()??pack())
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
  readoutUI.refreshAverage()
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
 // All new web clients use the same origin-scoped lock. The snapshot checks
 // also protect open forms when an older tab (or a browser without locks) writes.
 function exclusive(run){
  if(navigator.locks?.request)return navigator.locks.request('riftbound-library',()=>gearStore.locked(run))
  gearStore.ready()
  return run()
 }
 function saveForm(run){
  const form=dlg.querySelector('form'),submit=form.querySelector('.primary')
  if(submit.disabled)return false
  submit.disabled=true
  const fail=e=>{
   if(!form.isConnected)return
   submit.disabled=false
   let message=form.querySelector('[role=alert]')
   if(!message){message=document.createElement('p');message.setAttribute('role','alert');submit.before(message)}
   message.textContent=e.message||'无法写入，请检查本机存储。'
  }
  try{
   const result=exclusive(()=>{
    if(!dlg.open||!form.isConnected)return
    run();dlg.close()
   })
   result?.catch(fail)
  }catch(e){fail(e)}
  return false
 }
 function slotData(){
  gearStore.ready()
  const raw=localStorage.getItem('wildsLab31wardrobe')
  const slots=raw===null?{}:JSON.parse(raw)
  if(!slots||Array.isArray(slots)||typeof slots!=='object')throw Error()
  for(const [weapon,items] of Object.entries(slots)){
   if(!/^(?:[0-9]|1[0-3])$/.test(weapon)||!Array.isArray(items)||items.length>4)throw Error()
   for(const item of items)if(item!=null){
    if(typeof item.label!=='string'||!item.c)throw Error()
    restore({...pack(),w:+weapon,config:item.c},true)
   }
  }
  return slots
 }
 function readSlots(){
  try{mySlots=slotData();return true}
  catch{toast('无法读取配装方案，原数据已保留');return false}
 }
 function checkedSlots(weapon,i,prior){
  let all
  try{all=slotData()}catch{throw Error('无法读取配装方案，已停止写入。请保留浏览器数据。')}
  if(JSON.stringify(all[weapon]?.[i]??null)!==prior)throw Error('这个位置已在其他页面更改。请关闭后重新打开配装方案，核对后再操作。')
  return all
 }
 function checkSlot(i){
  try{checkedSlots(w,i,JSON.stringify(mySlots[w]?.[i]??null));return true}
  catch(e){wardrobe();toast(e.message);return false}
 }
 function editSlot(i){
  if(!dlg.open&&!readSlots())return
  const weapon=w,old=mySlots[w]?.[i],prior=JSON.stringify(old??null)
  const entry={c:clone(config),fireMode}
  modal('保存到'+types[w]+' · '+presets[i],field(i===2?'成绩、规则与录像来源':'方案备注','<input id="slotLabel" required maxlength="300" value="'+esc(i===2?'':groups[target][0])+'">')+
   '<p>'+(old?'将替换此位置的「'+esc(old.label)+'」，其他方案保留。':'只保存到本武器的这个位置。')+'</p>',()=>{
    entry.label=$('slotLabel').value
    return saveForm(()=>{
     const latest=checkedSlots(weapon,i,prior)
     ;(latest[weapon]??=[])[i]=entry
     if(!store('wardrobe',latest))throw Error('方案未保存，请检查浏览器可用空间。')
     mySlots=latest;toast('方案已保存')
    })
   })
 }
 function refreshLibrary(){
  try{
   gearStore.ready()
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
  const added={name:$('name').value,b:pack(),d:fmt(cur[mode].dps)}
  return saveForm(()=>{
   if(!refreshLibrary()||!commit([added,...libraryData]))throw Error('未能保存，请检查本机存储。')
   toast('已保存至我的配装')
  })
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
 // These counts are single-file thresholds, not storage quotas.
 function backupHint(count,item=false){
  const limit=item?5000:2000,unit=item?'件装备与珠子':'套配装'
  return '已存 '+count+' '+unit+'。'+(count<limit?
   '单卷按数量还可存 '+(limit-count)+' '+(item?'件':'套')+'，体积过大时会自动分卷。':
   '已达到单卷数量上限，可继续保存。请在我的装备中导出完整分卷备份。')
 }
 // Browsers expose file generation, not whether the user kept the download.
 function lastBackup(scope,generated=false){
  const key='backupTime-'+scope
  if(generated)store(key,Date.now())
  const stamp=store(key)
  return Number.isSafeInteger(stamp)&&stamp>0&&stamp<=Date.now()
   ?new Date(stamp).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):''
 }
 return {redraw,mean,saveSoon,weight,deferPanels,ensurePanels,refreshLibrary,appendBuild,removeBuild,readSlots,checkSlot,editSlot,exclusive,lastBackup,backupHint}
})()
