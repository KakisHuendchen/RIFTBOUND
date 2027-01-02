// SPDX-License-Identifier: GPL-3.0-or-later
// A preview owns only the selected files. Never include settings, pairing
// credentials, failed hunts or any other records in an exported snapshot.
const journalBackup=(()=>{
 const core=typeof archiveCore==='undefined'?require('./archive.js'):archiveCore
 const limit=64000000,format='riftbound-2',parts='riftbound-2-parts'
 const check=(condition,text)=>{if(!condition)throw Error(text)}
 const validList=rows=>{
  check(Array.isArray(rows)&&rows.length,'备份中没有成功战报。')
  const list=rows.map(core.validate)
  check(list.every(r=>r.source===list[0].source),'备份混有示例和真实战报，请分别导出。')
  return list
 }
 // Compare reports by field value, independent of JSON property order.
 const canonical=r=>JSON.stringify([r.v,r.source,r.at,r.duration,r.weapons,r.targets,r.total,r.dps,
  Object.keys(r.states).sort().map(k=>[k,r.states[k]]),r.damage1s])
 const same=(a,b)=>a===b||canonical(a)===canonical(b)
 function plan(incoming,local=[]){
  const existing=new Map(local.map(r=>[r.id,r])),file=new Map(),unsafe=new Set()
  for(const r of incoming){
   const old=file.get(r.id)
   if(!old)file.set(r.id,r)
   else if(!same(old,r))unsafe.add(r.id)
  }
  const preview=[],additions=[]
  let conflicts=0,duplicates=0
  for(const row of incoming){
   const id=row.id
   // Conflicting copies in the same backup have no authoritative winner.
   if(unsafe.has(id)){conflicts++;continue}
   if(!file.delete(id)){duplicates++;continue}
   preview.push(row)
   const old=existing.get(id)
   if(!old)additions.push(row)
   else if(same(old,row))duplicates++
   else conflicts++
  }
  return {preview,additions,added:additions.length,duplicates,conflicts}
 }
 const digest=async blob=>{
  check(globalThis.crypto?.subtle,'当前浏览器无法校验备份。请用支持 SHA-256 的浏览器打开本站或离线版。')
  const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
  return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
 }
 const payload=(batch,volume,volumes,total,records)=>({format:parts,batch,volume,volumes,total,records})
 const json=obj=>new Blob([JSON.stringify(obj)],{type:'application/json'})
 function split(records,cap=limit){
  const groups=[]
  let slice=[],size=0
  const encoder=new TextEncoder()
  for(const row of records){
   const length=encoder.encode(JSON.stringify(row)).length+1
   check(length+384<=cap,'单场战报过大，无法分卷。')
   if(size+length+384>cap){groups.push(slice);slice=[];size=0}
   slice.push(row);size+=length
  }
  groups.push(slice)
  return groups
 }
 async function encode(rows,cap=limit){
  const records=validList(rows),groups=split(records,cap)
  const stamp=new Date().toISOString().slice(0,10)
  const prefix='RIFTBOUND-'+(records[0].source==='demo'?'示例':'战报')+'-'+stamp
  // Keep the container stable. Individual records carry the schema version.
  if(groups.length===1)return [{name:prefix+'.json',blob:json({format,records})}]
  const batch=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
  const files=[]
  for(const [i,group] of groups.entries()){
   const data=payload(batch,i+1,groups.length,records.length,group)
   const sha256=await digest(json(data))
   const name=prefix+'-'+batch.slice(0,8)+'-'+String(i+1).padStart(3,'0')+'-of-'+groups.length+'.json'
   files.push({name,blob:json({...data,sha256})})
  }
  return files
 }
 async function decode(files){
  check(files.length,'请选择备份文件。')
  const index=new Map()
  let first
  for(const file of files){
   let data
   try{data=JSON.parse(await file.text())}catch{throw Error('无法读取 JSON，请检查文件是否完整。')}
   if(data?.format===format){
    check(files.length===1,'旧版单文件备份请一次选择一个。')
    return validList(data.records)
   }
   check(data?.format===parts,'无法识别的战报备份，请选择 RIFTBOUND 战报 JSON 文件。')
   const {batch,volume,volumes,total,records,sha256}=data
   const integer=Number.isSafeInteger
   check(typeof batch==='string'&&/^[a-f0-9]{32}$/.test(batch)&&integer(volumes)&&volumes>=2&&
    integer(volume)&&volume>0&&volume<=volumes&&integer(total)&&total>=volumes&&
    Array.isArray(records)&&records.length&&typeof sha256==='string','备份分卷信息无效。')
   first??={batch,volumes,total}
   check(first.batch===batch&&first.volumes===volumes&&first.total===total,'混入了不同批次的备份，请只选择同一组分卷。')
   check(!index.has(volume),'第 '+volume+' 卷重复，请只选择一份。')
   check(await digest(json(payload(batch,volume,volumes,total,records)))===sha256,'第 '+volume+' 卷校验失败，请重新选择原文件。')
   index.set(volume,records)
  }
  if(index.size!==first.volumes){
   let missing=1
   while(index.has(missing))missing++
   throw Error('缺少第 '+missing+' 卷。已选择 '+index.size+' / '+first.volumes+' 卷，请一次选齐。')
  }
  const rows=Array.from({length:first.volumes},(_,i)=>index.get(i+1)).flat()
  check(rows.length===first.total,'分卷总场次不符，未导入。')
  return validList(rows)
 }
 // Read the store and insert missing rows in the SAME transaction. add() does
 // not overwrite a conflicting row. Publish the new snapshot only on commit.
 function merge(db,incoming,expected){
  return new Promise((resolve,reject)=>{
   const rows=validList(incoming)
   check(rows[0].source==='hunterpie','示例战报不能合并到本机。')
   check(db,'本机存储尚不可用，请保留原备份。')
   const tx=db.transaction('records','readwrite',{durability:'strict'})
   const store=tx.objectStore('records'),read=store.getAll()
   let result,changed=false
   tx.oncomplete=()=>resolve(result)
   tx.onabort=()=>reject(Error(changed?'本机战报已有变化，未写入。请刷新页面后重新核对。':'恢复失败，未写入任何战报。请检查本机可用空间。'))
   read.onsuccess=()=>{
    try{
     const current=read.result.map(core.validate),next=plan(rows,current)
     changed=!!expected&&(next.duplicates!==expected.duplicates||next.conflicts!==expected.conflicts||
      next.added!==expected.added||next.additions.some((r,i)=>r.id!==expected.additions[i].id))
     if(changed){tx.abort();return}
     for(const row of next.additions)store.add(row)
     const total=store.count()
     total.onsuccess=()=>{
      if(total.result!==current.length+next.added){tx.abort();return}
      result={...next,all:current.concat(next.additions)}
     }
    }catch{try{tx.abort()}catch{/* The failing request already aborted the transaction. */}}
   }
  })
 }
 function matches(rows,expected){
  if(rows.length!==expected.length)return false
  const current=new Map(rows.map(r=>[r.id,core.validate(r)]))
  return expected.length===current.size&&expected.every(r=>current.has(r.id)&&same(r,current.get(r.id)))
 }
 // Refuse stale exports, including changes from another offline tab without a bus.
 async function checkSnapshot(db,expected){
  let rows
  try{
   rows=await new Promise((ok,no)=>{
    const tx=db.transaction('records'),req=tx.objectStore('records').getAll()
    tx.oncomplete=()=>ok(req.result);tx.onabort=()=>no(tx.error)
   })
  }catch{throw Error('无法核对本机战报，已停止导出。请刷新后重试。')}
  check(matches(rows,expected),'本机战报已变化。请刷新页面，重新核对数量后导出。')
 }
 // The confirmation describes a snapshot, not whatever happens to be in the
 // store by the time the user accepts it. A single deletion reads one key.
 function remove(db,id,expected,extra,update){
  return new Promise((resolve,reject)=>{
   check(db,'本机存储尚不可用。')
   const tx=db.transaction(extra?['records',extra]:'records','readwrite',{durability:'strict'})
   const store=tx.objectStore('records'),read=id?store.get(id):store.getAll()
   let stale=false
   tx.oncomplete=()=>resolve()
   tx.onabort=()=>reject(Object.assign(Error(stale?'战报已变化，未删除。请重新核对后再操作。':'删除失败，原有战报已保留。'),{stale}))
   read.onsuccess=()=>{
    try{
     const rows=id?(read.result?[read.result]:[]):read.result
     const prior=id?expected.filter(r=>r.id===id):expected
     if((id&&!prior.length)||!matches(rows,prior)){stale=true;tx.abort();return}
     if(id)store.delete(id);else store.clear()
     if(update)update(tx.objectStore(extra),prior)
    }catch{tx.abort()}
   }
  })
 }
 // Invalidate only on writes. Small cross-tab updates read changed keys from
 // IndexedDB, never report contents or credentials from the notification.
 function recordCache(){
  let map=new Map(),ordered=null
  return {
   replace(rows){map=rows instanceof Map?rows:new Map(rows.map(row=>[row.id,row]));ordered=null},
   apply(ids,rows){ids.forEach((id,i)=>rows[i]?map.set(id,rows[i]):map.delete(id));ordered=null},
   get list(){return ordered??=Object.freeze([...map.values()].sort((a,b)=>b.at-a.at))}
  }
 }
 function readChanges(store,ids){
  const patch=Array.isArray(ids)&&ids.length<=64&&ids.every(id=>typeof id==='string')
  if(!patch){
   // Chain requests inside onsuccess so every page uses one read snapshot.
   // Validate a bounded batch per event and publish only after tx.oncomplete.
   const rows=new Map(),size=512
   function page(range){
    const read=store.getAll(range,size)
    read.onsuccess=()=>{
     try{
      const batch=read.result
      for(const row of batch)rows.set(row.id,core.validate(row))
      if(batch.length===size)page(IDBKeyRange.lowerBound(batch.at(-1).id,true))
     }catch{store.transaction.abort()}
    }
   }
   page()
   return cache=>cache.replace(rows)
  }
  const reads=ids.map(id=>store.get(id))
  return cache=>{if(ids.length)cache.apply(ids,reads.map(r=>r.result&&core.validate(r.result)))}
 }
 // Offline workshop only. This is a separate database with no pairing state
 // or relay connection, even when opened alongside the official browser app.
 function localJournal(){
  let db,ready=false,status='',bus,change=()=>{}
  const cache=recordCache()
  const notify=ids=>bus?.postMessage(ids?.length<=64?ids:null)
  function load(ids){
   return new Promise((ok,no)=>{
    const tx=db.transaction('records'),apply=readChanges(tx.objectStore('records'),ids)
    tx.oncomplete=()=>{try{apply(cache);ok()}catch(e){no(e)}}
    tx.onabort=()=>no(tx.error)
   })
  }
  async function init(update){
   change=update
   try{
    db=await new Promise((ok,no)=>{
     const req=indexedDB.open('riftbound-journal-offline-v1',1)
     req.onupgradeneeded=()=>req.result.createObjectStore('records',{keyPath:'id'})
     req.onsuccess=()=>ok(req.result)
     req.onerror=()=>no(req.error)
    })
    db.onversionchange=()=>{db.close();ready=false;status='请刷新页面后再恢复。';change()}
    if(typeof BroadcastChannel==='function'){
     bus=new BroadcastChannel('rb-journal-offline-v1')
     bus.onmessage=async e=>{
      try{await initial;await load(e.data)}catch{status='读取试用库失败，请刷新后重试。'}
      change()
     }
    }
    const initial=load()
    await initial
    ready=true
   }catch{status='此浏览器暂时无法使用离线试用库，仍可预览和导出备份。'}
   change()
  }
  return {local:true,host:'',init,
   checkSnapshot:rows=>checkSnapshot(db,rows),
   get state(){return {info:{ready},status}},
   get list(){return cache.list},
   async merge(rows,expected){
    const result=await merge(db,rows,expected)
    cache.replace(result.all);notify(result.additions.map(r=>r.id));change();return result
   },
   async remove(id,expected=cache.list){
    try{await remove(db,id,expected)}
    catch(e){if(e.stale){await load();change()}throw e}
    if(id)cache.apply([id],[]);else cache.replace([])
    notify(id?[id]:null);change()
   }
  }
 }
 return {encode,decode,split,plan,merge,localJournal,checkSnapshot,same,remove,recordCache,readChanges}
})()
if(typeof module!=='undefined')module.exports=journalBackup
