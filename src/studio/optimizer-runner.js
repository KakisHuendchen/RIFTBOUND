// Only executable code from the site's static bundle is put into this blob.
// Game tables and user input cross the worker boundary as data, never as JS.
function inWorker(factory){
 let catalog
 self.onmessage=({data:{tables,build}})=>{
  if(tables)catalog=tables
  const module={exports:{}}
  factory(module,catalog)
  const search=module.exports.optimize(build)
  let at=0,phase=-1
  for(;;){
   const step=search.next()
   if(step.done){self.postMessage(step);return}
   const now=performance.now()
   if(step.value.f!==phase||now-at>=45){
    self.postMessage(step);at=now;phase=step.value.f
   }
  }
 }
}
// Reuse only static game tables and compiled functions after a successful
// search. Never keep a live calculator, a canceled job or its listeners.
let spare=null,expiry
function releaseSpare(){
 clearTimeout(expiry)
 spare?.terminate()
 spare=null
}
window.addEventListener('pagehide',releaseSpare)
function searchWorker(build,signal,update){
 return new Promise((resolve,reject)=>{
  let worker,url,finished=false
  const finish=(error,result)=>{
   if(finished)return
   finished=true
   signal.removeEventListener('abort',cancel)
   if(error)worker?.terminate()
   else{
    worker.onmessage=worker.onerror=worker.onmessageerror=null
    releaseSpare();spare=worker
    expiry=setTimeout(releaseSpare,30000)
   }
   if(url)URL.revokeObjectURL(url)
   if(error)reject(error);else resolve(result)
  }
  const cancel=()=>finish(new DOMException('已取消','AbortError'))
  if(signal.aborted)return cancel()
  try{
   let tables
   if(spare){worker=spare;spare=null;clearTimeout(expiry)}
   else{
    tables={types,groups,db,actions,scope,defaults,skills,slots,sharp,attr,catalog,ammo,ranks,pieces,report,rarity,trainingStart}
    const script='('+inWorker+')(function(module, {'+Object.keys(tables).join(',')+'}){('+modules.engine+')(module)})'
    url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
    worker=new Worker(url,{name:'RIFTBOUND · 理论优选'})
   }
   signal.addEventListener('abort',cancel,{once:true})
   worker.onmessage=({data})=>{if(data.done)finish(null,data.value);else update(data.value)}
   worker.onerror=e=>{e.preventDefault();finish(Error(e.message||'无法启动计算线程'))}
   worker.onmessageerror=()=>finish(Error('无法读取计算结果'))
   worker.postMessage({tables,build})
  }catch(e){finish(e)}
 })
}
window.RBStudio.optimize=async(build,signal,update)=>{
 if(typeof Worker==='function'){
  try{return await searchWorker(build,signal,update)}
  catch(e){if(signal.aborted)throw e}
 }
 // Offline files and sites with a strict worker policy use an independent
 // calculator too. Don't borrow the live studio engine across an await.
 const module={exports:{}}
 modules.engine(module)
 const search=module.exports.optimize(build)
 let deadline=performance.now()+7
 while(!signal.aborted){
  const step=search.next()
  if(step.done)return step.value
  if(performance.now()>=deadline){
   update(step.value)
   if(globalThis.scheduler?.yield)await scheduler.yield()
   else await new Promise(resolve=>setTimeout(resolve,0))
   deadline=performance.now()+7
  }
 }
 throw new DOMException('已取消','AbortError')
}
