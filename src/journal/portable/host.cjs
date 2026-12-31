// SPDX-License-Identifier: GPL-3.0-or-later
// Shipped next to journal/. The launcher owns both pipes and the host lifetime.
'use strict'
const path=require('node:path'),readline=require('node:readline')
const {hub}=require('./journal/server.cjs')

function serve(port=48672){
 let app,input,closed=false
 const respond=message=>process.stdout.write(JSON.stringify(message)+'\n')
 function stop(message){
  if(closed)return
  closed=true
  input?.close();process.stdin.destroy()
  try{app?.close()}finally{
   if(message){
    process.exitCode=1
    if(!process.stdout.destroyed)respond({state:'error',message})
   }
  }
 }
 process.stdout.once('error',()=>stop())
 process.stdin.once('error',()=>stop())
 for(const event of ['SIGINT','SIGTERM','SIGBREAK'])process.once(event,()=>stop())
 try{
  const dir=path.join(process.env.LOCALAPPDATA,'RIFTBOUND-Journal')
  app=hub({dir,portable:true,web:path.join(__dirname,'journal/web'),sessionPath:path.join(dir,'hunterpie-session.json')})
  app.server.once('error',e=>stop(e.code==='EADDRINUSE'
   ?'本机端口已被占用。请先退出正在运行的 RIFTBOUND 或旧版档案，再试一次。'
   :'无法启动本机战报网页，请检查本机网络权限。'))
  app.server.listen(port,'127.0.0.1',()=>{
   if(closed)return
   let paired
   try{paired=app.preparePortable()}
   catch{return stop('无法读取配对状态或写入本机接收凭证。请检查本地数据目录权限。')}
   input=readline.createInterface({input:process.stdin,terminal:false,crlfDelay:Infinity})
   input.once('close',()=>stop())
   input.on('line',line=>{
    if(closed)return
    let command
    try{command=JSON.parse(line.trim())}
    catch{return stop('无法识别启动器指令。')}
    if(command?.stop===true)return stop()
    if(paired||typeof command?.code!=='string')return stop('启动器配对状态不一致，请重新启动。')
    try{
     paired=app.confirmPortable(command.code)
     respond(paired?{state:'paired'}:{state:'retry',message:'配对码不匹配，请输入本机网页当前显示的六位数字。'})
    }catch{stop('无法保存本机配对。请检查本地数据目录权限。')}
   })
   respond({state:'ready',paired})
  })
 }catch{stop('无法打开本地狩猎档案。请确认当前 Windows 用户可以读写本地应用数据。')}
}

if(require.main===module)serve()
module.exports={serve}
