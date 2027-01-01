// Exercise the real C# uploader with a fresh, loopback-only Node relay.
// The Mac test substitutes only the DPAPI transform, the browser, and network fault injection.
const {createRelay}=require('../relay07/server.cjs')
const {mkdtempSync,writeFileSync,copyFileSync,rmSync}=require('node:fs')
const path=require('node:path')
const {once}=require('node:events')
const {spawn}=require('node:child_process')

async function test(){
 const dir=mkdtempSync(path.join(process.argv[2],'client-test-'))
 let app
 try {
  app=createRelay({dir:path.join(dir,'relay'),origin:'https://127.0.0.1'})
  app.server.listen(0,'127.0.0.1')
  await once(app.server,'listening')
  const base='http://127.0.0.1:'+app.server.address().port
  copyFileSync(path.join(__dirname,'Relay07.cs'),path.join(dir,'Relay07.cs'))
  writeFileSync(path.join(dir,'Check.csproj'),'<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><Nullable>enable</Nullable></PropertyGroup></Project>')
  copyFileSync(path.join(__dirname,'Check.cs'),path.join(dir,'Check.cs'))
  const child=spawn('dotnet',['run','-p:UseSharedCompilation=false','-p:NuGetAudit=false','--',base,dir],{stdio:'inherit',cwd:dir})
  const [status]=await once(child,'exit')
  if(status!==0)throw Error('Cross-platform client check failed')
 } finally {
  app?.close()
  rmSync(dir,{recursive:true,force:true})
 }
}
test().catch(e=>{ console.error(e.message);process.exitCode=1 })
