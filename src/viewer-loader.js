// A normal hunt with artwork doesn't require WebGL, a canvas context or a frame loop.
const view=document.querySelector('#stage')
let parts=[],hit=-10,lastFrame='',viewerLoaded=false,viewerPending=null,dummyPending=false
function ensureViewer(){
 if(viewerLoaded)return Promise.resolve()
 if(!viewerPending) viewerPending=new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  const file='VIEWER_SRC';if(file)s.src=file;else s.textContent=document.getElementById('rbViewer').textContent
  s.onload=()=>viewerLoaded?resolve():s.onerror()
  s.onerror=()=>{viewerPending=null;s.remove();reject(Error('暂时无法载入模型查看器，请重试'))}
  document.head.appendChild(s);if(!file){s.remove();s.onload()}
 })
 return viewerPending
}
async function showDummyWhenReady(){
 if(dummyPending)return
 dummyPending=true
 const hint=document.createElement('button')
 hint.id='loadViewer';hint.type='button';hint.disabled=true;hint.textContent='正在加载木桩…'
 view.querySelector('#loadViewer')?.remove()
 view.appendChild(hint)
 try{await ensureViewer()}catch{
  hint.disabled=false;hint.textContent='木桩加载失败 · 重试'
  hint.onclick=showDummyWhenReady
  return
 }finally{dummyPending=false}
 hint.remove()
 if(training())setup(true)
}
