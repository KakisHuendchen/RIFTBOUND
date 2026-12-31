
// Load the library, portrait and code tools only when requested.
;(()=>{
 const nav=document.querySelector('header nav')
 const more=['models()','showSkills()','about()'].map(k=>nav.querySelector('[onclick="'+k+'"]')).filter(Boolean)
 more.forEach(el=>el.remove())
 const link=(k,t)=>'<button type="button" onclick="openStudio(\''+k+'\')">'+t+'</button>'
 const libraryButton=nav.querySelector('[onclick="library()"]')
 if(libraryButton)libraryButton.outerHTML=link('vault','我的装备')
 nav.insertAdjacentHTML('beforeend',link('compare','配装对比')+link('faces','捏脸码库')+'<button type="button" id="rbMore">更多 ﹀</button>')
 const shortcuts=link('vault','我的装备')+link('compare','配装对比')+link('faces','捏脸码库')
 $('d0').insertAdjacentHTML('afterbegin','<div class="rbShort">'+shortcuts+'</div>')
 $('reportTab0').insertAdjacentHTML('beforeend','<div class="rbShort">'+link('compare','<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h7v16H3zM14 9h7v11h-7z"/></svg>与其他配装对比')+'</div>')
 $('rbMore').onclick=()=>modal('更多功能','<div class="rbShort">'+more.map(el=>el.outerHTML).join('')+'</div>')
 let js=null,requestNo=0
 function loadStudio(){
  if(window.RBStudio)return Promise.resolve(window.RBStudio)
  if(!js)js=new Promise((ok,fail)=>{
   const tag=document.createElement('script')
   const retry=()=>{tag.remove();fail(Error('配装组件载入失败，请重试'))}
   tag.src='STUDIO_URL'
   tag.onload=()=>typeof window.RBStudio==='function'?ok(window.RBStudio):retry()
   tag.onerror=retry
   document.head.appendChild(tag)
  }).catch(e=>{js=null;throw e})
  return js
 }
 // Journal previews share the lazy calculator without opening the library.
 window.riftTrial=async(...args)=>(await loadStudio()).trial(...args)
 window.riftTrial.importBuild=async raw=>(await loadStudio()).importBuild(raw)
 // A dialog owns its snapshots. Another open tab (or a delayed confirmation
 // from a closed dialog) must not replace a newer local library.
 function libraryIO(){
  const snapshots=new Map()
  const fullKey=key=>'wildsLab31'+key
  function read(key,fallback){
   let raw
   try{raw=localStorage.getItem(fullKey(key))}
   catch{return fallback} // Sharing and calculations still work without storage.
   snapshots.set(key,raw)
   if(raw===null)return fallback
   try{return JSON.parse(raw)}catch{throw Error('本机存档无法读取，已停止覆盖。请保留浏览器数据。')}
  }
  function write(key,value){
   const raw=JSON.stringify(value)
   let prior
   try{prior=localStorage.getItem(fullKey(key))}catch{throw Error('浏览器存储不可用，请先备份')}
   if(!snapshots.has(key)||prior!==snapshots.get(key))throw Error('存档已在其他页面更改，请重新打开我的装备后再试')
   try{localStorage.setItem(fullKey(key),raw)}catch{throw Error('未能保存，请检查可用存储')}
   snapshots.set(key,raw)
  }
  return {
   read:()=>read('vault2',null),builds:()=>{libraryData=read('saves',[]);return libraryData},
   write:x=>write('vault2',x),
   writeBuilds:rows=>{write('saves',rows);libraryData=rows.slice()}
  }
 }
 const api={
  current:pack,
  apply:b=>{const prev=pack(),old=work[b.w];try{restore(b)}catch(e){work[b.w]=old;restore(prev);throw Error('配装不兼容，已恢复原设置')}
   try{if(location.hash)history.replaceState(null,'',location.href.split('#')[0])}catch{}
   toast('已载入，原存档保留')},
  image:n=>plates.studioAsset(n),
 }
 window.openStudio=async(k,raw)=>{
  const request=++requestNo
  const active=document.getElementById('rbStudio')
  if(active){
   await new Promise(done=>{
    active.addEventListener('close',done,{once:true})
    if(active.open)active.close()
   })
  }
  if(dlg.open)dlg.close()
  rift.close();reportUI.close()
  try{
   if(!window.RBStudio)toast('正在打开猎人档案…')
   const studio=await loadStudio()
   if(request===requestNo)studio({...api,...libraryIO()},k,raw)
  }catch(e){console.error(e);toast(e.message||'载入失败，请刷新重试')}
 }
 share=()=>openStudio('share')
 library=()=>openStudio('vault')
 showImport=()=>openStudio('import')
 if(location.hash.length>5)openStudio('import',location.hash)
 window.addEventListener('hashchange',()=>{if(location.hash.length>5)openStudio('import',location.hash)})
})()
