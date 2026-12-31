"""Separate the 3D viewer from the normal image and damage path."""
from pathlib import Path
import json,base64
from hashlib import sha256
def version(p):
 return p.name+'?v='+sha256(p.read_bytes()).hexdigest()[:12]
def assemble(src,dist):
 entry=dist/'index.html'
 script=dist/'lab.js'
 viewer=dist/'shared.js'
 page=entry.read_text()
 native,db=viewer.read_text().split('const types=',1)
 start,logic=script.read_text().split("catalog.push(['未装备护石'",1)
 logic="catalog.push(['未装备护石'"+logic
 def one(s,k,v):
  assert s.count(k)==1,(k[:40],s.count(k))
  return s.replace(k,v)
 start=one(start,"view=document.querySelector('#stage'),","")
 start=one(start,'parts=[],','')
 start=one(start,'hit=-10,','')
 start=one(start,"let lastFrame='';",'')
 start=one(start,'if(localModel)localModel.root.position.x=kick*.1;hero.position.x=kick*.07;', 'if(!hero)return;if(localModel)localModel.root.position.x=kick*.1;hero.position.x=kick*.07;')
 viewer.write_text(native+'\n'+start+'\nviewerLoaded=true;')
 lazy=(src/'viewer-loader.js').read_text().replace('VIEWER_SRC',version(viewer))
 i=logic.index(' model(/火龙')
 j=logic.index(" view.querySelectorAll('.pin')",i)
 logic=logic[:i]+""" view.classList.remove('placing')
 if(viewerLoaded){
 """+logic[i:j]+""" }else{
  mapped={}
  if(training())showDummyWhenReady()
 }
 """+logic[j:]
 logic=one(logic,"'hidden':'';resize()}","'hidden':'';if(viewerLoaded)resize()}")
 logic=one(logic,'let buf=await f.arrayBuffer()',"""if(!viewerLoaded){
  msg.textContent='正在加载模型查看器…'
  await ensureViewer()
  if(!dlg.open||!msg.isConnected||base(target)!==name)return
  msg.textContent='正在本地解析…'
 }
 let buf=await f.arrayBuffer()""")
 script.write_text("document.getElementById('opening')?.remove();\n"+'const types='+db+'\n;\n'+lazy+'\n'+logic)
 page=one(page,'<script src="shared.js"></script><script src="lab.js"></script>','')
 page=one(page,'</title>','</title><script defer id="mainData" src="'+version(script)+'"></script>')
 opening=(src/'first-paint.html').read_text()
 page=one(page,'</header>','</header>'+opening)
 entry.write_text(page)
