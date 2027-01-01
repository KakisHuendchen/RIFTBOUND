// One event stream per page. No interval, automatic retry or periodic read.
const archiveLink=(()=>{
 const host=document.querySelector('meta[name="rb-host"]')?.content||''
 if(!host&&document.querySelector('meta[name="rb-relay"]'))return createJournalSync()
 const portable=!!document.querySelector('meta[name="rb-portable"]')
 const mobile=host.startsWith('mobile-'),admin=!!host&&!mobile
 const key=location.hash.match(/^#pair=([a-f0-9]{64})$/)?.[1]
 if(key&&mobile)history.replaceState(null,'',location.pathname)
 const headers=admin?{Authorization:'Bearer '+host}:{}
 let online=false,status='',info={},code='',epoch='',seq=0,conn,db,records=new Map()
 let change=()=>{},temporary=null,stale=false,ordered=null
 const list=()=>ordered??=Object.freeze([...records.values()].sort((a,b)=>b.at-a.at))
 const storageWarning='手机离线记录未保存完整。请检查可用空间后重新连接，以重新同步全部记录。'
 async function post(route,data){
  const res=await fetch('/api/'+route,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(data),redirect:'error'})
  const body=await res.json()
  if(!res.ok)throw Error(typeof body==='string'?body:'电脑未确认配对')
  return body
 }
 function openDB(){
  return new Promise((ok,no)=>{
   const req=indexedDB.open('rb-journal-'+host,1)
   req.onupgradeneeded=()=>{req.result.createObjectStore('records',{keyPath:'id'});req.result.createObjectStore('state')}
   req.onerror=()=>no(req.error)
   req.onsuccess=()=>{
    db=req.result
    const txn=db.transaction(['records','state'])
    const all=txn.objectStore('records').getAll(),state=txn.objectStore('state').get('cursor')
    txn.oncomplete=()=>{
     try{
      if(state.result){
       const valid=all.result.map(r=>archiveCore.validate(r))
       epoch=state.result.epoch;seq=state.result.seq
       for(const r of valid)records.set(r.id,r)
       ordered=null
      }
      ok()
     }catch(e){stale=true;no(e)}
    }
    txn.onabort=no
   }
  })
 }
 async function save(items,reset,remove,nextEpoch,nextSeq){
  // Never commit a cursor past a failed batch. Keep showing the live feed,
  // but require a complete snapshot before resuming incremental writes.
  if(mobile&&(!db||stale&&!reset)){stale=true;return}
  if(db){
   try{
    await new Promise((resolve,reject)=>{
     const t=db.transaction(['records','state'],'readwrite'),s=t.objectStore('records')
     t.oncomplete=resolve;t.onabort=reject
     try{
      if(reset)s.clear()
      if(remove)s.delete(remove)
      for(const {row} of items)s.put(row)
      t.objectStore('state').put({epoch:nextEpoch,seq:nextSeq},'cursor')
     }catch(e){t.abort();reject(e)}
    })
   }catch{stale=true;return}
  }
  epoch=nextEpoch;seq=nextSeq;stale=false
 }
 async function receive(event,data){
  if(event==='records'){
   if(Object.hasOwn(data,'temporary'))temporary=data.temporary===null?null:archiveCore.temporary(data.temporary)
   let next=data.reset?0:seq
   if(data.reset)records.clear()
   if(data.reset||data.items.length)ordered=null
   for(const {row,seq:n} of data.items){records.set(row.id,archiveCore.validate(row));next=Math.max(next,n)}
   if(data.reset||data.items.length)await save(data.items,data.reset,null,data.epoch,next)
   online=true;status=''
  }
  if(event==='ended')temporary=archiveCore.temporary(data)
  if(event==='discard')temporary=null
  if(event==='admin')info=data
  if(event==='removed'){
   ordered=null
   if(data.id)records.delete(data.id)
   else records.clear()
   await save([],!data.id,data.id,data.epoch,data.seq??(data.id?seq:0))
  }
  if(event==='revoked'){temporary=null;status='电脑已解除配对，本机保留此前记录';online=false}
  change()
 }
 async function connect(){
  if(!host||code)return
  conn?.abort()
  const c=conn=new AbortController()
  try{
   const res=await fetch('/api/events?since='+(stale?0:seq)+'&epoch='+encodeURIComponent(stale?'':epoch),{headers,signal:c.signal,redirect:'error'})
   if(!res.ok)throw Error(mobile?'请使用电脑上的二维码配对':'请重新打开本机页面')
   const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
   let rest=''
   for(;;){
    const {value,done}=await reader.read()
    if(done||c.signal.aborted)break
    const chunks=(rest+value).split('\n\n')
    rest=chunks.pop()
    for(const part of chunks){
     if(c.signal.aborted)return
     const [type,body]=part.split('\n')
     await receive(type.slice(7),JSON.parse(body.slice(6)))
    }
   }
  }catch(e){if(!c.signal.aborted)status=e instanceof TypeError?'已离线，显示本机记录':e.message}
  if(!c.signal.aborted){
   online=false;temporary=null
   if(portable&&admin)info={}
   change()
  }
 }
 async function pair(){
  code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)
  change()
  try{await post('pair',{code:key,check:code});code='';connect()}
  catch(e){code='';status=e.message;change()}
 }
 let offline=false
 async function init(update){
  change=update
  if(!host)return
  if(mobile){
   try{await openDB()}catch{status='无法使用手机离线存储'}
   change()
   if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offline=!!db;change()}).catch(()=>{})
  }
  if(mobile&&key)pair()
  else connect()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!online&&!code)connect()})
 }
 async function erase(expected=list()){
  conn?.abort();online=false
  try{
   await journalBackup.remove(db,'',expected,'state',s=>s.delete('cursor'))
   records.clear();ordered=null;temporary=null;status='已清除手机副本。'
   stale=false;epoch='';seq=0
  }catch(e){status=e.stale?'手机副本已变化，未清除。请刷新后重新核对。':'无法确认手机副本已清除。'}
  change()
 }
 return {init,connect,post,admin,mobile,host,portable,erase,get list(){return list()},
  get revision(){return {epoch,seq,count:records.size}},
  get state(){return {online,info,status:stale?[status,storageWarning].filter(Boolean).join(' '):status,code,offline:offline&&!stale,temporary}}}
})()
