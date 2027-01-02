// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const http=require('node:http'),https=require('node:https'),crypto=require('node:crypto')
const {DatabaseSync}=require('node:sqlite')
const {validate,temporary,curveExample,examples}=require('./archive.js')
const token=()=>crypto.randomBytes(32).toString('hex')
const digest=s=>crypto.createHash('sha256').update(s).digest('hex')
const privateIP=ip=>/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(ip)
function addresses(){
 return Object.entries(os.networkInterfaces()).flatMap(([name,ls])=>ls.filter(x=>x.family==='IPv4'&&!x.internal&&privateIP(x.address)&&!/^utun|^veth|^docker/.test(name)).map(x=>x.address))
}
function qr(url){
 const QR=require(fs.existsSync(path.join(__dirname,'QRCode'))?'./QRCode':'../../vendor/qr')
 const q=new QR(-1,0)
 q.addData(url);q.make()
 const n=q.getModuleCount(),v=n+8
 let d=''
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+='M'+(4+x)+' '+(4+y)+'h1v1h-1z'
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+v+' '+v+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+d+'"/></svg>'
}
function hub({dir,web,mode='hunterpie',sessionPath=path.join(dir,'session.json'),syncIssue='',instanceId='',portable=false}){
 fs.mkdirSync(dir,{recursive:true,mode:0o700})
 const db=new DatabaseSync(path.join(dir,mode+'.sqlite'))
 db.exec(`PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS hunts(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,raw TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY,keyhash TEXT UNIQUE NOT NULL,at INTEGER);
 CREATE TABLE IF NOT EXISTS meta(epoch TEXT);
 INSERT INTO meta SELECT hex(randomblob(16)) WHERE NOT EXISTS(SELECT 1 FROM meta);`)
 const epoch=()=>db.prepare('SELECT epoch FROM meta').get().epoch
 const latestSeq=()=>db.prepare('SELECT coalesce(max(seq),0) AS n FROM hunts').get().n
 const matches=rev=>rev?.epoch===epoch()&&rev.seq===latestSeq()&&rev.count===db.prepare('SELECT count(*) AS n FROM hunts').get().n
 const insert=db.prepare('INSERT OR IGNORE INTO hunts(id,raw) VALUES(?,?)')
 const changes=db.prepare('SELECT seq,raw FROM hunts WHERE seq>? ORDER BY seq')
 const endings=new Set()
 // One volatile slot for a page opened after the hunt. Never pass it to writeRows.
 let latestEnd=null
 const clients=new Map(),read=token()
 let upload=token()
 let pending=null,lan=null,lanInfo=null,invite=null,enabled=false,closed=false
 let localCode=null,misses=0
 const send=(res,event,data)=>res.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n')
 const emit=(event,value,admin=false)=>{for(const [res,id] of clients)if(!admin||id==='admin')send(res,event,value)}
 // Only local authenticated event streams receive this object. Mobile clients
 // receive records, never the portable launcher's one-time code.
 const state=()=>({mode,enabled,syncIssue,addresses:addresses(),lan:lanInfo,pending:pending&&pending.code,devices:db.prepare('SELECT id,at FROM devices ORDER BY at DESC').all(),...(portable?{localCode}:{})})
 const update=()=>emit('admin',state(),true)
 function clearEnd(){
  if(!latestEnd)return
  latestEnd=null;emit('discard',{})
 }
 function stopIngest(){
  enabled=false;clearEnd();endings.clear()
  try{if(JSON.parse(fs.readFileSync(sessionPath)).upload===upload)fs.unlinkSync(sessionPath)}catch{}
 }
 function enableIngest(){
  if(enabled)return
  upload=token()
  fs.mkdirSync(path.dirname(sessionPath),{recursive:true,mode:0o700})
  const temp=sessionPath+'.'+token()+'.tmp'
  try{
   fs.writeFileSync(temp,JSON.stringify({port:server.address().port,upload}),{mode:0o600,flag:'wx'})
   fs.renameSync(temp,sessionPath)
  }finally{fs.rmSync(temp,{force:true})}
  enabled=true
 }
 // Called by the portable parent process only, after acquiring the listening
 // socket. A duplicate launch never changes the active session or consent.
 function preparePortable(){
  if(!portable||mode!=='hunterpie'||!server.listening||syncIssue)throw Error('无法启动本机接收')
  db.exec('CREATE TABLE IF NOT EXISTS portable_consent(id INTEGER PRIMARY KEY CHECK(id=1))')
  if(db.prepare('SELECT id FROM portable_consent WHERE id=1').get())enableIngest()
  else{
   // A crashed host may have left an expired upload credential.
   fs.rmSync(sessionPath,{force:true})
   localCode=String(crypto.randomInt(100000,1000000))
  }
  return enabled
 }
 function confirmPortable(code){
  if(!portable||!localCode||enabled||syncIssue||closed)throw Error('当前没有等待确认的本机配对')
  if(code!==localCode){
   if(++misses>=5){
    misses=0;localCode=String(crypto.randomInt(100000,1000000));update()
   }
   return false
  }
  enableIngest()
  try{db.exec('INSERT OR IGNORE INTO portable_consent(id) VALUES(1)')}
  catch(e){stopIngest();throw e}
  localCode=null;update()
  return true
 }
 function pairEnd(ok){
  if(!pending)return
  const p=pending;pending=null;clearTimeout(p.timeout)
  if(ok){
   const secret=token()
   db.prepare('INSERT INTO devices VALUES (?,?,?)').run(p.id,digest(secret),Date.now())
   p.res.setHeader('Set-Cookie','__Host-rb-'+mode+'='+secret+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=31536000')
  }
  p.reply(ok?200:403,{ok});update()
 }
 function stopLan(){
  pairEnd(false);invite=null
  for(const [res,id] of clients)if(id!=='admin')res.end()
  lan?.close();lan?.closeAllConnections();lan=null;lanInfo=null
 }
 async function startLan(ip,port=(mode==='demo'?48674:48673),tls){
  if(lan)return
  if(!tls){if(!addresses().includes(ip))throw Error('局域网地址无效')
   tls=require('./tls.cjs')(dir,ip)}
  const cert=new crypto.X509Certificate(tls.cert)
  const server=https.createServer({...tls,minVersion:'TLSv1.2'},handle(false))
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,ip,resolve)})
  if(closed){server.close();server.closeAllConnections();throw Error('服务已关闭')}
  lan=server
  lanInfo={url:'https://'+ip+':'+server.address().port,fp:cert.fingerprint256}
 }
 function writeRows(rows,settlement=false,revision){
  const added=[]
  db.exec('BEGIN IMMEDIATE')
  try{
   if(revision!==undefined&&!matches(revision)){db.exec('ROLLBACK');return null}
   for(const raw of rows){
    const row=validate(raw)
    if(row.source!==mode)throw Error('来源不符')
    const result=insert.run(row.id,JSON.stringify(row))
    if(result.changes)added.push({seq:result.lastInsertRowid,row})
   }
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  if(added.length){
   if(settlement)latestEnd=null
   emit('records',{epoch:epoch(),items:added,...(settlement?{temporary:null}:{})})
  }
  return added.length
 }
 function handle(local){return async(req,res)=>{
  const authority=req.socket.localAddress+':'+req.socket.localPort
  const origin=(local?'http://':'https://')+authority
  const route=req.url.split('?')[0]
  const reply=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(data))}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
  try{
   if(req.headers.host!==authority||req.headers.origin&&req.headers.origin!==origin||!local&&!privateIP(req.socket.remoteAddress)&&req.socket.remoteAddress!=='127.0.0.1')return reply(403,'拒绝访问')
   if(req.headers['sec-fetch-site']==='cross-site'&&route!=='/')return reply(403,'来源不符')
   // A second launcher only needs to identify the personal loopback instance.
   // Never expose an upload key, admin token, port redirect or report here.
   if(local&&mode==='hunterpie'&&instanceId&&req.method==='HEAD'&&route==='/api/instance'&&!req.headers.origin&&!req.headers['sec-fetch-site']){
    res.writeHead(204,{'X-Riftbound-Instance':instanceId,'X-Riftbound-Mode':syncIssue?'web':'play'})
    return res.end()
   }
   const get=req.method==='GET'
   if(get&&!route.startsWith('/api/')){
    const file=route==='/'?'index.html':route.slice(1)
    if(!/^(?:index\.html|(?:lab|thumbs|shared|studio|scan|sw)\.js|m\d\d\.webp|quest-icons\.webp|look-\d+\.jpg)$/.test(file))return reply(404,'未找到')
    let data=fs.readFileSync(path.join(web,file))
    if(file==='index.html')data=data.toString().replace('</head>','<meta name="rb-host" content="'+(local?read:'mobile-'+mode)+'">'+(portable?'<meta name="rb-portable" content="06">':'')+'</head>')
    res.writeHead(200,{'Content-Type':{'.html':'text/html;charset=utf-8','.js':'text/javascript','.webp':'image/webp','.jpg':'image/jpeg'}[path.extname(file)]})
    return res.end(data)
   }
   if(!get&&req.method!=='POST')return reply(405,'方法不支持')
   const bearer=req.headers.authorization
   const admin=local&&bearer==='Bearer '+read
   const key=!local&&req.headers.cookie?.split('; ').find(k=>k.startsWith('__Host-rb-'+mode+'='))?.split('=')[1]
   const id=admin?'admin':key&&db.prepare('SELECT id FROM devices WHERE keyhash=?').get(digest(key))?.id
   if(get&&route==='/api/events'&&id){
    const params=new URL(req.url,origin).searchParams
    const since=Number(params.get('since')),version=epoch()
    const reset=params.get('epoch')!==version||!Number.isSafeInteger(since)||since<0
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'})
    res.socket.setTimeout(0)
    clients.set(res,id);res.once('close',()=>clients.delete(res))
    send(res,'records',{epoch:version,reset,temporary:latestEnd,items:changes.all(reset?0:since).map(x=>({seq:x.seq,row:JSON.parse(x.raw)}))})
    if(admin)send(res,'admin',state())
    return
   }
   const ingest=local&&route==='/api/finish'&&enabled&&bearer==='Bearer '+upload
   const pairing=!local&&route==='/api/pair'
   if(get||!admin&&!ingest&&!pairing)return reply(403,'未授权')
   if(!req.headers['content-type']?.startsWith('application/json'))return reply(415,'需要 JSON')
   let size=0;const parts=[]
   for await(const b of req){
    size+=b.length
    if(size>(admin&&route==='/api/import'?67108864:1048576))return reply(413,'文件过大')
    parts.push(b)
   }
   const data=JSON.parse(Buffer.concat(parts).toString())
   if(pairing){
    if(!invite||Date.now()>invite.until||invite.code!==data.code||pending)return reply(403,'配对码已失效')
    invite=null
    const code=data.check;if(typeof code!=='string'||!/^[0-9]{6}$/.test(code))throw Error()
    const p=pending={res,reply,id:token().slice(0,16),code,timeout:setTimeout(()=>pairEnd(false),90000)}
    res.once('close',()=>{if(pending===p){clearTimeout(p.timeout);pending=null;update()}})
    update()
    return
   }
   if(ingest&&(!enabled||bearer!=='Bearer '+upload))return reply(403,'本机接收已停止')
   if(ingest&&['failed','abandoned'].includes(data.result)){
    const report=temporary(data)
    if(report.source&&report.source!==mode)throw Error('来源不符')
    if(!endings.has(report.id)){
     if(endings.size>=512)endings.delete(endings.values().next().value)
     endings.add(report.id);latestEnd=report;emit('ended',report)
    }
    return reply(200,{added:0})
   }
   if(ingest)return reply(200,{added:writeRows([data],true)})
   if(!admin)return reply(403,'未授权')
   switch(route){
    case '/api/enable':
     if(portable){
      if(data.accept!==false||!enabled)return reply(409,'请在 RIFTBOUND 启动器中完成本机配对')
      db.exec('DELETE FROM portable_consent')
      stopIngest()
      break
     }
     if(data.accept===true){
      if(syncIssue)return reply(409,syncIssue)
      enableIngest()
     }else stopIngest()
     break
    case '/api/samples':
     if(mode!=='demo')return reply(403,'个人库禁用示例')
     return reply(200,{added:writeRows(examples())})
    case '/api/demo':
     if(mode!=='demo')return reply(403,'正式库禁用示例')
     return reply(200,{added:writeRows([curveExample(crypto.randomInt(1000),data.target,data.weapon)])})
    case '/api/import':{
     if(data.format!=='riftbound-2'||!Array.isArray(data.records))throw Error()
     const added=writeRows(data.records,false,data.revision)
     return added===null?reply(409,'战报已变化，未导入。请重新核对。'):reply(200,{added})
    }
    case '/api/delete':
     // A mobile copy must never reconnect with an old cursor after a delete.
     db.exec('BEGIN IMMEDIATE')
     try{
      if(!matches(data.revision)){
       db.exec('ROLLBACK')
       return reply(409,'战报已变化，未删除。请重新核对后再操作。')
      }
      if(data.all===true)db.exec('DELETE FROM hunts')
      else if(!db.prepare('DELETE FROM hunts WHERE id=?').run(data.id).changes)throw Error()
      db.exec('UPDATE meta SET epoch=hex(randomblob(16));COMMIT')
     }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
     if(data.all===true)clearEnd()
     emit('removed',{epoch:epoch(),seq:latestSeq(),id:data.all===true?null:data.id})
     break
    case '/api/lan':
     if(data.start){try{await startLan(data.ip)}catch{return reply(400,'无法启用局域网，请检查 OpenSSL、证书和局域网端口')}}
     else stopLan()
     break
    case '/api/invite':{
     if(!lanInfo||pending)return reply(409,'请先开启局域网或处理已有请求')
     invite={code:token(),until:Date.now()+120000}
     const url=lanInfo.url+'/#pair='+invite.code
     return reply(200,{qr:qr(url),url,until:invite.until})
    }
    case '/api/approve':
     if(!pending||pending.code!==data.code)return reply(409,'请求已失效')
     pairEnd(data.allow===true);break
    case '/api/revoke':
     db.prepare('DELETE FROM devices WHERE id=?').run(data.id)
     for(const [r,k] of clients)if(k===data.id){send(r,'revoked',{});r.end()}
     break
    default:return reply(404,'未找到')
   }
   update();reply(200,{ok:true})
  }catch{if(!res.headersSent)reply(400,'数据无效、来源不符或本机写入失败');else res.destroy()}
 }}
 const server=http.createServer(handle(true))
 function blockSync(reason){syncIssue=reason;stopIngest();update()}
 return {server,startLan,writeRows,state,blockSync,preparePortable,confirmPortable,close(){
  if(closed)return
  closed=true;localCode=null;stopIngest();stopLan()
  for(const res of clients.keys())res.end()
  server.close();server.closeAllConnections();db.close()
 }}
}
module.exports={hub,qr,addresses}
if(require.main===module){
 process.umask(0o077)
 const dir=path.join(process.env.LOCALAPPDATA||os.homedir(),'RIFTBOUND-Journal')
 const mode=process.argv.includes('--demo')?'demo':'hunterpie'
 const app=hub({dir,web:path.join(__dirname,'web'),mode,sessionPath:path.join(dir,mode+'-session.json')})
 app.server.listen(48672,'127.0.0.1',()=>{
  const url='http://127.0.0.1:48672/?hunts'
  console.log(mode==='demo'?'模拟库':'个人库',url,'\n按 Ctrl+C 停止。局域网默认关闭。')
  if(process.argv.includes('--open')){
   const mac=process.platform==='darwin'
   require('node:child_process').execFile(mac?'open':'explorer.exe',[url])
  }
 })
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{app.close();process.exit()})
}
