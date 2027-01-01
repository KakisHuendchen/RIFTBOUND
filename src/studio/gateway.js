
// Load the library, portrait and code tools only when requested.
;(()=>{
 const nav=document.querySelector('header nav')
 const more=['models()','showSkills()','about()'].map(k=>nav.querySelector('[onclick="'+k+'"]')).filter(Boolean)
 more.forEach(el=>el.remove())
 const link=(k,t)=>'<button type="button" onclick="openStudio(\''+k+'\')">'+t+'</button>'
 const libraryButton=nav.querySelector('[onclick="library()"]')
 if(libraryButton)libraryButton.outerHTML=link('vault','我的装备')
 nav.setAttribute('aria-label','主功能')
 nav.insertAdjacentHTML('beforeend',link('compare','配装对比')+'<button type="button" id="rbMore" aria-haspopup="dialog">更多 ﹀</button>')
 const shortcuts=link('vault','我的装备')+link('compare','配装对比')
 $('d0').insertAdjacentHTML('afterbegin','<div class="rbShort">'+shortcuts+'</div>')
 $('reportTab0').insertAdjacentHTML('beforeend','<div class="rbShort">'+link('compare','<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 4h7v16H3zM14 9h7v11h-7z"/></svg>与其他配装对比')+'</div>')
 $('rbMore').onclick=()=>modal('更多功能','<div class="rbShort rbExtras">'+link('faces','捏脸码库')+more.map(el=>el.outerHTML).join('')+'</div>')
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
   try{
    const value=JSON.parse(raw)
    if(!value||typeof value!=='object'||Array.isArray(value)!==(key==='saves'))throw Error()
    return value
   }catch{throw Error('本机存档无法读取，已停止覆盖。请保留浏览器数据。')}
  }
  function check(key){
   let prior
   try{prior=localStorage.getItem(fullKey(key))}catch{throw Error('浏览器存储不可用，请先备份')}
   if(!snapshots.has(key))throw Error('未能完整读取本机存档。请允许网站存储并重新打开我的装备。')
   if(prior!==snapshots.get(key))throw Error('存档已在其他页面更改，请重新打开我的装备后再试')
  }
  const checkArchive=()=>['vault2','saves','wardrobe'].forEach(check)
  function write(key,value){
   const raw=JSON.stringify(value)
   check(key)
   try{localStorage.setItem(fullKey(key),raw)}catch{throw Error('未能保存，请检查可用存储')}
   snapshots.set(key,raw)
  }
  // Validate every revision before the first write. Only roll back values
  // still owned by this merge, never a third party's later edit.
  function commitArchive({builds,wardrobe,items,favs,bad}){
   if(typeof gearStore==='undefined')return commit()
   return gearStore.merge({vault2:{items,favs,bad},saves:builds,wardrobe},commit)
   function commit(){
    const before=new Map(snapshots),done=[]
    checkArchive()
    try{
     for(const [key,value] of [['vault2',{items,favs,bad}],['saves',builds],['wardrobe',wardrobe]]){
      if(JSON.stringify(value)===before.get(key))continue
      write(key,value);done.push(key)
     }
     checkArchive()
    }catch(e){
     let failed=false
     for(const k of done.reverse()){
      try{
       check(k)
       if(before.get(k)===null)localStorage.removeItem(fullKey(k))
       else localStorage.setItem(fullKey(k),before.get(k))
       snapshots.set(k,before.get(k))
      }catch{failed=true}
     }
     if(failed)throw Error('恢复中断，部分更改未能撤回。请保留备份文件，重开后核对本机记录。')
     throw e
    }
    libraryData=builds.slice()
   }
  }
  return {
   read:()=>read('vault2',null),builds:()=>{libraryData=read('saves',[]);return libraryData},
   slots:()=>read('wardrobe',{}),checkArchive,commitArchive,
   write:x=>write('vault2',x),
   writeBuilds:rows=>{write('saves',rows);libraryData=rows.slice()}
  }
 }
 // The comparison can pin both paths and change the rage ratio. Load its
 // effective snapshot, then restore A and the routes for every other weapon.
 async function editCopy(build){
  if(document.getElementById('rbCopyEditor')||build.w!==w||build.target!==target)throw Error('请重新打开配装对比')
  webActions.ensurePanels()
  const original=pack(),routes=[...shotRoutes],battleMode=lastBattleMode
  const editor=document.createElement('dialog'),drawer=$('labDrawer'),mark=document.createComment('workshop')
  const close=$('closeLab'),onClose=close.onclick
  const foot=document.createElement('div')
  editor.id='rbCopyEditor'
  editor.setAttribute('aria-label','修改方案 B')
  editor.innerHTML=`<style>
   #rbCopyEditor{position:fixed;inset:0 auto 0 0;margin:0;padding:0;border:0;border-radius:0;width:min(460px,100vw);max-width:100vw;height:100%;max-height:100%;overflow:hidden;background:var(--paper)}
   #rbCopyEditor::backdrop{background:#17161480}
   #rbCopyEditor #labDrawer{position:absolute;inset:0;width:100%;height:100%;transform:none;transition:none}
   #rbCopyEditor #labDrawer :is(#drawerTabs,#mEquip,#d0 .rbShort,#equip>.row,#equip>.preset,#equip .section .flat,.drawerFoot:not(.draftActions)){display:none!important}
   #rbCopyEditor #labDrawer .draftActions button{display:block;flex:1;padding-inline:4px;min-height:42px}
   #rbCopyEditor #labDrawer .draftActions button:first-child{border:1px solid #b4afa2;color:#24241e;background:none}
  </style>`
  foot.className='drawerFoot draftActions'
  foot.innerHTML='<button type="button" id="rbAbortB">取消修改</button><button type="button" class="primary" id="rbFinishB">对比 A / B</button>'
  editor.addEventListener('keydown',e=>e.stopPropagation())
  try{
   drawer.before(mark);editor.append(drawer);drawer.append(foot);document.body.append(editor)
   close.onclick=$('rbAbortB').onclick=()=>editor.close()
   $('rbFinishB').onclick=()=>editor.close('apply')
   window.rbOriginalBuild=()=>original
   rift.open(0)
   drawer.querySelector('.drawerHead h2').textContent='修改方案 B'
   drawer.querySelector('.drawerHead small').textContent='RIFTBOUND　/　COMPARE'
   restore(build)
   editor.showModal()
   await new Promise(resolve=>editor.addEventListener('close',resolve,{once:true}))
   return editor.returnValue==='apply'?pack():null
  }finally{
   close.onclick=onClose
   rift.close();foot.remove();mark.replaceWith(drawer);editor.remove()
   try{restore(original)}finally{
    shotRoutes.clear()
    for(const [weapon,route] of routes)shotRoutes.set(weapon,route)
    lastBattleMode=battleMode
    delete window.rbOriginalBuild
   }
  }
 }
 const api={
  current:()=>window.rbOriginalBuild?.()??pack(),editCopy,
  apply:b=>{const prev=pack(),old=work[b.w];try{restore(b)}catch(e){work[b.w]=old;restore(prev);throw Error('配装不兼容，已恢复原设置')}
   try{if(location.hash)history.replaceState(null,'',location.href.split('#')[0])}catch{}
   toast('已载入，原存档保留')},
  image:n=>plates.studioAsset(n),
  site:/^https?:$/.test(location.protocol)&&!['localhost','127.0.0.1','0.0.0.0','[::1]'].includes(location.hostname)?location.href.split(/[?#]/)[0]:undefined
 }
 window.openStudio=async(k,raw)=>{
  if(document.getElementById('rbCopyEditor'))return
  const request=++requestNo
  const active=document.getElementById('rbStudio')
  if(active?.open&&active.rbCanClose&&!await active.rbCanClose()){
   if(request===requestNo&&k==='import'&&raw===location.hash){
    try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
   }
   return
  }
  if(request!==requestNo)return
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
   if(typeof gearStore!=='undefined'&&(gearStore.pending()||k==='backup'||k==='vault'))await gearStore.prepare()
   if(request===requestNo)studio({...api,...libraryIO()},k,raw)
  }catch(e){console.error(e);toast(e.message||'载入失败，请刷新重试')}
 }
 share=()=>openStudio('share')
 library=()=>openStudio('vault')
 showImport=()=>openStudio('import')
 document.body.removeAttribute('inert')
 if(location.hash.length>5)openStudio('import',location.hash)
 window.addEventListener('hashchange',()=>{if(location.hash.length>5)openStudio('import',location.hash)})
})()
