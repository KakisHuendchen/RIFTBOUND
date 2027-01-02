// SPDX-License-Identifier: GPL-3.0-or-later
// Private, browser-bound view. No credential in the document or journal backup.
function createDownloadOwner({root,confirmAction}){
 const empty={mount(){},stop(){},binding:false}
 let ticket=location.hash.match(/^#rbowner=([a-f0-9]{64})$/)?.[1]
 if(location.hash.startsWith('#rbowner=')){
  try{history.replaceState(history.state,'',location.pathname+location.search)}
  catch{return empty}
 }
 const endpoint=document.querySelector('meta[name="rb-relay"]')?.content||''
 const production=location.origin==='https://jolly-oasis-9ppt.here.now'&&endpoint==='https://api.mykaki.com.cn/riftbound'
 const local=location.hostname==='127.0.0.1'&&/^http:\/\/127\.0\.0\.1:\d{1,5}(?:\/riftbound)?$/.test(endpoint)
 if(!production&&!local)return empty
 const key='riftbound-owner-downloads-07:'+endpoint
 const valid=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
 const read=()=>{
  try{const value=localStorage.getItem(key);return valid(value)?value:null}
  catch{return null}
 }
 let token=read(),stats=null,notice='',busy='',shown=false,revision=0,host,reader
 const integer=new Intl.NumberFormat('zh-CN')
 const button=(name,text,style='textBtn')=>'<button type="button" data-owner="'+name+'" class="'+style+'"'+(busy?' disabled':'')+'>'+text+'</button>'
 function render(){
  if(!host||!host.isConnected)return
  const focus=host.contains(document.activeElement)?document.activeElement.dataset.owner:null
  if(!shown||!ticket&&!token&&!notice){host.replaceChildren();return}
  const actions=ticket?button('dismiss','取消')+button('claim',busy==='claim'?'绑定中…':'绑定此浏览器','accent'):
    token?button('refresh',busy==='refresh'?'刷新中…':'刷新')+button('revoke',busy==='revoke'?'解绑中…':'解绑'):
    button('dismiss','关闭')
  let content=''
  if(ticket)content='<p>绑定后，此浏览器打开狩猎档案时会显示下载统计。原浏览器的查看权限将失效。请只在自己的设备上绑定。</p>'
  else if(stats){
   const entries=[['累计下载',stats.total],['今天',stats.today],['昨天',stats.yesterday],['近 7 天',stats.week]]
   content='<dl>'+entries.map(([name,n])=>'<div><dt>'+name+'</dt><dd>'+integer.format(n)+'</dd></div>').join('')+'</dl>'+
    '<small>从 '+stats.since+' 起按北京时间统计官网 07 安装包的完整发送次数，含重复下载。旧直链和 GitHub 不计入。</small>'
  }
  host.innerHTML='<section class="jrBlock jrOwnerPanel" aria-label="站主下载统计"><div class="jrOwnerBar"><h3>官网下载 <small>仅站主可见</small></h3><div>'+actions+'</div></div>'+
   '<div aria-live="polite" aria-atomic="true">'+content+(notice?'<p>'+notice+'</p>':'')+'</div></section>'
  for(const el of host.querySelectorAll('button[data-owner]'))el.onclick=()=>action(el.dataset.owner)
  if(focus&&!busy)host.querySelector('[data-owner="'+focus+'"]')?.focus({preventScroll:true})
 }
 // POST and DELETE are not retried automatically, including after an interrupted
 // response. A dialog close only cancels the read, never a pending revocation.
 async function request(method,secret,signal){
  const path=method==='POST'?'claim':'stats'
  const res=await fetch(endpoint+'/v1/owner/'+path,{method,headers:{Authorization:'Bearer '+secret},
   credentials:'omit',cache:'no-store',mode:'cors',redirect:'error',referrerPolicy:'no-referrer',
   signal:signal||(typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined)})
  if(res.status===401)return null
  if(!res.ok)throw Error()
  const value=await res.json()
  if(!value||typeof value!=='object')throw Error()
  return value
 }
 function forget(){
  const old=token
  token=null;stats=null
  try{if(read()===old)localStorage.removeItem(key)}catch{}
 }
 async function refresh(){
  if(!token||busy||ticket||!shown)return
  const id=++revision
  busy='refresh';notice='';reader=new AbortController()
  const cancel=reader
  const timeout=setTimeout(()=>cancel.abort(),15000)
  render()
  try{
   const data=await request('GET',token,reader.signal)
   if(id!==revision)return
   if(!data){forget();notice='此浏览器的查看权限已失效。请使用新的站主入口重新绑定。';return}
   if(data.version!=='07'||!/^\d{4}-\d{2}-\d{2}$/.test(data.since)||typeof data.since!=='string'||
    ![data.total,data.today,data.yesterday,data.week].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error()
   stats=data
  }catch{
   if(id===revision)notice=stats?'刷新失败，显示上一次读取的数据。':'暂时无法读取统计，稍后可手动刷新。'
  }finally{
   clearTimeout(timeout)
   if(id===revision){busy='';reader=null;render()}
  }
 }
 async function action(name){
  if(busy)return
  if(name==='refresh')return refresh()
  if(name==='dismiss'){
   ticket=null;notice='';render()
   if(token&&!stats)return refresh()
   return
  }
  if(name==='revoke'){
   const current=token
   if(!current||!await confirmAction('解绑后，这个浏览器将无法再查看下载统计。战报、HunterPie 配对和已有统计均会保留。','确认解绑')||
      token!==current||!shown||busy)return
  }else if(name!=='claim'||!ticket)return
  const id=++revision
  busy=name;notice='';render()
  try{
   if(name==='claim'){
    // Check storage before spending a one-time credential.
    try{localStorage.setItem(key+'.probe','1');localStorage.removeItem(key+'.probe')}
    catch{notice='此浏览器无法保存授权。请允许网站使用本地存储后重试。';return}
    const data=await request('POST',ticket)
    if(id!==revision)return
    if(!data){ticket=null;notice='入口已使用或已失效，请使用新的站主入口。';return}
    if(!valid(data.token))throw Error()
    ticket=null;stats=null;token=data.token
    try{localStorage.setItem(key,token)}
    catch{notice='授权未能保存，请解绑后更换浏览器重新绑定。';return}
   }else{
    const data=await request('DELETE',token)
    if(id!==revision)return
    if(data&&data.ok!==true)throw Error()
    forget();notice='已解除此浏览器的统计查看权限。'
   }
  }catch{
   if(id===revision)notice=name==='claim'?'未能确认绑定，检查网络后重试。':'未能确认解绑，检查网络后重试。'
  }finally{
   if(id===revision){
    busy=''
    if(name==='claim'&&token&&!notice&&shown)refresh()
    else render()
   }
  }
 }
 function stop(){
  shown=false;stats=null;notice=''
  if(busy==='refresh'){revision++;reader?.abort();reader=null;busy=''}
  host?.replaceChildren();host=null
 }
 function mount(){
  const next=root.querySelector('#jrOwner')
  if(!next||!root.open)return
  const first=!shown
  shown=true
  if(first&&!busy)token=read()
  if(host!==next||first){host=next;render()}
  if(first&&token&&!ticket)refresh()
 }
 window.addEventListener('storage',event=>{
  if(event.key!==key&&event.key!==null)return
  const current=read()
  if(current===token)return
  revision++;reader?.abort();reader=null;busy=''
  token=current;stats=null;notice=''
  render()
 })
 return {mount,stop,binding:!!ticket}
}
