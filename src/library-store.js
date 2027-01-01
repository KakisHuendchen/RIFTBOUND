// A verified, origin-local copy of all three stores. Keep the original keys
// readable by existing clients. Never repopulate cleared storage from a copy.
// The shared Web Lock covers both the compatibility writes and their journal.
const gearStore=(()=>{
 const keys=['vault2','saves','wardrobe']
 const prefix='wildsLab31',marker=prefix+'mergePending'
 const read=()=>keys.map(k=>localStorage.getItem(prefix+k))
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
 const repairError='上次合并未完成。请保留备份，关闭其他页面后重新打开我的装备。'
 const supported=()=>{
  try{return !!(navigator.locks?.request&&window.indexedDB)}catch{return false}
 }
 function pending(){
  try{return localStorage.getItem(marker)}catch{return null}
 }
 function ready(){if(pending())throw Error(repairError)}
 function open(){
  return new Promise((resolve,reject)=>{
   const request=indexedDB.open('riftbound-library',1)
   request.onupgradeneeded=()=>request.result.createObjectStore('library')
   let blocked=false
   request.onsuccess=()=>blocked?request.result.close():resolve(request.result)
   request.onerror=()=>reject(request.error)
   request.onblocked=()=>{blocked=true;reject(Error(repairError))}
  })
 }
 // A successful request is not a committed transaction. Read back the exact
 // serialized values in the transaction and wait for oncomplete.
 async function access(key,value,clearPending=false){
  const db=await open()
  try{
   return await new Promise((resolve,reject)=>{
    const write=value!==undefined
    const tx=db.transaction('library',write?'readwrite':'readonly')
    const table=tx.objectStore('library')
    tx.onabort=()=>reject(tx.error||Error('存档核对未通过'))
    if(write)table.put(value,key)
    if(clearPending)table.delete('pending')
    const check=table.get(key)
    check.onsuccess=()=>{
     if(write&&!same(check.result,value))tx.abort()
    }
    tx.oncomplete=()=>resolve(check.result)
   })
  }finally{db.close()}
 }
 // Mirror only a complete, readable library. A lost copy or denied database
 // never invalidates a normal single-key save or prevents exporting one.
 async function mirror(){
  if(!supported()||pending())return
  try{
   const raw=read()
   for(const [i,text] of raw.entries()){
    if(text===null)continue
    const parsed=JSON.parse(text)
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)!==(keys[i]==='saves'))return
   }
   await access('current',raw,true)
  }catch{/* Original storage remains authoritative. */}
 }
 async function recover(){
  const id=pending()
  if(!id)return
  if(!supported())throw Error(repairError)
  const row=await access('pending')
  if(!Array.isArray(row)||row.length!==7||row[0]!==id||pending()!==id)throw Error(repairError)
  const before=row.slice(1,4),after=row.slice(4),now=read()
  // A previous client may have changed one of these keys since interruption.
  // Never replace that edit. Only roll back our own incomplete writes.
  if(now.some((v,i)=>v===before[i]&&v!==after[i])){
   const restored=now.slice()
   keys.forEach((key,i)=>{
    if(now[i]===before[i]||now[i]!==after[i])return
    if(before[i]===null)localStorage.removeItem(prefix+key)
    else localStorage.setItem(prefix+key,before[i])
    restored[i]=before[i]
   })
   if(!same(read(),restored))throw Error(repairError)
  }
  localStorage.removeItem(marker)
  await mirror()
 }
 // Prepare the complete before/after image before touching the first old key.
 // No async work between the final revision check and the last legacy write.
 async function merge(values,apply){
  if(!supported())return apply()
  const before=read(),after=keys.map(k=>JSON.stringify(values[k]))
  if(before.filter((v,i)=>v!==after[i]).length<2)return apply()
  const id=crypto.getRandomValues(new Uint32Array(4)).join('-')
  try{await access('pending',[id,...before,...after])}
  catch{throw Error('无法建立恢复副本，合并已停止。请检查存储空间并保留备份。')}
  if(!same(before,read()))throw Error('存档已在其他页面更改，请重新打开我的装备')
  localStorage.setItem(marker,id)
  try{
   apply()
  }finally{
   const now=read()
   if(same(now,after)||same(now,before))localStorage.removeItem(marker)
  }
 }
 async function locked(run){
  await recover()
  let before
  try{before=read()}catch{}
  try{return await run()}
  finally{
   if(before){
    try{if(!same(before,read()))await mirror()}catch{}
   }
  }
 }
 let copied=false
 async function prepare(){
  if(!supported())return ready()
  if(!pending()&&copied)return
  await navigator.locks.request('riftbound-library',async()=>{
   await recover()
   if(!copied){
    try{if(read().some(v=>v!==null))await mirror()}catch{}
   }
   copied=true
  })
 }
 return {ready,pending,locked,merge,prepare}
})()
