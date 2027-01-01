"""Separate the 3D viewer from the normal image and damage path."""
from hashlib import sha256
def version(p):
 return p.name+'?v='+sha256(p.read_bytes()).hexdigest()[:12]
def one(s,k,v):
 assert s.count(k)==1,(k[:40],s.count(k))
 return s.replace(k,v)

def lazy_logic(logic):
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
 return one(logic,'let buf=await f.arrayBuffer()',"""if(!viewerLoaded){
  msg.textContent='正在加载模型查看器…'
  await ensureViewer()
  if(!dlg.open||!msg.isConnected||base(target)!==name)return
  msg.textContent='正在本地解析…'
 }
 let buf=await f.arrayBuffer()""")

def lazy_offline(src,dist,html):
 # Ship the same viewer inline as inert data. The calculator remains a
 # regular script, and local files never fetch a separate viewer asset.
 before,code=html.split('<script>/*The MIT License',1)
 code='/*The MIT License'+code
 native,tables=code.split('const types=',1)
 tables,rest=tables.split('const T=THREE,view=',1)
 _,logic=rest.split("catalog.push(['未装备护石'",1)
 data=(dist/'shared.js').read_text()
 assert data.startswith(native.strip()) and '</script' not in data.lower()
 loader=(src/'viewer-loader.js').read_text().replace("'VIEWER_SRC'","''")
 return (before+'<script id="rbViewer" type="application/x-riftbound">'+data+'</script>\n'
         +'<script>const types='+tables+'\n;\n'+loader+'\n'+lazy_logic("catalog.push(['未装备护石'"+logic))

def assemble(src,dist):
 entry=dist/'index.html'
 script=dist/'lab.js'
 viewer=dist/'shared.js'
 page=entry.read_text()
 native,db=viewer.read_text().split('const types=',1)
 start,logic=script.read_text().split("catalog.push(['未装备护石'",1)
 logic="catalog.push(['未装备护石'"+logic
 start=one(start,"view=document.querySelector('#stage'),","")
 start=one(start,'parts=[],','')
 start=one(start,'hit=-10,','')
 start=one(start,"let lastFrame='';",'')
 start=one(start,'if(localModel)localModel.root.position.x=kick*.1;hero.position.x=kick*.07;', 'if(!hero)return;if(localModel)localModel.root.position.x=kick*.1;hero.position.x=kick*.07;')
 start=one(start,'const hideTexture=scaleTexture()','let hideTexture')
 start=one(start,'map:hideTexture,bumpMap:hideTexture','map:(hideTexture??=scaleTexture()),bumpMap:hideTexture')
 start=one(start,"renderer?.setSize(w,h,false);lastFrame=''","renderer?.setSize(w,h,false);lastFrame='';requestRender()")
 start=one(start,' requestAnimationFrame(animate);if(ms-last<30||document.hidden)return', ''' frameId=null
 if(!canRender())return
 if(ms-last<30){requestRender();return}''')
 start=one(start,'if(auto)yaw+=dt*.38','if(auto&&!window.rbMotion.reduced)yaw+=dt*.38')
 start=one(start,'let kick=Math.max(0,1-(t-hit)*2.7)', '''let kick=window.rbMotion.reduced?0:Math.max(0,1-(t-hit)*2.7)
 if(kick||auto&&!window.rbMotion.reduced)requestRender()''')
 start=one(start,'platform.rotation.y+=dt*.045;', 'if(!window.rbMotion.reduced)platform.rotation.y+=dt*.045;')
 start=one(start,'\nrequestAnimationFrame(animate)', '\n'+(src/'viewer-motion.js').read_text())
 viewer.write_text(native+'\n'+start+'\nviewerLoaded=true;')
 lazy=(src/'viewer-loader.js').read_text().replace('VIEWER_SRC',version(viewer))
 logic=lazy_logic(logic)
 script.write_text("document.getElementById('opening')?.remove();\n"+'const types='+db+'\n;\n'+lazy+'\n'+logic)
 page=one(page,'<script src="shared.js"></script><script src="lab.js"></script>','')
 page=one(page,'</title>','</title><script defer id="mainData" src="'+version(script)+'"></script>')
 opening=(src/'first-paint.html').read_text()
 page=one(page,'</header>','</header>'+opening)
 entry.write_text(page)
