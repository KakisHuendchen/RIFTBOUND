// SPDX-License-Identifier: GPL-3.0-or-later
// 07 official site. Desktop writes only at quest end. The site reads on navigation,
// foreground or an explicit reconnect. Only the visible journal keeps an event stream.
function createJournalSync(){
 const endpoint=document.querySelector('meta[name="rb-relay"]').content
 const url=new URL(endpoint)
 if(url.origin+url.pathname.replace(/\/$/,'')!==endpoint||
    url.protocol!=='https:'&&!(url.hostname==='127.0.0.1'&&location.hostname==='127.0.0.1'))throw Error('战报服务地址无效')
 let ticket=location.hash.match(/^#rbpair=([0-9a-f]{64})$/)?.[1]
 if(ticket)history.replaceState(history.state,'',location.pathname+location.search)
 const pairing=!!ticket
 let db,cred,temporary=null,change=()=>{},bus,controller,online=false,active=false,ready=false,status='',conflicts=[]
 const cache=journalBackup.recordCache()
 const error=message=>Object.assign(new Error(message),{public:true})
 const message=e=>e.public?e.message:'未能连接中转，已保存在此浏览器的战报仍可查看。'
 const pairKey='pair:'+endpoint
 // Keep only deleted IDs for the lifetime of this pairing. They also cover
 // another tab's delayed stream after a successful acknowledgement.
 const deleted=id=>['deleted',endpoint,id]
 const deletedKeys=()=>IDBKeyRange.bound(['deleted',endpoint],['deleted',endpoint,[]])
 const copies=id=>['conflicts',id]
 const copyKeys=()=>IDBKeyRange.bound(['conflicts'],['conflicts',[]])
 const openDB=()=>new Promise((ok,no)=>{
  const r=indexedDB.open('riftbound-personal-07',1)
  r.onupgradeneeded=()=>{r.result.createObjectStore('records',{keyPath:'id'});r.result.createObjectStore('settings')}
  r.onerror=()=>no(r.error)
  r.onblocked=()=>no(error('请关闭旧版狩猎档案后刷新。'))
  r.onsuccess=()=>{db=r.result;db.onversionchange=()=>db.close();ok()}
 })
 // Never acknowledge on request.onsuccess. Only a *committed* transaction
 // indicates that the records are on this device, including after a quota error.
 function transaction(write,fn){
  return new Promise((ok,no)=>{
   const t=db.transaction(['records','settings'],write?'readwrite':'readonly',write?{durability:'strict'}:{})
   t.onabort=()=>no(error('写入本地失败，尚未确认收取。请检查浏览器存储空间后重新连接。'))
   let done
   t.oncomplete=()=>{try{ok(done?.())}catch(e){no(e)}}
   try{done=fn(t.objectStore('records'),t.objectStore('settings'),t)}
   catch(e){t.abort();no(e)}
  })
 }
 async function load(ids){
  const [apply,auth,extra]=await transaction(false,(rows,state)=>{
   const patch=journalBackup.readChanges(rows,ids),b=state.get(pairKey),c=state.getAll(copyKeys())
   return ()=>[patch,b.result,c.result.flat().map(archiveCore.validate)]
  })
  apply(cache)
  cred=auth
  conflicts=extra
 }
 async function request(action,data,key,signal,method='POST'){
  const stream=method==='GET'
  const headers=key?{Authorization:'Bearer '+key}:{}
  if(data)headers['Content-Type']='application/json'
  const res=await fetch(endpoint+'/v1/'+action,{method,headers,body:data?JSON.stringify(data):undefined,
   signal:signal||(typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined),cache:'no-store',
   mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  if(res.status===401){
   // A proxy login page must not discard the only key to an unread archive.
   const body=await res.json().catch(()=>null)
   if(body?.ok!==false)throw error('连接未获授权，已保留配对。请检查网络后重试。')
   throw Object.assign(error('配对已失效。请从 HunterPie 重新配对。'),{expired:true})
  }
  if(res.status===409)throw error('这个配对链接已使用。请从 HunterPie 重新发起配对。')
  if(res.status===429)throw error('当前连接过多，请稍后重新连接。')
  if(!res.ok)throw error('同步服务暂不可用，请稍后重新连接。')
  return stream?res:await res.json()
 }
 const stop=()=>{controller?.abort();controller=null;online=false}
 const notify=(ids=[])=>bus?.postMessage(ids?.length<=64?ids:null)
 async function forget(key,text){
  if(!key||cred?.reader!==key)return
  stop()
  await transaction(true,(_,state)=>{
   const check=state.get(pairKey)
   check.onsuccess=()=>{
    if(check.result?.reader===key){state.delete(pairKey);state.delete(deletedKeys())}
   }
  })
  if(cred?.reader!==key)return
  cred=null;temporary=null;status=text;change();notify()
 }
 function beginRevoke(pendingOnly=false){
  const reader=cred?.reader
  return async()=>{
   if(!reader||reader!==cred?.reader)throw error('配对状态已更改，请重新核对。')
   return revoke(pendingOnly)
  }
 }
 async function revoke(pendingOnly=false){
  if(!cred)return
  const key=cred.reader,cancel=pendingOnly||!!cred.code
  const saved=await transaction(false,(_,state)=>{
   const current=state.get(pairKey)
   return ()=>current.result?.reader
  })
  if(saved!==key||cred?.reader!==key)throw error('配对状态已更改，请重新核对。')
  try{await request(cancel?'pending':'pair',null,key,null,'DELETE')}
  catch(e){
   if(!e.expired)throw error(cancel?'未取消配对码。电脑可能已确认，请重新打开档案核对。':'未能确认服务器解除配对，请联网后重试。')
  }
  await forget(key,cancel?'已取消配对码。如需配对，请从 HunterPie 获取新码。':'配对已解除。已保存的本地战报会保留。')
 }
 async function startPair(){
  const reader=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
  const data=await request('pair',{ticket,reader})
  if(!/^[0-9]{6}$/.test(data.code)||!Number.isSafeInteger(data.expires))throw error('配对响应无效。')
  const auth={reader,code:data.code,expires:data.expires}
  try{
   await transaction(true,(_,state)=>{state.add(auth,pairKey);state.delete(deletedKeys())})
  }catch(e){
   await request('pending',null,reader,null,'DELETE').catch(()=>{})
   throw error('未能保存配对，请检查存储空间或其他标签页。')
  }
  cred=auth;ticket=null;status='';change();notify()
 }
 async function receive(data,key,signal){
  if(!Array.isArray(data.items)||typeof data.paired!=='boolean')throw error('收到无效战报，不会确认收取。')
  online=true
  if(!data.paired){
   if(ticket)status='本浏览器已有待确认的配对码。请在原窗口确认，或先取消旧码，再从 HunterPie 获取新码。'
   change();return
  }
  const reports=data.items.map(r=>{
   const row=r.result==='success'?archiveCore.validate(r):archiveCore.temporary(r)
   if(row.source!=='hunterpie'&&!(row.source==null&&row.result!=='success'))throw error('不接受示例数据。')
   return row
  })
  const first=!!cred?.code
  if(first||reports.length){
   const success=reports.filter(r=>r.result==='success'),ids=success.map(r=>r.id)
   if(new Set(ids).size!==ids.length)throw error('收到重复编号，未确认收取。')
   const stored=[]
   let conflict=false
   try{
    await transaction(true,(rows,state,tx)=>{
     const check=state.get(pairKey)
     check.onsuccess=()=>{
      if(check.result?.reader!==key){tx.abort();return}
      if(first)state.put({reader:key},pairKey)
      success.forEach((row,i)=>{
       const gone=state.get(deleted(row.id)),read=rows.get(row.id)
       read.onsuccess=()=>{
        const old=read.result&&archiveCore.validate(read.result)
        stored[i]=old
        // An explicit restore can put the ID back in the regular archive.
        // Compare it again unless the user discarded the incoming copy.
        if(gone.result&&(!old||gone.result==='copy'))return
        if(!old){rows.put(row);stored[i]=row;return}
        if(journalBackup.same(old,row))return
        // A different report with this ID may have arrived via a backup.
        // Preserve both before ACK, without counting the hunt twice.
        const name=copies(row.id),prior=state.get(name)
        prior.onsuccess=()=>{
         const list=prior.result||[]
         if(!list.some(r=>journalBackup.same(r,row)))state.put([...list,row],name)
         conflict=true
        }
       }
      })
     }
    })
   }catch{throw error('本地保存失败，服务器还没有删除战报。请检查可用空间，再重新连接。')}
   cache.apply(ids,stored)
   notify(ids)
   if(conflict)await load([])
   if(signal.aborted||cred?.reader!==key){change();return}
   cred={reader:key}
   for(const r of reports)temporary=r.result==='success'?null:r
  }
  status=ticket?'已保留原有配对。要连接另一份 HunterPie，请先收取战报并在「数据与设备」解除配对。':''
  change()
  if(reports.length){
   try{await request('ack',{ids:reports.map(r=>r.id)},key)}
   catch(e){if(e.expired)throw e;throw error('本地已接收，服务器尚未确认删除。重新连接会自动去重。')}
  }
 }
 async function connect(){
  if(!ready||!cred||controller)return
  const key=cred.reader,c=controller=new AbortController()
  status='';change()
  try{
   const res=await request('events',null,key,c.signal,'GET')
   const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
   let rest=''
   for(;;){
    const {value,done}=await reader.read()
    if(c.signal.aborted)return
    if(done)throw error('连接已断开，重新打开档案即可同步。')
    const chunks=(rest+value).split('\n\n')
    rest=chunks.pop()
    if(rest.length>3*1024*1024)throw error('战报数据过大，未收取。')
    for(const part of chunks){
     if(c.signal.aborted)return
     const [event,body]=part.split('\n')
     if(event==='event: revoked'){await forget(key,'配对已取消或过期，已保存的战报会保留。');return}
     if(event!=='event: records')continue
     const data=JSON.parse(body.slice(6))
     await receive(data,key,c.signal)
     if(data.paired&&!data.more&&(!active||document.hidden))return
    }
   }
  }catch(e){
   if(c.signal.aborted)return
   if(e.expired)await forget(key,e.message)
   else status=message(e)
  }finally{if(controller===c){stop();change()}}
 }
 async function init(update){
  change=update
  try{
   await openDB()
   // Listen before reading. A change arriving during the first snapshot
   // must apply after that snapshot, never expose a partial archive.
   if(typeof BroadcastChannel==='function'){
    bus=new BroadcastChannel('rb-sync-07')
    bus.onmessage=async event=>{
     try{
      await initial
      const key=cred?.reader
      await load(event.data)
      if(key!==cred?.reader){stop();temporary=null;status='';if(active)connect()}
      if(temporary&&cache.list[0]?.at>=temporary.at)temporary=null
      change()
     }catch{status='本地记录读取失败，请刷新后再试。';change()}
    }
   }
   const initial=load()
   await initial
   ready=true
   // A saved code can outlive the browser tab that displayed it. The desktop
   // may have claimed it and uploaded reports since then. Check via the stream.
   if(ticket&&!cred)await startPair()
   change();connect()
   window.addEventListener('pagehide',stop)
   window.addEventListener('pageshow',e=>{if(e.persisted)connect()})
   window.addEventListener('online',()=>connect())
   document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)connect()
    else if(!cred?.code&&online)stop()
   })
  }catch(e){status=e.public?e.message:ready?message(e):'浏览器本地存储不可用，请允许网站存储后重试。';change()}
 }
 async function remove(id,expected=cache.list){
  try{
   await journalBackup.remove(db,id,expected,'settings',(state,rows)=>{
    const auth=state.get(pairKey)
    auth.onsuccess=()=>{
     if(auth.result?.reader)for(const r of rows)state.put(true,deleted(r.id))
    }
   })
  }catch(e){if(e.stale){await load();change()}throw e}
  if(id)cache.apply([id],[]);else cache.replace([])
  change();notify(id?[id]:null)
 }
 async function discardCopy(row){
  if(!row)throw error('副本已变化，请重新核对。')
  try{
   await transaction(true,(_,state)=>{
    const name=copies(row.id),auth=state.get(pairKey),prior=state.get(name)
    prior.onsuccess=()=>{
     const list=(prior.result||[]).filter(r=>!journalBackup.same(r,row))
     if(list.length)state.put(list,name);else state.delete(name)
     if(auth.result?.reader)state.put('copy',deleted(row.id))
    }
   })
  }catch{throw error('副本删除失败，原数据已保留。')}
  notify();await load([]);change()
 }
 async function merge(rows,expected){
  if(!ready)throw Error('本机档案尚未就绪，请稍后再试。')
  const result=await journalBackup.merge(db,rows,expected)
  cache.replace(result.all)
  change();notify(result.additions.map(r=>r.id))
  return result
 }
 return {cloud:true,host:'',admin:false,mobile:false,portable:false,init,connect,beginRevoke,revoke,remove,merge,pairing,discardCopy,
  checkSnapshot:rows=>journalBackup.checkSnapshot(db,rows),
  focus(value){active=value;if(value)connect();else if(!cred?.code)stop()},
  get list(){return cache.list},
  get conflicts(){return conflicts},
  get state(){return {online,status,temporary,code:cred?.code||'',info:{paired:!!cred&&!cred.code,ready,starting:pairing&&!ready}}}}
}
