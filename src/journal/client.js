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
 let change=()=>{},temporary=null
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
     if(state.result){
      epoch=state.result.epoch;seq=state.result.seq
      for(const r of all.result)records.set(r.id,archiveCore.validate(r))
     }
     ok()
    }
    txn.onabort=no
   }
  })
 }
 function save(items,reset,remove){
  if(!db)return
  const t=db.transaction(['records','state'],'readwrite'),s=t.objectStore('records')
  if(reset)s.clear()
  if(remove)s.delete(remove)
  for(const {row} of items)s.put(row)
  t.objectStore('state').put({epoch,seq},'cursor')
  t.onabort=()=>{status='手机存储空间不足，本次更改未离线保存';change()}
 }
 function receive(event,data){
  if(event==='records'){
   if(Object.hasOwn(data,'temporary'))temporary=data.temporary===null?null:archiveCore.temporary(data.temporary)
   if(data.reset){records.clear();seq=0}
   epoch=data.epoch
   for(const {row,seq:n} of data.items){records.set(row.id,archiveCore.validate(row));seq=Math.max(seq,n)}
   if(data.reset||data.items.length)save(data.items,data.reset)
   online=true;status=''
  }
  if(event==='ended')temporary=archiveCore.temporary(data)
  if(event==='discard')temporary=null
  if(event==='admin')info=data
  if(event==='removed'){
   epoch=data.epoch
   if(data.id)records.delete(data.id)
   else {records.clear();seq=0}
   save([],!data.id,data.id)
  }
  if(event==='revoked'){temporary=null;status='电脑已解除配对，本机保留此前记录';online=false}
  change()
 }
 async function connect(){
  if(!host||code)return
  conn?.abort()
  const c=conn=new AbortController()
  try{
   const res=await fetch('/api/events?since='+seq+'&epoch='+encodeURIComponent(epoch),{headers,signal:c.signal,redirect:'error'})
   if(!res.ok)throw Error(mobile?'请使用电脑上的二维码配对':'请重新打开本机页面')
   const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
   let rest=''
   for(;;){
    const {value,done}=await reader.read()
    if(done||c.signal.aborted)break
    const chunks=(rest+value).split('\n\n')
    rest=chunks.pop()
    for(const part of chunks){
     const [type,body]=part.split('\n')
     receive(type.slice(7),JSON.parse(body.slice(6)))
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
 function erase(){records.clear();temporary=null;seq=0;epoch='';save([],true);change()}
 return {init,connect,post,admin,mobile,host,portable,erase,get list(){return [...records.values()].sort((a,b)=>b.at-a.at)},get state(){return {online,info,status,code,offline,temporary}}}
})()
