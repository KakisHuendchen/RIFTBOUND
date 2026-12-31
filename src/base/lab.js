const T=THREE,view=document.querySelector('#stage'),cv=document.querySelector('canvas'),scene=new T.Scene(),cam=new T.OrthographicCamera(-5,5,3,-3,.1,100),V=(...v)=>new T.Vector3(...v)
let renderer
try{renderer=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace}catch{view.classList.add('failed')}
cam.position.set(0,4.16,14);cam.lookAt(0,.56,0)
scene.add(new T.HemisphereLight(0xd7faff,0x6a777e,1.65))
function light(color,intensity,x,y,z){let a=new T.DirectionalLight(color,intensity);a.position.set(x,y,z);scene.add(a);return a}
light(0xfff3db,1.9,-4,7,4);light(0x88dfff,2.3,4,5,-6);let fire=light(0xff6532,0,-3,1,3)
function group(parent,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
const platform=group(scene,0,-1.57),turn=group(scene),ray=new T.Raycaster()
for(let r of [2.4,2.48,3.2,3.28,3.92]){
 let m=new T.Mesh(new T.RingGeometry(r,r+.009,140),new T.MeshBasicMaterial({color:0x73c9bd,transparent:true,opacity:.33,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;platform.add(m)
}
for(let i=0;i<80;i++){let m=new T.Mesh(new T.PlaneGeometry(i%5?.014:.031,i%5?.055:.18),new T.MeshBasicMaterial({color:0x498781}));let t=i*Math.PI/40;m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,t,0);m.position.set(Math.sin(t)*3.6,0,Math.cos(t)*3.6);platform.add(m)}
let shadow=document.createElement('canvas');shadow.width=shadow.height=128;let ctx=shadow.getContext('2d'),grad=ctx.createRadialGradient(64,64,2,64,64,64);grad.addColorStop(0,'#010809ed');grad.addColorStop(1,'#01080900');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
let sm=new T.Mesh(new T.PlaneGeometry(7,4),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}));sm.rotation.x=-Math.PI/2;sm.position.y=.015;platform.add(sm)
let hero,head,tail,wings,torso,marks={},parts=[],eyes=[],mats={},yaw=-.72,pitch=.02,zoom=1,auto=false,hit=-10,skin=0,activePart='wing',last=0
function reset3D(){if(view.classList.contains('calling'))entrance.stop();yaw=hero===rig?-.72:.39;pitch=.02;zoom=1;resize()}
function resize(){let w=view.clientWidth,h=view.clientHeight,scale=Math.max(3.32,4.92*h/w)/zoom;cam.left=-scale*w/h;cam.right=-cam.left;cam.top=scale;cam.bottom=-scale;cam.updateProjectionMatrix();renderer?.setSize(w,h,false);lastFrame=''}
new ResizeObserver(resize).observe(view)
let rig
function arrayFrom(source,type){let bytes=atob(source),data=new Uint8Array(bytes.length);for(let j=0;j<data.length;j++)data[j]=bytes.charCodeAt(j);return new type(data.buffer)}
function makeSculpture(){
 if(rig){hero=rig;parts=rig.children.filter(o=>o.isMesh&&o.userData.tag!=="base");marks=rig.userData.anchors;return}
 rig=hero=group(turn,0,.25,0);wings=[];parts=[];marks={};rig.userData.anchors=marks
 let pos=new T.BufferAttribute(Float32Array.from(arrayFrom(stlMesh[0],Int16Array),x=>x/8000),3)
 let norm=new T.BufferAttribute(arrayFrom(stlMesh[1],Int8Array),3,true),color=new T.BufferAttribute(arrayFrom(stlMesh[2],Uint8Array),3,true)
 let labels=['body','head','wing','edge','leg','tail','base']
 let anchors=[[.017,.055,.101],[.145,-.375,-.074],[.158,-.116,-.086],[.285,.275,.19],[.151,.135,-.104],[.133,.259,-.025],[0,0,-.2]]
 labels.forEach((tag,i)=>{
 let g=new T.BufferGeometry();g.setAttribute('position',pos);g.setAttribute('normal',norm);g.setAttribute('color',color)
 g.setIndex(new T.BufferAttribute(arrayFrom(stlMesh[3+i],Uint32Array),1))
 let mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.16,roughness:.62,side:T.DoubleSide})
 let obj=new T.Mesh(g,mat);obj.userData.tag=tag;hero.add(obj);if(i<6)parts.push(obj)
 let [x,y,z]=anchors[i];marks[tag]=group(hero,x*7.65,z*7.65,-y*7.65)
 })
}


function scaleTexture(){
 let c=document.createElement('canvas');c.width=c.height=512;let brush=c.getContext('2d')
 brush.fillStyle='#444';brush.fillRect(0,0,512,512)
 let seed=371,rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let y=-16;y<528;y+=16)for(let x=-16;x<530;x+=32){let X=x+y%32
 let grd=brush.createLinearGradient(X,y-14,X,y+11);grd.addColorStop(0,'#717171');grd.addColorStop(.65,'#f5f5f5');grd.addColorStop(1,'#aaaaaa')
 brush.fillStyle=grd;brush.beginPath();brush.moveTo(X-16,y-9);brush.quadraticCurveTo(X-18,y+5,X,y+12);brush.quadraticCurveTo(X+18,y+5,X+16,y-9);brush.fill();brush.strokeStyle='#555';brush.stroke()
 }
 for(let i=0;i<85000;i++){brush.fillStyle=rand()>.5?'#ffffff44':'#00000032';brush.fillRect(rand()*512,rand()*512,1.5,1.5)}
 let tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(2.5,1.5);tex.anisotropy=4;return tex
}
const hideTexture=scaleTexture()
const palette=[['#446477','#95c2c7','#d7e3d3','#214656','#35777e','#79e6de','#f3d9a6'],['#693d40','#b05539','#f39f58','#412635','#802941','#ffbb51','#fbddae'],['#3d385c','#7667ab','#bca3e1','#29283f','#6d427f','#e9adff','#e7cee9']]
function sketch(n,name='锁刃龙',zones=['翼']){
 let id=groups.findIndex(x=>x[0].startsWith(name+' /')),oct=name.includes('蛸'),spider=/蜘蛛|欧米茄/.test(name),beast=/兽|猿|蛙|狮/.test(name),bird=name.includes('鸟'),long=/海龙|泡狐|风铗|冻峰/.test(name),hasWing=zones.some(x=>/^翼|^锁翼/.test(x))
 let startNode=0;function changeTag(from,tag){for(let k=from;k<parts.length;k++)parts[k].userData.tag=tag}
 if(hero){hero.traverse(o=>{o.geometry?.dispose();if(o.original)o.material.dispose()});Object.values(mats).forEach(m=>m.dispose());turn.remove(hero)}
 mats={};skin=n;hero=group(turn,0,-.03);wings=[];eyes=[];parts=[];marks={};let pal=palette[n].map((hex,i)=>new T.Color(hex).offsetHSL((id%9-2)*.021,i==2?-.06:0,0))
 if(/雪|冻|白|护/.test(name))pal=pal.map(c=>c.lerp(new T.Color(0xedfaff),.4))
 if(/黑|影/.test(name))pal=pal.map(c=>c.multiplyScalar(.48))
 function mesh(g,geo,k,tag){let mat=mats[k]??=(k==5?new T.MeshBasicMaterial({color:pal[k]}):new T.MeshStandardMaterial({color:pal[k],flatShading:false,metalness:.09,roughness:.64,...(k==0||k==1?{map:hideTexture,bumpMap:hideTexture,bumpScale:.018}:{}),side:T.DoubleSide}));let m=new T.Mesh(geo,mat);m.userData.tag=tag;g.add(m);parts.push(m);return m}
 function ball(g,k,p,sz,tag,detail=1){let m=mesh(g,new T.IcosahedronGeometry(1,detail?detail*3+1:1),k,tag);m.position.set(...p);m.scale.set(...sz);return m}
 function tube(g,k,pts,rad,tag,N=7){N=N*2;let verts=[],uv=[],tri=[],P=pts.map(p=>V(...p)),b=V(0,0,1)
 P.forEach((p,i)=>{let dir=P[Math.min(P.length-1,i+1)].clone().sub(P[Math.max(0,i-1)]).normalize();if(Math.abs(dir.dot(b))>.98)b=V(0,1,0);let a=dir.clone().cross(b).normalize();b=a.clone().cross(dir).normalize()
 for(let j=0;j<N;j++){let t=j/N*2*Math.PI;let v=p.clone().addScaledVector(a,Math.cos(t)*rad[i]).addScaledVector(b,Math.sin(t)*rad[i]);verts.push(...v.toArray());uv.push(j/N,i/(P.length-1));let u=i*N+j,q=i*N+(j+1)%N;if(i)tri.push(u-N,q-N,u,u,q-N,q)}
 });let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(tri);geo.computeVertexNormals();return mesh(g,geo,k,tag)}
 function thorn(g,p,q,r,k,tag){return tube(g,k,[p,p.map((v,i)=>v*.57+q[i]*.43+(i==1?.052:0)),q],[r,r*.63,.004],tag,5)}
 torso=group(hero);if(!oct&&!spider){ball(torso,0,[0,0,0],[1.46,.74,.68],'body',2);ball(torso,3,[-.47,-.12,0],[.89,.69,.7],'body')
 tube(torso,0,[[-.5,0,0],[-1,.17,0],[-1.53,.54,0],[-2.12,.61,0],[-2.44,.44,0]],[.72,.63,.49,.39,.32],'body',10)
 parts.at(-1).userData.tag='neck';for(let i=0;i<10;i++){let x=-1.94+i*.36,y=.72+.3*Math.exp(-Math.pow((x+1.8),2)*2)-.16*x*x*(x>0);thorn(torso,[x,y-.16,0],[x+.34,y+.29+(i%2?.14:0)+(id%4)*.095,0],.19,i%2?2:1,'back')}
 head=group(torso,-2.27,.53);head.rotation.z=.07
 ball(head,0,[-.22,0,0],[.68,.48,.51],'head');ball(head,1,[-.63,-.045,0],[.62,.29,.38],'head');ball(head,3,[-.74,-.26,0],[.48,.12,.32],'head');ball(head,2,[-.72,-.34,0],[.52,.105,.31],'head')
 thorn(head,[-1.03,.03,0],[-1.24,.43,0],.14,6,'head')
 for(let sign of [-1,1]){
 let z=sign
 if(!bird&&!beast)tube(head,6,[[-.23,.25,.28*z],[.13,.62,.44*z],[.61,.88,.54*z],[.85,1.1,.61*z]],[.19,.145,.086,.002],zones.includes('触角')?'horn':'head')
 for(let i=0;i<3;i++)thorn(head,[-.23,.21-i*.16,.35*z],[.52-i*.07,.48-i*.32,(.75-i*.02)*z],.18,1+i%2,'head')
 let eye=ball(head,5,[-.61,.104,.359*z],[.165,.062,.046],'head');eye.rotation.z=-.27;eyes.push(eye)
 thorn(head,[-.72,.19,.31*z],[.23,.56,.56*z],.153,2,'head')
 for(let i=0;i<4;i++)thorn(head,[-1.06+i*.13,-.18,.26*z],[-1.1+i*.13,-.34,.27*z],.046,6,'head')
 for(let i=0;i<10;i++){let x=-1.92+i*.34,y=.56-.22*Math.sin(i*.36),f=.42+.22*Math.sin(i*.29);let plate=ball(torso,i%2?0:1,[x,y,z*f],[.38,.27,.12],'body',0);plate.rotation.z=.35;thorn(torso,[x,y+.03,z*f],[x+.48,y+.24,z*(f+.14)],.13,1,'body')}
 for(let foot of [-1,1]){
 startNode=parts.length;let front=foot<0,X=front?-.78:1,Z=.48*z,dx=z*.15*foot
 let g=group(hero,X,0,Z);let a=front?[-.35+dx,-.64,.25*z]:[-.36+dx,-.62,.23*z],b=front?[-.16+dx,-1.04,.33*z]:[.31+dx,-.97,.31*z],c=[(front?-.48:.04)+dx,-1.42,.42*z]
 ball(g,0,[0,-.18,.14*z],[.46,.56,.36],'leg')
 tube(g,0,[[0,0,0],a,b,c],[.35,.29,.18,.15],'leg')
 ball(g,1,a,[.32,.27,.26],'leg',0);thorn(g,b,[b[0]+.39,-.73,.45*z],.135,2,'leg')
 ball(g,0,[c[0]-.08,-1.4,c[2]],[.34,.15,.24],'leg')
 for(let q=-1;q<=1;q++)thorn(g,[c[0]-.19,-1.42,c[2]+q*.136],[c[0]-.53+.08*Math.abs(q),-1.54,c[2]+q*.17],.095,6,'leg');if(!front)changeTag(startNode,z==1?'rear':'farRear');if(beast&&front)g.scale.set(1.5,1,1.35);if(long)g.scale.y=.68
 }
 if(!hasWing)continue;let wing=group(torso,-.3,.39,.33*z);wings.push(wing)
 let f=(n==1?.76:n==2?1.17:1)*(name=='护雷颚龙'?.42:1),pt=(x,y,q)=>[x,y*f,q*z],base=pt(0,0,0),el=pt(.65,1.13,.73),wrist=pt(.22,1.91,1.61)
 let tips=[pt(.68,2.48,2.93),pt(1.71,1.62,3.07),pt(2.44,.95,2.59),pt(2.71,.4,1.92),pt(2.43,-.13,1.05),pt(1.56,-.28,.28),base]
 if(n==2)tips[0]=pt(.21,2.37,2.3)
 tube(wing,0,[base,el,wrist],[.26,.165,.13],'wing');thorn(wing,wrist,pt(-.28,2.48,1.85),.14,6,'wing')
 for(let i=0;i<tips.length-1;i++){
 let A=V(...wrist),B=V(...tips[i]),C=V(...tips[i+1]),D=B.clone().lerp(C,.5).lerp(A,.23);D.y-=.08
 let E=A.clone().lerp(D,.53);E.y+=.08;E.z+=.1*z
 let vs=[],faces=[],coords=[],L=12
 for(let h=0;h<=L;h++)for(let k=0;k<=L;k++){
 let t=h/L,u=k/L,m=4*u*(1-u),v=B.clone().lerp(C,u).lerp(A,m*.2)
 v.lerp(A,1-t);v.y+=Math.sin(t*Math.PI)*(.22-.27*m);v.z+=z*m*(.13+.032*Math.sin(u*19)) *Math.sin(t*Math.PI)
 vs.push(...v.toArray());coords.push(u,t);if(h&&k){let f=h*(L+1)+k;faces.push(f-L-2,f-L-1,f,f-L-2,f,f-1)}
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setAttribute('uv',new T.Float32BufferAttribute(coords,2));geo.setIndex(faces);geo.computeVertexNormals();mesh(wing,geo,i%2?3:4,'wing')
 let mid=A.clone().lerp(B,.52);mid.y+=.22
 tube(wing,i==0?2:1,[wrist,mid.toArray(),tips[i]],[i==0?.138:.079,.052,.012],'wing',5)
 if(i<4)tube(wing,5,[D.toArray(),B.toArray()],[.012,.019],'wing',4)
 if(i<2)parts.at(-1).userData.tag='edge';if(n==1||i==0)thorn(wing,tips[i],B.clone().addScaledVector(B.clone().sub(A).normalize(),.32).toArray(),.066,6,'wing')
 }
 }
 tail=group(hero,1,0,0);let path=[[0,0,0],[.73,-.16,.04],[1.46,-.42,.06],[2.27,-.7,.3],[2.8,-.73,.65],[2.94,-.52,1.15],[2.67,-.13,1.68]]
 tube(tail,0,path,[.54,.43,.31,.22,.16,.09,.01],'tail',9)
 path.slice(1,6).forEach(([x,y,z],i)=>{thorn(tail,[x,y,z],[x+.27,y+.62-.048*i,z-.14],.17,2,'tail');ball(tail,1,[x,y,z],[.36-i*.048,.35-i*.044,.32-i*.04],'tail',0)})
 if(zones.includes('尾尖'))ball(tail,2,path[6],[.21,.21,.22],'tip');if(n==1)ball(tail,1,path[5],[.36,.38,.3],'tail')
 if(bird){thorn(head,[-.55,-.09,0],[-1.94,-.25,0],.45,6,'head');thorn(head,[-.18,.15,0],[.44,1.18,0],.32,1,'head')}
 if(beast){head.scale.set(.84,1.3,1.31);torso.scale.x=.71;torso.position.x=.12;tail.scale.set(.56,.64,.64);if(name=='缠蛙')tail.visible=false;for(let j=0;j<13;j++){let t=j/13*6.28;thorn(head,[.15,.29*Math.cos(t),.29*Math.sin(t)],[.63,.94*Math.cos(t),.94*Math.sin(t)],.24,2,'head')}}
 if(long){torso.scale.set(1.06,.77,.78);tail.scale.x=1.1;hero.position.y=-.48}
 if(name=='冻峰龙'||name=='铠龙'||name=='游星欧米茄')for(let j=0;j<5;j++)ball(torso,j%2?1:2,[j*.43-.8,.64,0],[.44,.69,.69],'back',0)
 if(name.includes('锁刃'))for(let w of wings){let sign=Math.sign(w.position.z);for(let j=0;j<5;j++)thorn(w,[.59+j*.25,2.32-j*.15,(2.72+j*.03)*sign],[.98+j*.29,2.66-j*.14,(3.08+j*.04)*sign],.126,2,'edge')}
 }else{
 head=group(torso,oct?-.62:-1.21,oct?.16:.05);tail=group(hero,1)
 ball(torso,0,[.48,.08,0],[1.51,oct?1.26:.94,1.14],'body',2)
 ball(head,1,[0,0,0],[.94,.73,.83],'head')
 for(let q of [-1,1])for(let i=0;i<3;i++)ball(head,5,[-.76,.25-i*.14,q*(.28+.11*i)],[.085,.08,.08],'head')
 for(let j=0;j<8;j++){let z=j%2?1:-1,x=Math.floor(j/2)-1.5
 let A=[x*.62,.01,z*.58],B=[x*1.24,oct?-.47:1.02,z*1.52],C=[x*1.79,oct?-1.37:.23,z*2.16],D=[x*1.97,-1.44,z*2.55],E=[x*2.37,oct?-.72:-1.55,z*2.71]
 tube(torso,j%3?0:1,[A,B,C,D,E],oct?[.43,.33,.24,.16,.021]:[.24,.21,.15,.086,.012],x>0?'rear':'leg')
 ball(torso,2,B,[.25,.23,.23],'leg',0);if(!oct)thorn(torso,B,[B[0]+.24,1.48,B[2]],.19,1,'leg')
 }
 if(spider)thorn(tail,[.2,0,0],[1.94,1.43,0],.37,2,'tail')
 if(name=='刺花蜘蛛')for(let j=0;j<10;j++){let t=j*.63;thorn(torso,[.55,.5,0],[.78+Math.cos(t)*1.35,1.48,1.31*Math.sin(t)],.38,1,'back')}
 }
 marks.horn=group(head,.58,.85,.44);marks.mouth=group(head,-.91,-.31,.31);marks.tip=group(tail,2.66,-.13,1.68);marks.claw=group(hero,-1.58,-1.41,1.04);marks.web=group(torso,.55,-.68,1.41);marks.cover=group(torso,.4,.9,0)
 marks.head=group(head,-.77,.03,.32);marks.body=group(torso,0,.01,.69);marks.leg=group(hero,-.97,-1.14,.91);marks.wing=group(wings[1]||torso,.45,1.27,1.85);marks.edge=group(wings[1]||torso,1.18,1.86,2.79);marks.rear=group(hero,1,-.86,.9);marks.farRear=group(hero,1,-.86,-.9);marks.neck=group(torso,-1.33,.5,.39);marks.back=group(torso,.52,.91,.06);if(oct||spider)marks.leg=group(torso,-1.8,-.46,1.8);marks.tail=group(tail,2.64,-.61,.61)
 if(name==='煌雷龙'){for(let s of [-1,1])thorn(head,[-.36,.29,.25*s],[-1.85,.84,.64*s],.21,2,'head');for(let k of Object.values(mats))if(k.color)k.color.lerp(new T.Color(0xc79b42),.32)}
 if(name==='波衣龙'){ball(torso,4,[.3,.15,0],[1.76,.93,1.23],'cover',2)}
 if(name==='海龙'||name==='泡狐龙'){for(let i=0;i<8;i++)thorn(torso,[-1.4+i*.36,.5,0],[-1.1+i*.36,1.38+.3*Math.sin(i*.6),.19],.21,5,'back')}
 if(name==='千刃龙'){for(let m of Object.values(mats))m.color.lerp(new T.Color(0xbb873b),.46)}
 if(name==='游星欧米茄'){for(let m of Object.values(mats))m.metalness=.86}

}

function model(n,name,zones){
 if(hero===rig&&rig){turn.remove(hero);hero=null}
 if(name==='锁刃龙'&&!stlMesh)loadArk();if(name==='锁刃龙'&&stlMesh){
 if(hero){hero.traverse(o=>{o.geometry?.dispose();if(o.original)o.material.dispose()});Object.values(mats).forEach(m=>m.dispose());turn.remove(hero)}
 makeSculpture();turn.add(rig);if(!rig.userData.ready){entrance=makeCall();rig.userData.ready=true;stlMesh.length=0}return
 }
 sketch(n,name,zones)
 for(const tag in mapped)if(!marks[tag])delete mapped[tag]
}
let drag=null
cv.onpointerdown=e=>{entrance.stop();drag=[e.clientX,e.clientY,yaw,pitch];cv.setPointerCapture(e.pointerId);auto=false;document.querySelector('#orbit').classList.remove('on')}
cv.onpointermove=e=>{if(drag){yaw=drag[2]+(e.clientX-drag[0])*.008;pitch=Math.max(-.7,Math.min(1.33,drag[3]+(e.clientY-drag[1])*.006))}}
cv.onpointerup=e=>{if(drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6){let b=cv.getBoundingClientRect();ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},cam);let m=ray.intersectObjects(hero===rig&&!localModel?rig.children.filter(o=>o.isMesh):parts,false)[0];if(m){if(localModel)hitLocal(m);else if(m.object.userData.tag!='base')pickTag(m.object.userData.tag)}}drag=null}
cv.onpointercancel=()=>drag=null
cv.onwheel=e=>{e.preventDefault();zoom=Math.max(.68,Math.min(2.6,zoom-e.deltaY*.001));resize()}
let lastFrame='';function animate(ms){
 requestAnimationFrame(animate);if(ms-last<30||document.hidden)return
 let t=ms*.001,dt=Math.min(.07,(ms-last)*.001);last=ms
 if(auto)yaw+=dt*.38
 turn.rotation.set(pitch,yaw,0,'YXZ')
 let kick=Math.max(0,1-(t-hit)*2.7)
 if(localModel)localModel.root.position.x=kick*.1;hero.position.x=kick*.07;
 let frame=[entrance.frame(ms),yaw,pitch,zoom,kick,view.clientWidth,view.clientHeight,view.className,localModel?.title,parts.find(o=>o.original)?.userData.tag,view.querySelector('.pin.sel')?.textContent,view.querySelectorAll('.pin').length,document.querySelector('#binding').hidden].join('|');if(frame==lastFrame)return;lastFrame=frame;platform.rotation.y+=dt*.045;fire.intensity=kick*4+(view.classList.contains('rage')?.77:0)
 renderer?.render(scene,cam)
 let W=view.clientWidth,H=view.clientHeight,used=[],lines=document.querySelectorAll('#wire line')
 view.querySelectorAll('.pin').forEach((el,i)=>{if(!marks[el.dataset.tag]){el.hidden=true;return}let v=marks[el.dataset.tag].getWorldPosition(V()).project(cam),x=(.5+v.x/2)*W,y=(.5-v.y/2)*H;let X=Math.max(32,Math.min(W-33,x)),Y=Math.max(34,Math.min(H-51,y))
 for(let k of [0,-29,-58,29,58,-87,87])if(Y+k>15&&Y+k<H-39&&!used.some(([a,b])=>Math.abs(a-X)<(W<460?48:63)&&Math.abs(b-(Y+k))<(W<460?25:28))){Y+=k;break}
 if(!el.hidden)used.push([X,Y]);el.style.left=X+'px';el.style.top=Y+'px'
 if(lines[i]){let line=lines[i];for(let [k,q] of Object.entries({x1:x,x2:X,y1:y,y2:Y}))line.setAttribute(k,q);line.style.display=el.hidden?'none':''}})
}
requestAnimationFrame(animate)

;
catalog.push(['未装备护石','护石',0,0,0,...Array(35).fill(0)]);scope[13]='贯通瓶按各招逐跳计算，龙之箭另按斩击';scope[11]=scope[12]='通常弹按武器弹级，贯穿及属性弹单发非速射';
;
const $=s=>document.querySelector('#'+s),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),opt=(items,value)=>items.map(([v,label])=>'<option value="'+esc(v)+'" '+(v==value?'selected':'')+'>'+esc(label)+'</option>').join(''),list=(arr,selected)=>opt(arr.map((v,i)=>[i,v]),selected),ix=x=>catalog.findIndex(y=>y[0]==x),fmt=x=>Number.isFinite(x)?x.toFixed(1):'—',pct=x=>Math.round(x*100)+'%',clone=structuredClone,part=r=>r[1].split(' ')[0],base=n=>groups[n][0].split(' / ')[0],names=[...new Set(groups.map((_,i)=>base(i)))],ind=(arr,f)=>arr.map((v,i)=>[v,i]).filter(([v,i])=>f(v,i))
let w=13,target=4,mode=1,rate=75,zone=[0,0],wound=false,work={},rows,keys,mapped,config,stats,combo,cur=[null,null],timer
const store=(key,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem('wildsLab31'+key));localStorage.setItem('wildsLab31'+key,JSON.stringify(v));return true}catch{return null}}
function toast(t){$('toast').textContent=t;$('toast').style.opacity=1;clearTimeout(timer);timer=setTimeout(()=>$('toast').style.opacity=0,2400)}
function make(i){return {gear:[defaults[i],'海龙头盔β','狱焰蛸铠甲γ','煌雷龙腕甲γ','海龙腰甲β','黑蚀龙护腿β','挑战护石Ⅲ'].map(ix),gems:[['超心珠Ⅲ【3】','达人珠Ⅱ【2】','达人珠【1】'],['痛击珠【3】','逆袭珠【2】'],['挑战珠【3】','挑战珠【3】'],['痛击珠【3】','痛击珠【3】'],[],['痛击珠【3】'],[]].map(a=>[0,1,2].map(j=>a[j]?ix(a[j]):-1)),move:0,time:[0,0,0],custom:[100,1],boost:[0,0,0,100,100,0,100,100,100,100,100,0,3],raw:[230,0,240,5,i<11?6:0],charm:skills.map(()=>0)}}
const icons=['M4 20 17 7l4-4-1 6L8 21M5 13l6 6M3 21l4-4','M3 14v-3a9 9 0 0 1 18 0v3l-5 5-2-7h-4l-2 7z M6 8h12M12 3v5','M6 3 2 8l4 3v9l6 2 6-2v-9l4-3-4-5-6 4z M12 7v14M6 11l6 4 6-4','M7 3h10l2 7-3 2 1 6-6 4-6-6 3-5z M6 9h12M9 13l6 3','M5 4h14l2 14-6 3-3-8-3 8-6-3z M5 9h14','M5 3h6l-1 12-6 5h7l2-3 2-14h5l-1 13-2 5h-5','M4 4l8 6 8-6M12 10l5 5-5 7-5-7z']
const svg=i=>'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6" fill="none"><path d="'+icons[i]+'"/></svg>'
function item(i){let e=catalog[config.gear[i]].slice();if(e[0].startsWith('自定')){if(!i){let [r,f,v,k,l]=config.raw;e.splice(5,5,r,f/100,attr[k],v,sharp[l])}else e.splice(12,skills.length,...config.charm)}return e}
const optionNames={pierce:'贯穿弹',fire:'火炎弹',water:'水冷弹',thunder:'电击弹',ice:'冰结弹',dragon:'灭龙弹',dragonShot:'龙之箭'},elementId=['none','fire','water','thunder','ice','dragon']
let fireMode=0,pathMode=1,customPaths=[[],[]],savedResults=[],lastPath,choices=[],st=0
const allAmmo=()=>ammo[config.gear[0]]||{}
function kind(){if(config.move===2||w<11)return ''
 if(w===13)return config.ammo==='dragonShot'?'dragonShot':item(0)[10].includes('贯通')?'bow':''
 return Object.hasOwn(allAmmo(),config.ammo)&&optionNames[config.ammo]?config.ammo:''}
function calcStats(){
 const gear=config.gear.map((_,i)=>item(i)).concat(config.gems.flat().filter(v=>v>=0).map(v=>catalog[v]))
 let sk=skills.map((_,i)=>Math.min([5,5,5,5,5,3,3,5,5,3,3,3,3,3,4,4,3,1,1,5,1,5,3,5,3,3,3,4][i],gear.reduce((a,b)=>a+(b[12+i]||0),0)))
 let gun=item(0),[atk,eye,crit,weak,agi,mm,rev,dodge,peak,,,,,,sea,gore,anti,,,burst]=sk,[extra,aff,ele,sm,sr,sd,sp,sl,sg]=config.boost
 let k=kind(),am=allAmmo()[k],bullet=w===11||w===12
 if(bullet){gun[7]=attr[elementId.indexOf(k)]||'无';gun[8]=gun[7]=='无'?0:k=='dragon'?440:am?.[0]===2?250:200}
 let ev=sk[8+attr.indexOf(gun[7])]||0
 const stacked=burst>0&&config.burst!==0
 let br=stacked?(config.burst===1?5:w>=11?5+burst:[0,5].includes(w)?8+2*burst:[0,8,10,12,15,18][burst]):0
 let be=!stacked||bullet?0:config.burst===1?([3,13].includes(w)?30:50):[0,5].includes(w)?[0,80,100,120,160,200][burst]:[3,13].includes(w)?20*(burst+1):20*(burst+2)
 let mult=fireMode===1?1.35:fireMode===2?[1,1,1.05,1.05,1.1,1.3][sk[21]]:1
 let baseAtk=gun[5]*(w===8&&gun[10]=='强击瓶'?1.17:1)*[1,1,1,1,1.02,1.04][atk]*mult*(sk[22]>=3&&config.guts!==false?1.05:1)
 let raw=baseAtk+[0,3,5,7,8,9][atk]+[0,10,15,25][rev]*sr/100+[0,10,15,20,25,30][dodge]*sd/100+(fireMode?0:[0,3,6,10,15,20][peak]*sp/100)+extra+br+(gore>=4?10+5*sg/100:0)
 let emul=[1,1,1.1,1.2][ev],eadd=([0,40,50,60][ev]+ele+be)/10
 let el=gun[7]=='无'?0:Math.min(Math.max(gun[8]*2.3,gun[8]+400)/10,gun[8]/10*(w===8&&gun[10]=='强属性瓶'?1.45:1)*emul+eadd)
 let odds=[[gun[6]+eye*.04+aff/100,1]]
 for(let [a,x] of [[mm*.1,sm],[sea>=2?.15:0,sl],[gore>=2?.15+[0,.03,.06,.1][anti]:0,sg],[sk[23]*.1,config.latent??0]])if(a&&x)odds=odds.flatMap(([v,p])=>x===100?[[v+a,p]]:[[v+a,p*x/100],[v,p*(1-x/100)]])
 return {raw,el,gun,sk,weak,agi,crit,odds,emul,eadd,bullet}
}
function getMove(){
 let j=config.move,[name,sec,p,e]=actions[w][j]||['自定义循环',0,'',''],sum=x=>x.split('+').reduce((v,u)=>v+u.split('*').reduce((a,b)=>a*Number(b),1),0),mv=sum(p),em=sum(e),{gun,sk}=stats,k=kind(),hits=[],dtype=w>10?2:[4,5].includes(w)?1:0
 let num=1,max=1
 if(j===2)[mv,em]=config.custom
 else if(k==='bow'){
 max=8;num=Math.min(max,config.boost[12])
 for(let i=0;i<num;i++){
 let phys=[1.2,1.2,.9,.5,.3,.15,.1,.05][i],ef=[1,1,.8,.4,.2,.1,.1,.1][i]
 let v=1.1*phys*(18*(1+sk[17]*.05)+(i<6?(30+(j?0:42))*(1+sk[18]*.05):0))
 hits.push([v,1.2*ef+(i<6?1.35*(i===5?.08:ef)+(j?0:2.04*ef):0),i<6?(j?8:14):3])
 }
 }else if(k==='dragonShot'){
 max=20;num=Math.min(max,config.dpHits||6);dtype=0;name='龙之箭 · 无引导';sec=0
 for(let i=0;i<num;i++)hits.push([27.5*(i<2?1:i<10?.75:i<12?.35:i<14?.1:.05)*(1+sk[20]*.05),.3,1])
 }else if(w===13){mv=1.1*(36*(1+sk[17]*.05)+(60+(j?0:90))*(1+sk[18]*.05));em=7+(j?0:6)}
 else if(w>=11){
 if(k){let level=allAmmo()[k][0],pier=k==='pierce',dragon=k==='dragon',fac=w===12?1:pier||dragon?.8:.7
 max=pier?16:dragon?7:6;num=Math.min(max,config.gunHits||(pier?5:max))
 name=optionNames[k]+' Lv.'+level+' · 单发';sec=0
 for(let i=0;i<num;i++)hits.push([(pier?(level===1?11:12):dragon?20:level===1?8:10)*fac*(i<2?1:i===2?.9:i===3?.8:pier?.7:.5)*(pier?1+sk[20]*.05:1),pier?0:fac,1])
 }else{let l=Number(gun[10].slice(-1))||1;mv=(w===11?[0,17,23.8,30.6][l]*(2.4+(j?3.8:0)):[0,17,23.8,32.3][l]*(j?9:3))*(1+sk[17]*.05)}
 }
 if(!hits.length)hits=[[mv,em,1]]
 else {mv=hits.reduce((a,h)=>a+h[0],0);em=hits.reduce((a,h)=>a+h[1],0)}
 return {name,sec:(k&&k!=='bow'?config.durations?.[k]:config.time[j])||sec,mv,em,hits,k,max,num,dtype}
}
function original(r,m){
 if(!['伤口','白痕'].includes(r[2]))return r
 const strip=r[1].replace(/(白痕|伤口)/g,'').replace(/\/$/,'').trim()
 return rows.find(y=>y[3+m]&&y[1]===strip)||rows.find(y=>y[3+m]&&part(y)===part(r)&&y[2]==='常规')||r
}
function evaluatePath(path,m,details=false){
 let {raw,el,gun,weak,agi,crit,odds,emul,eadd,bullet}=stats,{hits,sec,dtype}=combo,o=6+8*m,z=sharp.indexOf(gun[9]),rage=m?groups[target][3]:1
 let power=raw+4*m*agi,elem=bullet?(gun[7]==='无'?0:power*gun[8]*emul/1000+eadd):el
 let phys=0,element=0,lines=[],seen=new Set(),h,a,f
 for(let i=0;i<hits.length;i++){
 let r=path[i], [v,e,count]=hits[i];if(!r||!r[3+m])return null
 let meat=r[o+dtype],abs=gun[7]==='无'?0:r[o+2+attr.indexOf(gun[7])],baseH=original(r,m)[o+dtype],effective=baseH>=45
 let bonus=(effective?[0,.05,.1,.15,.2,.3][weak]:0)+(effective&&r[2]==='伤口'?[0,.03,.05,.1,.15,.2][weak]:0)
 let cf=0,cm=1,positive=0
 for(let [af,pr] of odds){let chance=Math.max(-1,Math.min(1,af+m*[0,.03,.05,.07,.1,.15][agi]+bonus));cf+=pr*chance;positive+=pr*Math.max(0,chance);cm+=pr*chance*(chance<0?.25:.25+crit*.03)}
 let weighted=e*abs
 if(r[1]==='锁翼刃 单刃/吸收'&&gun[7]!=='无'){
 let rest=rows.find(x=>x[1]==='锁翼刃 单刃')[o+2+attr.indexOf(gun[7])]
 let side=path.slice(0,i).some(x=>part(x)!=='锁翼刃')?1:0,ignore=seen.has(side)?0:combo.k==='bow'?.4:combo.k?e:firstElement(e,gun);seen.add(side)
 weighted=Math.max(0,e-ignore)*rest
 }
 let physical=power*cm,critical=1+positive*stats.sk[24]*([0,4,5,12].includes(w)?.07:.05)
 if(stats.sk[25]&&combo.k==='bow'){
 let level=stats.sk[25],start=config.shot||0,fa=[0,.08,.10,.12][level],add=[0,3,6,10][level]
 let series=start?[[start,1]]:[[1,.3],[4,.2],[5,.5]]
 let p=0,t=0,f=0
 for(let [num,weight] of series)for(let [af,pr] of odds){
 let boost=(num===4||num===6),a=Math.max(-1,Math.min(1,af+m*[0,.03,.05,.07,.1,.15][agi]+bonus+(num>=4?fa:0)))
 p+=weight*pr*(power+(boost?add:0))*(1+a*(a<0?.25:.25+crit*.03))
 t+=weight*pr*(1+Math.max(0,a)*stats.sk[24]*.05)*(boost?1.05:1);f+=weight*pr*a
 }
 physical=p;critical=t;cf=f
 }
 let ph=physical*v/100*meat/100*r[5]*[1,.5,.75,1,1.05,1.2,1.32,1.39][z]*config.boost[9]/100*rage
 let et=critical*elem*weighted/100*[1,.25,.5,.75,1,1.0625,1.15,1.25][z]*config.boost[10]/100*rage
 if(!i){h=meat;a=abs;f=cf}phys+=ph;element+=et
 if(details)lines.push({r,meat,baseH,abs,cf,bonus,ph,et,v,e,count})
 }
 let all=phys+element+config.boost[11];return {h,a,f,phys,element,all,dps:sec?all/sec:null,lines,path}
}
function score(r,m){return evaluatePath(combo.hits.map(()=>r),m)}
function routes(m){
 let n=combo.num,sel=rows[zone[m]],same=Array(n).fill(sel)
 if(!combo.k||pathMode===0||n===1)return [same]
 function by(k){let remembered=rows[partStates.get(k)?.[m]];return part(sel)===k?sel:remembered?.[3+m]?remembered:rows.find(r=>part(r)===k&&r[3+m]&&r[2]==='常规')||rows.find(r=>part(r)===k&&r[3+m]&&!['伤口','白痕','弱点'].includes(r[2]))}
 const head=by('头部')||by('口')||by('鼻'),trunk=by('躯干')||by('胸')||by('腹部')||by('背部'),tail=by('尾巴')||by('后腿'),wing=by('翼')||by('翼腕')||by('前肢')||by('触腕')||by('爪'),edge=by('锁翼刃')||by('翼爪'),neck=by('颈部')||trunk
 let result=[],seen=new Set()
 function add(seq){
 if(!seq.length||seq.some(x=>!x))return
 let path=Array.from({length:n},(_,i)=>seq[Math.min(seq.length-1,Math.floor((i+.5)*seq.length/n))])
 if(n===2)path=[seq[0],seq.at(-1)]
 let key=path.map(r=>r[1]).join('|')
 if(!seen.has(key)){seen.add(key);result.push(path)}
 }
 if(pathMode===3){let c=customPaths[m];return [same.map((r,i)=>rows[c[i]]?.[3+m]?rows[c[i]]:r)]}
 if(edge&&head)add([edge,head,edge])
 if(pathMode===2&&result.length)return result
 for(let p of [[wing,head,wing],[wing,trunk,wing],[head,neck,tail],[head,trunk,tail],[head,trunk,trunk],[edge,trunk,edge],[head,neck,trunk,tail],[head,wing,trunk],[by('前肢'),trunk,by('后腿')],[by('右后腿'),trunk,by('左后腿')],[head,by('背部'),tail],[sel,trunk,tail],[sel,head,wing],[sel,neck,trunk]]){
 if(p[0]===p.at(-1)&&!['翼','翼爪','锁翼刃','翼腕','前肢','触腕','爪'].includes(p[0]&&part(p[0])))continue
 add(p);add(p.slice().reverse())
 }
 if(!result.length){let b=keys.map(by).filter(Boolean);if(b.length>1){add(b);add(b.reverse())}}
 return result.length?result:[same]
}
function best(m,details=false){
 let top
 for(let path of routes(m)){let v=evaluatePath(path,m,details);if(!top||v.all>top.all)top=v}
 return top
}

// The absorption window cancels a single damage instance, not the full rotation.
function firstElement(mv,gun){
 if(config.move===2)return mv
 if(w===13)return gun[10].includes('贯通')?.4:1
 return [[1.5,1.5],[1,.5],[1.2,1.3],[1,.6],[1,1],[1,1],[1,1],[1.2,2],[1,1],[1,1],[.8,.7],[0,0],[0,0]][w][config.move]
}
const tagMap={head:/^头部/,neck:/颈部/,body:/躯干|胸|腹部|腰/,back:/背部|背鳍|冻凝壳|花瓣|水膜/,wing:/^翼$|翼腕|翼足/,edge:/锁翼刃|翼爪/,tail:/尾|臀|毒刺/,leg:/^腿|^前肢|^爪|^腕$|触腕/,rear:/^后腿|右后腿/,farRear:/左后腿/}
const partStates=new Map()
function rememberZones(){if(zone.length===2&&rows[zone[0]]&&rows[zone[1]]&&part(rows[zone[0]])===part(rows[zone[1]]))partStates.set(part(rows[zone[0]]),zone.slice())}
function setup(restore=false){
 let g=groups[target];lastFrame='';rows=db.slice(g[1]-1,g[1]-1+g[2]);keys=[...new Set(rows.map(part))];mapped={}
 for(let [k,re] of Object.entries(tagMap)){let found=keys.find(x=>re.test(x));if(found)mapped[k]=found}
 if(keys.includes('触腕'))mapped.rear='触腕'
 if(keys.includes('腿尖'))mapped.rear='腿尖'
 if(keys.includes('触角'))mapped.horn='触角'
 if(keys.includes('捕食口'))mapped.mouth='捕食口'
 if(keys.includes('口'))mapped.mouth='口'
 if(keys.includes('尾尖'))mapped.tip='尾尖'
 if(keys.includes('鼻'))mapped.mouth='鼻'
 if(keys.includes('爪'))mapped.claw='爪'
 if(keys.includes('翼足')&&keys.includes('翼'))mapped.edge='翼足'
 if(keys.includes('腕间膜'))mapped.web='腕间膜'
 if(keys.includes('水膜'))mapped.cover='水膜'
 if(keys.includes('背鳍'))mapped.back='背鳍'
 if(!restore)zone=[0,1].map(m=>{let valid=rows.filter(r=>r[3+m]&&r[2]=='常规'),r=valid.find(v=>v[1]=='锁翼刃 双刃')||valid.find(v=>part(v)=='头部')||valid[0]||rows.find(v=>v[3+m]);return rows.indexOf(r)})
 if(!restore){partStates.clear();customPaths=[[],[]];pathMode=1}
 if(target===4&&!restore)zone[0]=rows.findIndex(r=>r[1]=='锁翼刃 单刃')
 if(target===4&&(!restore||partStates.size===0))partStates.set('锁翼刃',['单刃','双刃'].map(k=>rows.findIndex(x=>x[1]==='锁翼刃 '+k)))
 rememberZones()
 let name=base(target);$('monster').innerHTML=list(names,names.indexOf(name));$('tier').innerHTML=opt(ind(groups,(_,i)=>base(i)==name).map(([v,i])=>[i,v[0].split(' / ')[1]]),target)
 model(/火龙|铠龙|赫猿|炎尾|蛸|桃毛/.test(name)?1:/巨戟|黑蚀|蜘蛛|泡狐|欧米茄|毒怪/.test(name)?2:0,name,keys);turn.children.filter(o=>o.userData.localPin).forEach(o=>turn.remove(o));view.classList.remove('placing');switchModel(name);reset3D()
 view.querySelectorAll('.pin').forEach(el=>el.remove())
 for(let [tag,label] of Object.entries(mapped)){let pin=document.createElement('button');pin.className='pin';pin.textContent=label;pin.dataset.tag=tag;pin.onclick=()=>pickTag(tag);view.appendChild(pin)}
 $('wire').innerHTML=Array.from(view.querySelectorAll('.pin'),()=>'<line/>').join('');$('type').innerHTML=list(types,w);loadGear()
}
function expandScene(b){let on=view.classList.toggle('fullscreen');b.textContent=on?'返回测伤':'⛶';document.body.style.overflow=on?'hidden':'';resize()}
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&!dlg.open&&view.classList.contains('fullscreen'))expandScene(view.querySelector('.focus'))})
function pickTag(k){let key=mapped[k]||(k=='farRear'?mapped.rear:null)||(/rear|leg|Rear/.test(k)?mapped.leg||mapped.rear:k=='edge'?mapped.wing:k=='neck'?mapped.head:null)||mapped.body
 if(!key)return;let choices=ind(rows,r=>part(r)==key&&r[3+mode]);let choice=choices.find(([r])=>r[2]=='常规')||choices[0];if(choice)pickPart(choice[1]);else toast('当前状态下这个部位不可用')}
function glowPart(key){if(localModel)return;for(let m of parts){if(!m.material.emissive)continue;let on=mapped[m.userData.tag]==key;if(on&&!m.original){m.original=m.material;m.material=m.original.clone();m.material.emissive.setHex(0x145963);m.material.emissiveIntensity=.49}else if(!on&&m.original){m.material.dispose();m.material=m.original;m.original=null}}}
function preparePhase(i){
 let row=rows[i],k=part(row)
 for(let j=0;j<2;j++){
 let alt=rows.findIndex(x=>part(x)==k&&x[3+j]&&x[2]=='常规')
 let special=rows.findIndex(x=>x[1]==k+' 高温'||x[1]==k+' 变形后')
 if(j&&row[2]=='常规'&&special>=0)zone[j]=special
 else if(row[3+j])zone[j]=i
 else if(alt>=0)zone[j]=alt
 }}
function pickPart(i){let prior=partStates.get(part(rows[i]));if(prior&&prior.every((v,i)=>rows[v]?.[3+i])){zone=prior.slice();update();strike()}else selectZone(i)}
function selectZone(i){preparePhase(i);rememberZones();update();strike()}
function changeState(j,v){zone[j]=+v;mode=j;rememberZones();update();strike()}
function phase(i){mode=i;update()}
function loadGear(){config=work[w]??=make(w);stats=calcStats()
 $('combo').innerHTML=list([...actions[w].map(r=>r[0]),'自定义循环'],config.move)
 $('gear').innerHTML=config.gear.map((_,i)=>{let v=item(i);return '<button class="gear" onclick="gearEdit('+i+')">'+svg(i)+'<div class="info"><small>'+['主武器','头部','胸部','手部','腰部','腿部','护石'][i]+'</small><b>'+esc(v[0])+'</b></div><div class="gems">'+v.slice(2,5).map((l,k)=>l?'<span class="gem '+(config.gems[i][k]<0?'empty':'')+'">'+l+'</span>':'').join('')+'</div>›</button>'}).join('')
 $('skills').innerHTML=stats.sk.map((v,i)=>v&&(i<25||i===25&&kind()==="bow")?'<span class="chip">'+skills[i]+'<b>'+v+'</b></span>':'').join('')||'<small>暂无已收录技能</small>'
 let g=stats.gun;$('stats').textContent='裸武器　攻击 '+g[5]+'　会心 '+pct(g[6])+'　'+g[7]+(g[8]||'')+'　'+(g[10]||g[9]+'斩')
 update()}
function update(){combo=getMove();cur=[best(0,true),best(1,true)];$('avgName').textContent='综合 DPS';let c=cur[mode],r=rows[zone[mode]],key=part(r),{gun}=stats
 view.classList.toggle('rage',!!mode);$('calm').classList.toggle('on',!mode);$('angry').classList.toggle('on',!!mode)
 $('status').textContent=base(target)+(localModel?'　/　本地模型 · 最近标记估算':'　/　Arkveld.stl');$('assetBtn').textContent=localModel?'模型设置':'导入模型'
 for(let pin of view.querySelectorAll('.pin')){pin.classList.toggle('sel',pin.textContent==key);pin.hidden=!rows.some(x=>part(x)==pin.textContent&&x[3+mode])}
 $('hitz').innerHTML=keys.map(k=>{let v=ind(rows,x=>part(x)==k&&x[3+mode]),choice=v.find(([x])=>x[2]=='常规')||v[0];return choice?'<button class="'+(key==k?'on':'')+'" onclick="pickPart('+choice[1]+')">'+k+'</button>':''}).join('')
 let physCol=combo.dtype,elCol=attr.indexOf(gun[7])?attr.indexOf(gun[7])+2:-1
 const columns=[...'斩打弹火水雷冰龙'],cellStyle=i=>i===physCol?'lit':i===elCol?'el':''
 $('meaning').textContent=key+' / '+['斩击','打击','射击'][physCol]+(elCol>0?' + '+gun[7]+'属性':'')
 glowPart(key)
 let compare=zone.map(idx=>rows[idx]).map(x=>part(x)==key?x:null)
 let table='<table aria-label="选中部位怒前怒后物理肉质和属性吸收"><thead><tr><th>阶段与状态</th>'+columns.map((v,i)=>'<th class="'+cellStyle(i)+'">'+v+'</th>').join('')+'</tr></thead><tbody>'
 for(let j of [0,1]){
 let options=ind(rows,x=>part(x)==key&&x[3+j]).map(([x,i])=>[i,x[1].slice(key.length).trim()||'常态'])
 table+='<tr class="'+(mode==j?'now':'')+'"><td>'+['怒前','怒后'][j]+(options.length?'<select id="state'+j+'" aria-label="'+['怒前','怒后'][j]+'部位状态" onchange="changeState('+j+',this.value)">'+opt(options,zone[j])+'</select>':'　无此部位')+'</td>'+columns.map((_,i)=>'<td class="'+cellStyle(i)+(compare[0]&&compare[1]&&compare[0][6+i]!=compare[1][14+i]?' diff':'')+'">'+(compare[j]?compare[j][6+8*j+i]:'—')+'</td>').join('')+'</tr>'}
 $('zoneTable').innerHTML=table+'</tbody></table>'+(key=='锁翼刃'?'<small>'+ (zone.some(i=>rows[i][1]==='锁翼刃 单刃/吸收')?(config.move===2?'自定义按单次命中，吸收时属性为 0。':'吸收仅首击按 0，后续按单刃 5 估算。'):'刃状态与发怒分开选择，默认单刃和双刃仅作对比。')+'</small>':'')+(!compare[0]||!compare[1]?'<small>— 表示该阶段无此部位，综合 DPS 采用另一阶段已选部位。</small>':'')
 $('focusInfo').innerHTML='<strong>'+r[1]+'　'+(mode?'怒后':'怒前')+'　'+fmt(c.all)+' / 轮</strong><br>'+columns.map((k,i)=>k+' '+r[6+mode*8+i]).join('　')
 $('flesh').textContent=(w>10?'弹':[4,5].includes(w)?'打':'斩')+'肉质 '+c.h+'　'+(gun[7]=='无'?'无属性':gun[7]+'吸收 '+c.a)+'　会心 '+pct(c.f)
 $('result').innerHTML='<div class="row"><h2>'+r[1]+'　<small>'+(mode?'怒后':'怒前')+' / '+types[w]+'</small></h2><small>'+combo.name+'　'+(combo.sec?combo.sec+' 秒':'待计时')+'</small></div><div class="kpis"><div><small>单轮期望伤害</small><div class="big" id="counter">'+fmt(c.all)+'</div></div><div><small>理想 DPS</small><div class="mid">'+fmt(c.dps)+'</div></div><div><small>有效攻击力</small><div class="mid">'+fmt(stats.raw+4*stats.agi*mode)+'</div></div></div><div class="track"><i style="width:'+pct(c.phys/(c.all||1))+'"></i><i style="width:'+pct(c.element/(c.all||1))+'"></i></div><div class="row num"><small style="color:var(--mint)">物理 '+fmt(c.phys)+'</small><small>追加 '+config.boost[11]+'</small><em>属性 '+fmt(c.element)+'</em></div>'
 $('time').innerHTML='<small>'+(config.time[config.move]?'手填时间':'示例耗时')+'</small><em>'+(combo.sec?combo.sec+' 秒 / 轮':'请填秒数')+'</em>'
 $('split').innerHTML=cur.map((m,i)=>'<div class="row" style="margin-top:11px"><small>'+['怒前','怒后'][i]+'　'+rows[zone[i]][1]+'</small><b>'+fmt(m.dps)+'</b></div>').join('')
 $('rate').value=rate;$('ratio').textContent=rate+'%';$('avg').textContent=combo.sec?fmt(cur[0].dps*(1-rate/100)+cur[1].dps*rate/100):'—'
 let rank=ind(rows,x=>x[3+mode]&&(wound||!['伤口','白痕','弱点'].includes(x[2]))).map(([x,i])=>[i,x[1],score(x,mode).all]).sort((x,y)=>y[2]-x[2])
 $('rank').innerHTML=rank.slice(0,6).map(([i,name,v])=>'<button class="rank" onclick="selectZone('+i+')"><span>'+name+'</span><i><u style="width:'+pct(v/(rank[0][2]||1))+'"></u></i><b>'+fmt(v)+'</b></button>').join('')
 $('wounds').classList.toggle('on',wound);drawAnalysis();store('last',pack())}
function strike(){if(!matchMedia('(prefers-reduced-motion: reduce)').matches){$('sweep').animate([{opacity:0,transform:'translateX(-110%)'},{opacity:.8,offset:.48},{opacity:0,transform:'translateX(110%)'}],{duration:540});document.querySelectorAll('#route tbody tr').forEach((x,i)=>x.animate([{background:'#68ccaa55'},{background:'transparent'}],{duration:450,delay:75*i}))}hit=performance.now()/1000;let el=document.createElement('div'),pin=document.querySelector('.pin.sel');el.className='float';el.textContent=fmt(cur[mode].all);el.style.top=pin?.style.top||'48%';el.style.left=pin?.style.left||'44%';view.appendChild(el);setTimeout(()=>el.remove(),1300);$('result').animate([{background:'#22574c'},{background:'#152b30'}],{duration:520})}
function resetGear(){fireMode=0;work[w]=make(w);loadGear()}
$('type').onchange=e=>{w=+e.target.value;loadGear()};$('monster').onchange=e=>{let n=names[+e.target.value],tier=groups[target][0].split(' / ')[1];target=groups.findIndex(v=>v[0]==n+' / '+tier);if(target<0)target=groups.findIndex(v=>v[0].startsWith(n+' / '));setup()}
$('tier').onchange=e=>{target=+e.target.value;setup()};$('rate').oninput=e=>{rate=+e.target.value;update()};$('combo').onchange=e=>{config.move=+e.target.value;update();if(config.move==2)timing()}
for(let i=0;i<39;i++){let p=document.createElement('i');p.className='spark';p.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*110+'%;animation-delay:-'+Math.random()*6+'s';view.appendChild(p)}

;
const savedModels=new Map()
let localModel=null,anchorPick='',modelLoading=false
function chooseModel(){
 modal(base(target)+'的模型','<p>选择你有权使用的二进制 STL 或单文件 GLB 2.0，贴图和网格须内嵌。使用静态姿态，不加载外部资源、Draco 或 KTX2 压缩内容。</p><input type="file" id="asset" accept=".stl,.glb,model/gltf-binary"><p id="assetMsg"></p>'+(localModel?'<p>当前文件　'+esc(localModel.title)+'</p><button type="button" onclick="placeParts()">标定部位</button> <button type="button" onclick="dropModel()">恢复内置模型</button>':'')+'<p>仅本页保留模型。重开网页时重新选择同一文件可尝试恢复标记。分享码不包含模型和标记。</p>')
 const name=base(target)
 $('asset').onchange=async e=>{
 let f=e.target.files[0];if(!f||modelLoading)return;modelLoading=true
 let msg=$('assetMsg');msg.textContent='正在本地解析…'
 try{
 if(f.size>128*1024*1024)throw Error('请先将模型简化至 128 MB 以内')
 let buf=await f.arrayBuffer(),data=new DataView(buf),obj,meta={}
 if(/\.stl$/i.test(f.name)){
 let count=data.getUint32(80,true)
 if(!count||84+count*50!==buf.byteLength||count>1800000)throw Error('请使用不超过 180 万面的二进制 STL')
 let geo=new T.BufferGeometry(),arr=new Float32Array(count*9)
 for(let i=0;i<count;i++)for(let j=0;j<9;j++){let v=data.getFloat32(96+50*i+j*4,true);if(!Number.isFinite(v))throw Error('坐标无效');arr[i*9+j]=v}
 geo.setAttribute('position',new T.BufferAttribute(arr,3));geo.rotateX(-Math.PI/2);geo.computeVertexNormals()
 obj=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xb3c5c5,roughness:.6,metalness:.17,side:T.DoubleSide}))
 }else{
 if(data.getUint32(0,true)!=0x46546c67||data.getUint32(4,true)!=2||data.getUint32(16,true)!=0x4e4f534a)throw Error('需要 GLB 2.0 文件')
 meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,data.getUint32(12,true))))
 if([...(meta.buffers||[]),...(meta.images||[])].some(v=>v.uri&&!v.uri.startsWith('data:')))throw Error('请将贴图和数据内嵌到 GLB 文件')
 if((meta.extensionsRequired||[]).some(x=>/draco|meshopt|basisu/i.test(x)))throw Error('需要未压缩的网格及 PNG 或 JPEG 贴图')
 let manager=new T.LoadingManager();manager.setURLModifier(url=>{if(!/^(data:|blob:)/.test(url))throw Error('仅支持内嵌资产');return url})
 obj=(await new OfflineLoader(manager).parseAsync(buf,'')).scene}
 let box=new T.Box3().setFromObject(obj),size=box.getSize(V()),mid=box.getCenter(V()),scale=Math.min(7.5/Math.hypot(size.x,size.z),4.15/size.y)
 if(!isFinite(scale)||scale<=0)throw Error('未找到可见几何体')
 let root=new T.Group(),meshes=[]
 root.add(obj);obj.position.sub(mid);root.scale.setScalar(scale);root.position.y=-1.52+size.y*scale/2;obj.traverse(x=>{if(x.isMesh)meshes.push(x);if(x.isLight)x.visible=false})
 if(!meshes.length)throw Error('未找到三角网格')
 let id='pins:'+name+':'+f.name+':'+f.size+':'+f.lastModified
 if(!dlg.open||!msg.isConnected||base(target)!=name)return
 let embedded=meta.asset?.generator==='Arkveld.stl web preview'&&meshes.length===7
 if(embedded&&name==="锁刃龙"){dlg.close();disposeLocal(savedModels.get(name));savedModels.delete(name);setup(true);toast('已载入内置的同款分区模型');return}
 disposeLocal(savedModels.get(name));savedModels.set(name,{root,meshes,title:f.name,id,points:store(id)||{}})
 dlg.close();setup(true);placeParts()
 }catch(err){msg.textContent='加载失败。'+err.message}finally{modelLoading=false}
 }
}
function disposeLocal(m){if(!m)return;turn.remove(m.root);m.meshes.forEach(o=>{o.geometry.dispose();for(let a of [o.material].flat()){Object.values(a).filter(x=>x?.isTexture).forEach(x=>x.dispose());a.dispose()}})}
function dropModel(){disposeLocal(localModel);savedModels.delete(base(target));dlg.close();setup(true)}
function switchModel(name){
 if(localModel){turn.remove(localModel.root);if(!savedModels.has(name)){disposeLocal(localModel);savedModels.clear()}}
 localModel=savedModels.get(name)||null;anchorPick='';$('binding').hidden=true;hero.visible=!localModel
 if(!localModel)return
 turn.add(localModel.root);localModel.root.position.x=0;parts=localModel.meshes;marks={};mapped={}
 for(let [i,k] of keys.entries())if(localModel.points[k]){
 let marker=new T.Object3D();marker.position.fromArray(localModel.points[k]);turn.add(marker);marker.userData.localPin=true;marks['pt'+i]=marker;mapped['pt'+i]=k}
}
function placeParts(){
 dlg.close();$('binding').hidden=false;view.classList.remove('noPins');view.classList.add('placing')
 anchorPick=keys.find(x=>!localModel.points[x])||keys[0]
 renderBinding()
}
function renderBinding(){
 $('binding').innerHTML='<div class="row"><b>标记部位</b><select id="whichPart">'+opt(keys.map(k=>[k,(localModel.points[k]?'✓ ':'')+k]),anchorPick)+'</select><button class="primary" onclick="finishPlace()">完成</button></div><small>选部位后点模型表面。拖动可旋转。重复点击可重设位置。</small>'
 $('whichPart').onchange=e=>anchorPick=e.target.value
}
function finishPlace(){anchorPick='';view.classList.remove('placing');setup(true)}
function hitLocal(h){
 let point=turn.worldToLocal(h.point.clone())
 if(anchorPick){
 let k=anchorPick;localModel.points[k]=point.toArray();store(localModel.id,localModel.points)
 setup(true);placeParts();toast('已标记'+k)
 if(keys.every(x=>localModel.points[x]))finishPlace()
 return
 }
 let it=Object.keys(marks).sort((x,y)=>marks[x].position.distanceToSquared(point)-marks[y].position.distanceToSquared(point))[0]
 if(it)pickTag(it);else placeParts()
}

;
let dlg=$('modal'),draft
const field=(title,tag)=>'<label class="field"><span>'+title+'</span>'+tag+'</label>',number=(k,v,min=0,max=99999,step='any')=>'<input required id="'+k+'" type="number" value="'+v+'" min="'+min+'" max="'+max+'" step="'+step+'">',val=id=>Number($(id).value)
function modal(title,body,submit){dlg.innerHTML='<div class="row"><h2>'+title+'</h2><button onclick="dlg.close()">关闭</button></div><form>'+body+(submit?'<button class="primary full" style="margin-top:15px">应用</button>':'')+'</form>';dlg.querySelector('form').onsubmit=e=>{e.preventDefault();if(submit){submit();dlg.close()}};if(!dlg.open)dlg.showModal()}
const gearType=(i,weapon=w)=>[types[weapon],...slots,'护石'][i],gemType=(i,j)=>i==0||i==6&&j==0?'武器珠':'防具珠'
function gearEdit(i){
 let kind=gearType(i),all=ind(catalog,x=>x[1]==kind&&(!x[0].startsWith('自定护石')||x[0].includes(types[w]))).map(([e,j])=>[j,e[0]+(i==0?'　攻 '+e[5]:'' )])
 let id=config.gear[i]
 modal('选择'+kind,field('搜索名称','<input id="find" type="search" placeholder="输入装备名称">')+field('装备','<select id="choice">'+opt(all,id)+'</select>')+'<div id="sub"></div>',()=>{let e=catalog[id];config.gear[i]=id;config.gems[i]=[0,1,2].map(j=>$('gem'+j)?val('gem'+j):-1);if(i===0&&config.ammo&&!ammo[id]?.[config.ammo]&&w!==13)config.ammo='';if(e[0].startsWith('自定')){if(i)config.charm=skills.map((_,j)=>val('char'+j));else config.raw=config.raw.map((_,j)=>val('raw'+j))}loadGear()})
 function refresh(){
 let e=catalog[id],body='<p>'+esc(e[11]||'无固定技能')+(i?'':'　'+e[9]+'　'+e[10]+'　'+e[7]+(e[8]||''))+'</p>'
 if(e[0].startsWith('自定')){if(!i)body+='<div class="pair">'+['真攻击','会心 %','面板属性','属性','斩味'].map((k,j)=>field(k,j<3?number('raw'+j,config.raw[j],j==1?-100:0,j==1?100:5000):'<select id="raw'+j+'">'+list(j==3?attr:sharp,config.raw[j])+'</select>')).join('')+'</div>'
 else body+='<p>随机护石请按实际合计等级录入，包括珠子。</p><div class="pair">'+skills.map((k,j)=>field(k,number('char'+j,config.charm[j],0,5,1))).join('')+'</div>'}
 for(let j=0;j<3;j++){let size=e[j+2];if(!size)continue;let gems=ind(catalog,g=>g[1]==gemType(i,j)&&g[2]>0&&g[2]<=size).map(([g,q])=>[q,g[0]]);body+=field('孔位 '+(j+1)+'　等级 '+size,'<select id="gem'+j+'">'+opt([[-1,'不镶嵌'],...gems],config.gems[i][j])+'</select>')}
 $('sub').innerHTML=body}
 $('find').oninput=e=>{let arr=all.filter(x=>x[1].includes(e.target.value.trim()));$('choice').innerHTML=opt(arr,id);dlg.querySelector('.primary').disabled=!arr.length;if(arr.length){id=val('choice');refresh()}else $('sub').innerHTML='<p>没有匹配的装备</p>'}
 $('choice').onchange=()=>{id=val('choice');refresh()};refresh()
}
function bonus(){let tags=['额外真攻击','额外会心 %','额外面板属性','精神抖擞覆盖 %','逆袭覆盖 %','巧击覆盖 %','无伤覆盖 %','苍雷覆盖 %','黑蚀克服 %','物理倍率 %','属性倍率 %','每轮追加伤害','贯通瓶段数']
modal('增益与覆盖率','<p>按当前武器保存。连击默认满层，霸主之魂默认未消耗。弩强四、炽热化、属性变换等未计入。条件攻击按平均面板，条件会心按独立状态组合。</p><div class="pair">'+field('力量解放覆盖 %',number('latent',config.latent??0,0,100))+field('连击状态','<select id="burst">'+opt([[0,'未发动'],[1,'首击后'],[2,'五击后']],config.burst??2)+'</select>')+field('霸主之魂','<select id="guts">'+opt([[1,'未消耗'],[0,'已消耗']],config.guts===false?0:1)+'</select>')+tags.slice(0,w==13?13:12).map((x,j)=>field(x,number('bn'+j,config.boost[j],j==12?1:0,j==12?8:j>=3&&j<=8?100:9999,j==12?1:'any'))).join('')+'</div>',()=>{config.latent=val('latent');config.burst=val('burst');config.guts=!!val('guts');config.boost=config.boost.map((v,j)=>$('bn'+j)?val('bn'+j):v);loadGear()})}
function timing(){let j=config.move,k=combo.k,ts=k&&k!=='bow'?(config.durations??={}):config.time,key=ts===config.time?j:k;modal('循环参数','<p>'+combo.name+'　'+scope[w]+'</p><p>总动作值 '+fmt(combo.mv)+'　总属性补正 '+fmt(combo.em)+'</p>'+field('单轮秒数，填 0 使用示例值',number('sec',ts[key]||0))+'<div class="pair">'+field('录像总帧数','<input id="frames" type="number" min="1">')+field('帧率',number('fps',60,1))+'</div>'+(j==2?field('整轮总动作值',number('mv',config.custom[0]))+field('整轮总属性补正',number('ele',config.custom[1])):'')+'<p>填写帧数后以帧数 ÷ 帧率为准。请从本轮起手量到下一轮相同起手，包括回到起手的必要时间。</p>',()=>{ts[key]=val('frames')?+(val('frames')/val('fps')).toFixed(4):val('sec');if(j==2)config.custom=[val('mv'),val('ele')];update()})}
function pack(){return clone({w,target,mode,rate,zone,config,pathMode,fireMode,customPaths,states:[...partStates.values()]})}
function encode(b){return btoa(JSON.stringify(b))}
function restore(b){let n=(x,l=1e5)=>Number.isFinite(x)&&x>=0&&x<=l,idx=(x,k)=>Number.isInteger(x)&&n(x,k-1)
 if(!b||!idx(b.w,14)||!idx(b.target,groups.length)||!idx(b.mode,2)||!n(b.rate,100))throw Error()
 let g=groups[b.target],c=b.config,check=(v,k)=>Array.isArray(v)&&v.length===k
 if(!check(b.zone,2)||!b.zone.every((x,j)=>idx(x,g[2])&&db[g[1]-1+x][3+j])||!idx(c.move,3))throw Error()
 for(let [k,len] of Object.entries({time:3,boost:13,raw:5,charm:skills.length,custom:2,gear:7}))if(!check(c[k],len)||!c[k].every((x,j)=>k=='raw'&&j==1?n(x+100,200):n(x)))throw Error()
 if(!idx(c.raw[3],6)||!idx(c.raw[4],8)||!idx(c.boost[12]-1,8)||!c.charm.every(x=>idx(x,6))||!check(c.gems,7))throw Error()
 if(c.ammo&&!['dragonShot','pierce','fire','water','ice','dragon','thunder'].includes(c.ammo))throw Error()
 if(c.durations&&Object.values(c.durations).some(x=>!n(x)))throw Error()
 if([c.gunHits,c.dpHits].some(x=>x!=null&&!idx(x-1,20))||!n(c.latent??0,100)||!idx(c.burst??2,3))throw Error()
 c.gear.forEach((v,i)=>{if(!idx(v,catalog.length))throw Error();let item=catalog[v];if(!item||item[1]!=gearType(i,b.w)||!check(c.gems[i],3)||!c.gems[i].every((x,j)=>x==-1||idx(x,catalog.length)&&catalog[x][1]==gemType(i,j)&&catalog[x][2]<=item[j+2]))throw Error()})
 ;({w,target,mode,rate,zone}=clone(b));work[w]=clone(c);partStates.clear();fireMode=idx(b.fireMode,3)?b.fireMode:0;pathMode=idx(b.pathMode,4)?b.pathMode:1;
 if(!check(b.customPaths,2)||!b.customPaths.every((p,j)=>Array.isArray(p)&&p.length<=20&&p.every(v=>idx(v,g[2])&&db[g[1]-1+v][3+j])))throw Error()
 customPaths=clone(b.customPaths);for(let pair of b.states||[]){if(!check(pair,2)||!pair.every((v,j)=>idx(v,g[2])&&db[g[1]-1+v][3+j]))throw Error();partStates.set(part(db[g[1]-1+pair[0]]),pair)}
 setup(true)}
function share(){let code=encode(pack()),link='https://jolly-oasis-9ppt.here.now/#'+code
 modal('分享配装','<p>'+(location.protocol.startsWith('http')?'对方打开链接即可还原当前目标和配装。':'将这个网页文件和配装码一起发给朋友。对方打开文件，在「我的配装」中粘贴配装码即可。')+'</p><textarea rows="5" readonly id="code">'+esc(link)+'</textarea><button type="button" class="primary full" onclick="copyCode()">复制'+(link==code?'配装码':'链接')+'</button>')}
async function copyCode(){try{await navigator.clipboard.writeText($('code').value)}catch{$('code').select();if(!document.execCommand('copy'))return}dlg.close();toast('已复制')}
let libraryData=store('saves')||[]
function saveBuild(){modal('保存当前配装',field('名称','<input maxlength="54" required id="name" value="'+base(target)+' · '+types[w]+' '+(libraryData.length+1)+'">')+'<p>保存在当前浏览器。换设备前请复制配装码。</p>',()=>{libraryData.unshift({name:$('name').value,b:pack(),d:fmt(cur[mode].dps)});toast(store('saves',libraryData)?'已保存至我的配装':'仅本次打开有效，请复制配装码')})}
function library(){modal('我的配装',libraryData.map((v,i)=>'<div class="section"><b>'+esc(v.name)+'</b><div class="row"><small>'+esc(groups[v.b.target][0])+'　'+types[v.b.w]+'　'+esc(v.d)+' DPS</small><div><button type="button" onclick="restore(libraryData['+i+'].b);dlg.close()">载入</button> <button type="button" onclick="removeSave('+i+')">删除</button></div></div></div>').join('')+'<div class="section">'+field('导入朋友的配装','<textarea id="import" rows="3" placeholder="粘贴配装码或分享链接"></textarea>')+'<button type="button" class="primary full" onclick="importCode()">导入配装</button><em id="err"></em></div>')}
function importCode(){try{restore(JSON.parse(atob($('import').value.trim().split('#').pop())));dlg.close()}catch{$('err').textContent='配装码不完整或不兼容，请重新复制。'}}
function removeSave(i){if(confirm('删除这条本地配装？')){libraryData.splice(i,1);store('saves',libraryData);library()}}
const optionsForShooting=()=>w===13?[['',stats.gun[10].includes('贯通')?'贯通瓶':'无瓶'],['dragonShot','龙之箭']]:[['','通常弹'],...Object.entries(allAmmo()).filter(([k])=>optionNames[k]).map(([k,[lv]])=>[k,optionNames[k]+' Lv.'+lv])]
function setAmmo(v){config.ammo=v;if(v)config.move=0;loadGear()}
function changeHits(num){
 let k=combo.k==='bow'?'boost':combo.k==='dragonShot'?'dpHits':'gunHits'
 if(k==='boost')config.boost[12]=num;else config[k]=num;update()
}
function editPath(m,i,r){
 customPaths=cur.map(c=>c.path.map(x=>rows.indexOf(x)));customPaths[m][i]=r;pathMode=3;update()
}
function routeMode(v){if(v===3)customPaths=cur.map(c=>c.path.map(x=>rows.indexOf(x)));pathMode=v;update()}
function drawAnalysis(){
 $('avgName').textContent='综合 DPS';let c=cur[mode],route=combo.k,ground=base(target)==='锁刃龙',shooting=w>=11&&config.move!==2
 $('shoot').hidden=!shooting
 $('shoot').innerHTML=shooting?field(w===13?'瓶与招式':'弹种 · 非速射','<select onchange="setAmmo(this.value)" id="ammo">'+opt(optionsForShooting(),config.ammo||'')+'</select>'):''
 $('combo').disabled=!!route&&route!=='bow'
 if($('combo').disabled)$('combo').innerHTML='<option>'+combo.name+'</option>'
 else $('combo').innerHTML=list([...actions[w].map(x=>x[0]),'自定义循环'],config.move)
 $('power').value=fireMode
 $('route').hidden=!route
 $('status').classList.toggle('external',!!localModel||!ground)
 $('roarControls').hidden=!!localModel||!ground
 if(ground&&!stlMesh&&!localModel){$('status').classList.add('external');$('status').textContent=modelError?'使用体型示意':'正在加载王锁模型…';$('roarControls').hidden=true}if(!ground&&!localModel)$('status').textContent=base(target)+'　/　体型示意 · 可导入模型'
 $('notice').textContent=groups[target][4]+' '+(ground?'锁翼刃形态与愤怒可分别设置。':groups[target][5])
 $('time').innerHTML='<small>'+((route&&route!=='bow'?config.durations?.[route]:config.time[config.move])?'指定用时':'示例耗时')+'</small><em>'+(combo.sec?combo.sec+' 秒 / 轮':'需填写时间')+'</em>'
 $('typeLabel').textContent=types[w]+' · '+(fireMode?fireMode===1?'猫火':'火场怪力 Lv.'+stats.sk[21]:'不开火')
 if(!route)return
 let style=route==='bow'?'平射最多 8 跳，刚射和刚连射最多 6 跳。前六行合并各招同序号的命中，假设所有箭共用路径。':route==='dragonShot'?'龙之箭按斩肉质。20 跳是输入上限，未验证实际可达段数。':route==='pierce'?'贯穿弹按单发非速射。16 跳是试算上限，请按距离和弹级填入实际段数。':'单发非速射，属性计算使用当前攻击力。'
 let paths=routes(mode).map(p=>evaluatePath(p,mode)).sort((a,b)=>b.all-a.all)
 let valid=ind(rows,x=>x[3+mode]).map(([x,j])=>[j,x[1]])
 let label=p=>p.map(x=>x[1]).reduce((a,k)=>{if(a.at(-1)?.[0]===k)a.at(-1)[1]++;else a.push([k,1]);return a},[]).map(([k,n])=>k+(n>1?' ×'+n:'')).join(' → ')
 $('route').innerHTML='<div class="row"><h2>贯通路径</h2><em>'+['怒前','怒后'][mode]+' · '+c.lines.reduce((s,r)=>s+r.count,0)+' 次命中</em></div><div class="routeBar">'+field('路径方案','<select id="pathMode" onchange="routeMode(+this.value)">'+opt([[1,'候选路径择优'],...(keys.includes('锁翼刃')?[[2,'锁翼刃 → 头 → 锁翼刃']]:[]),[0,'固定选中部位'],[3,'逐跳自定义']],pathMode)+'</select>')+field('跳数','<select id="hitNum" onchange="changeHits(+this.value)">'+opt(Array.from({length:combo.max},(_,i)=>[i+1,i+1+' 跳']),combo.num)+'</select>')+'</div><div class="trail">'+label(c.path)+'</div><div class="scroll"><table><thead><tr><th>跳 / 次</th><th>命中部位</th><th>肉质</th><th>吸收</th><th>弱特</th><th>会心</th><th>物理</th><th>属性</th></tr></thead><tbody>'+c.lines.map((s,i)=>'<tr style="--i:'+i+'"><td>'+(i+1)+' / '+s.count+'</td><td><select aria-label="第'+(i+1)+'跳" onchange="editPath('+mode+','+i+',+this.value)">'+opt(valid,rows.indexOf(s.r))+'</select></td><td>'+s.meat+'</td><td>'+s.abs+'</td><td>+'+pct(s.bonus)+'</td><td>'+pct(s.cf)+'</td><td>'+fmt(s.ph)+'</td><td>'+fmt(s.et)+'</td></tr>').join('')+'</tbody></table></div><small>'+style+' 切换部位不重置衰减。可在两种怒态分别改每一跳。'+(pathMode===1?' 每阶段比较 '+paths.length+' 条候选，未验证体积、弹速与射线交点。':'')+'</small><details><summary>路径比较与系数</summary>'+paths.slice(0,6).map(p=>'<div class="row"><small>'+label(p.path)+'</small><b>'+fmt(p.all)+'</b></div>').join('')+'<p>每跳总动作值 / 总属性补正</p><small>'+c.lines.map(x=>+x.v.toFixed(4)+' / '+ +x.e.toFixed(4)).join('　·　')+'</small></details>'
 $('result').querySelector('h2').firstChild.nodeValue='贯通合计　'
 $('split').innerHTML=cur.map((x,i)=>'<div class="row pathLabel"><small>'+['怒前','怒后'][i]+'　'+label(x.path)+'</small><b>'+fmt(combo.sec?x.dps:x.all)+'</b></div>').join('')
 $('avgName').textContent=combo.sec?'综合 DPS':'综合单发伤害'
 if(!combo.sec)$('avg').textContent=fmt((cur[0].all*(100-rate)+cur[1].all*rate)/100)
 $('focusInfo').innerHTML='<strong>'+fmt(c.all)+' / 轮</strong><br>'+label(c.path)
 $('flesh').textContent='逐跳肉质、吸收和会心见路径表'
}
function showSkills(){
 let current={}
 for(let id of config.gear.concat(config.gems.flat()))for(let [name,l] of pieces[id]||[])current[name]=(current[name]||0)+l
 skills.forEach((s,i)=>{if(stats.sk[i])current[s]=stats.sk[i]})
 modal('技能核对 · '+types[w],'<p>仅高亮的效果进入公式。技能库列出名称与等级，未实现的特效可在增益设置中手填，避免重复。</p><input id="query" placeholder="搜索全部 '+report.skills+' 项技能" oninput="document.querySelectorAll(\'.skillRow\').forEach(x=>x.hidden=!x.dataset.name.includes(this.value.trim()))">'+Object.keys(ranks).sort((a,b)=>(current[b]||0)-(current[a]||0)).map(k=>{
 let idx=skills.indexOf(k),n=current[k]||0,on=idx>=0&&(idx<25||idx===25&&combo.k==='bow'),sv=ranks[k]
 return '<details class="skillRow" data-name="'+esc(k)+'"><summary>'+esc(k)+' '+(n?'Lv.'+n:'')+'　'+(on?'<em>公式已接入</em>':'<small>只列说明</small>')+'</summary>'+sv.map((x,i)=>'<p>'+ (i+1)+'　'+esc(x||'—')+'</p>').join('')+'</details>'}).join(''))
}
function about(){
 modal('数据依据与边界','<h2>'+groups[target][0]+'</h2><p>'+groups[target][4]+' '+groups[target][5]+'</p><p>'+report.monsters+' 种怪物 · '+report.targets+' 组难度 · '+report.zones+' 个部位状态。未单列发怒数值时沿用同肉质，当前怒补 ×'+groups[target][3]+'。王锁双刃 20、单刃 5。仅在选择吸收行时，按入射侧和出射侧各首次接触属性无效估算，不模拟解放进度。左右状态可逐跳改。</p><p>会心逐跳取原物理肉质 ≥45 的弱特加成，伤口另加伤口项。白痕不算开放伤口。特殊状态缺少匹配的基础行时用同部位常规行估算。条件会心按独立覆盖组合后封顶。负会心按 0.75 倍。</p><p>物理按攻击、动作值、对应肉质、会心期望与斩味计算。属性按属性值、补正与吸收计算。开火默认猫饭 ×1.35 或火场怪力按等级，乘武器基础攻击，不乘固定加值，不叠加，无伤关闭。霸主之魂按未消耗计算。混合攻击上限、逐击取整和个别技能联动未经实机验证。</p><p>'+scope[w]+'。弓非贯通瓶按无瓶处理。弩可选贯穿与属性弹，按非速射单发，弹匣、装填和距离请计入循环。路径只比较假定能命中的序列。示例时间非逐帧实测。综合值按怒占比加权。</p><p>技能页显示接入范围，属性会心按大剑、大锤、笛、重弩每级 7%，其余 5% 估算，部分武器分类资料有分歧。强四射击只在贯通瓶循环按十瓶平均处理，假设第 4、6 发同时享受属性 1.05。属性变换、炽热化等额外效果未自动加入。模型分区是示意，游戏判定以实测为准。</p><div class="sources">'+[['装备及技能','https://wilds.mhdb.io/'],['技能倍率','https://kuroyonhon.com/mhwilds/program/skill.php'],['当前怪物','https://kuroyonhon.com/mhwilds/monster/'+groups[target][6]+'.php'],['当前动作','https://kuroyonhon.com/mhwilds/memo/'+(w+3)+'.php'],['属性弹公式','https://kuroyonhon.com/mhwilds/memo/25.php'],['弹药属性','https://www.hasmine-tokuiten.com/calculators/damage-calculator'],['猫火实测','https://detail.chiebukuro.yahoo.co.jp/qa/question_detail/q11314947596'],['属性会心','https://wildsbuilds.com/wiki/skills/critical-element/'],['强四射击','https://bacchigames.club/monsterhunterwilds/mhwildsforthshot.html'],['战羽鹰','https://www.bilibili.com/video/BV1DvvfBTED5/']].map(([s,url])=>'<a href="'+url+'" target="_blank" rel="noopener">'+s+'</a>').join('')+'</div>')
}
function models(){modal('模型图鉴 · Cults3D','<p>王锁使用已提供的模型，其余为按体型绘制的部位示意。下列为候选页面，价格和展示许可需按作者说明核对。可在模型区导入单文件 GLB 或二进制 STL，仅在本机显示。</p>'+modelList)}

const presets=['开荒','通用校服','竞速实录','理论优选'],mySlots=store('wardrobe')||{}
function beginner(){
 let c=make(w)
 c.gear=[catalog.findIndex((x,i)=>x[1]===types[w]&&rarity[i]===1&&x[0].startsWith('希望')),...slots.map(s=>catalog.findIndex((x,i)=>x[1]===s&&rarity[i]===1&&x[0].startsWith('炎尾龙'))),ix('未装备护石')]
 c.gems=c.gear.map(()=>[-1,-1,-1]);return c
}
function wardrobe(){
 let local=mySlots[w]||[]
 modal(types[w]+' · 配装方案',presets.map((k,i)=>{
 let s=local[i],b=s?.c||(i===0?beginner():i===1?make(w):null)
 return '<section class="section"><div class="row"><h2>'+k+'</h2><em>'+(s?esc(s.label):['入门示例','通用示例','等待成绩来源','按本次目标计算'][i])+'</em></div><p>'+(b?b.gear.map(x=>esc(catalog[x][0])).join(' · '):i===2?'可存入实战配装、通关时间、规则与录像链接。暂未核实最快纪录。':'按当前怪物、怒占比、循环和路径比较候选，分开火与不开火。')+'</p><div class="row">'+(b?'<button type="button" onclick="useSlot('+i+')">载入</button>':'')+(i===3?'<button type="button" onclick="recommend()">重新计算</button>':'')+'<button type="button" onclick="saveSlot('+i+')">存入当前配装</button></div></section>'
 }).join('')+'<p>每种武器独立保存四套，存在当前浏览器。换怪物会保留装备，重新计算伤害。</p>')
}
function saveSlot(i){
 modal('保存到'+types[w]+' · '+presets[i],field(i===2?'成绩、规则与录像来源':'方案备注','<input id="slotLabel" required maxlength="300" value="'+esc(i===2?'':groups[target][0])+'">')+'<p>只替换本武器的这个位置。</p>',()=>{(mySlots[w]??=[])[i]={c:clone(config),label:$('slotLabel').value,fireMode};toast(store('wardrobe',mySlots)?'方案已保存':'仅本次会话有效')})
}
function useSlot(i){let s=mySlots[w]?.[i];fireMode=s?.fireMode||0;work[w]=s?clone(s.c):i===0?beginner():make(w);dlg.close();loadGear()}
const foundations=[
 ['海龙头盔β','狱焰蛸铠甲γ','煌雷龙腕甲γ','海龙腰甲β','黑蚀龙护腿β'],
 ['锁刃龙头盔γ','狱焰蛸铠甲γ','巨戟龙腕甲β','冻峰龙腰甲γ','巨戟龙护腿β'],
 ['女王耳饰α','锁刃龙铠甲γ','苍世武士【袖】α','冻峰龙腰甲γ','海龙护腿β'],
 ['锁刃龙头盔γ','巨戟龙铠甲β','巨戟龙腕甲β','冻峰龙腰甲γ','锁刃龙护腿γ'],
 ['女王耳饰α','狱焰蛸铠甲γ','锁刃龙腕甲γ','冻峰龙腰甲γ','黑蚀龙护腿β'],
 ['锁刃龙头盔γ','锁刃龙铠甲γ','护锁刃龙腕甲β','黑蚀龙腰甲β','黑蚀龙护腿β'],
 ['狱焰蛸头盔γ','冻峰龙铠甲γ','锁刃龙腕甲γ','黑蚀龙腰甲β','黑蚀龙护腿β'],
 ['海龙头盔β','巨戟龙铠甲β','苍世武士【袖】α','冻峰龙腰甲γ','冻峰龙护腿γ']
].map(p=>p.map(ix))
const decorations=['攻击','看破','超会心','弱点特效','挑战者','精神抖擞','逆袭','巧击','无伤','无我之境','连击','火场怪力','贯穿弹·龙之箭强化','散弹·刚射强化','通常弹·通常箭强化',...skills.slice(9,14)].map(k=>skills.indexOf(k))
const gemList=skills.map((key,i)=>ind(catalog,x=>x[1].endsWith('珠')&&x[12+i]&&x[2]&&pieces[ix(x[0])]?.length===1).map(([x,j])=>j).sort((a,b)=>catalog[b][12+i]-catalog[a][12+i]))
function decorate(ids,priority,kind){
 let levels=skills.map((_,k)=>ids.reduce((n,i)=>n+(catalog[i][12+k]||0),0)),out=ids.map(()=>[-1,-1,-1])
 let holes=ids.flatMap((id,i)=>catalog[id].slice(2,5).map((size,j)=>[size,i,j])).filter(h=>h[0]).sort((a,b)=>a[0]-b[0])
 for(let k of priority){
 let limit=[5,5,5,5,5,3,3,5,5,3,3,3,3,3,4,4,3,1,1,5,1,5][k]
 if(k===16&&levels[15]<2)continue
 for(let [size,i,j] of holes){
 if(out[i][j]>=0||levels[k]>=limit)continue
 let gem=gemList[k].find(q=>catalog[q][1]===kind&&catalog[q][2]<=size)
 if(gem!==undefined){out[i][j]=gem;levels[k]+=catalog[gem][12+k]}
 }}
 return out
}
function recommend(){
 const saved={config,stats,combo,fireMode},modeKey=kind(),aim=config.ammo,initial=config,baseline=[routes(0),routes(1)]
 const weapons=ind(catalog,(v,i)=>v[1]===types[w]&&rarity[i]===8&&(!modeKey||modeKey==='dragonShot'||(w===13?v[10].includes('贯通'):!!ammo[i]?.[aim]))&&(![11,12].includes(w)||modeKey||ammo[i]?.normal)).map(x=>x[1])
 if(w===13&&!modeKey&&config.move!==2)for(let i=weapons.length-1;i>=0;i--)if(catalog[weapons[i]][10].includes('贯通'))weapons.splice(i,1);if(!weapons.includes(initial.gear[0]))weapons.push(initial.gear[0])
 let list=[]
 try{
 for(let f of [0,1,2]){
 fireMode=f
 let winner,count=0,pool=new Set()
 const check=c=>{
 config=c;stats=calcStats();if(f===2&&stats.sk[21]<5)return
 combo=getMove()
 let value=baseline.map((paths,m)=>Math.max(...paths.map(p=>evaluatePath(p,m).all)))
 let mean=(value[0]*(100-rate)+value[1]*rate)/100
 count++
 if(!winner||mean>winner.mean)winner={mean,value,c:clone(c),f,sec:combo.sec,sk:stats.sk}
 }
 check(initial)
 let shells=[]
 for(let set of foundations)for(let charm of ['挑战护石Ⅲ','痛击护石Ⅲ','连击护石Ⅲ',...(f===2?['底力护石Ⅳ']:[])]){
 let ids=set.concat(ix(charm))
 for(let seq of [[3,4,19,5,6,8,16],[4,19,3,6,5,8,16],[19,3,4,5,8,6,16],[7,3,4,5,6,8,16]]){
 let g=decorate(ids,[...(f===2?[21]:[]),...seq.filter(v=>v!==8||!f)],'防具珠')
 let key=JSON.stringify([ids,g]);if(!pool.has(key)){pool.add(key);shells.push([ids,g])}
 }}
 for(let id of weapons){
 let el=attr.indexOf(catalog[id][7]),special=modeKey==='dragonShot'||modeKey==='pierce'?20:w===13?18:w>=11?17:2
 let seen=new Set()
 for(let pri of [[2,1,0],[1,2,0],[0,2,1],[special,2,1],[...(el>0?[8+el]:[]),2,1]]){
 let g=decorate([id],pri,'武器珠')[0],key=g.join();if(seen.has(key))continue;seen.add(key)
 for(let [ids,armor] of shells)check({...initial,gear:[id,...ids],gems:[g,...armor]})
 }}
 if(winner)list.push({...winner,count})
 }
 }finally{({config,stats,combo,fireMode}=saved)}
 savedResults=list
 modal('理论优选 · '+types[w],'<p>'+groups[target][0]+' · '+combo.name+' · 怒占 '+rate+'%。比较当前配装和 '+weapons.length+' 件武器、8 组防具骨架及相容的护石与配珠方案。按综合单轮伤害排序，同一循环共用计时。</p>'+list.map((b,i)=>'<section class="section"><div class="row"><h2>'+['不开火','猫火 ×1.35','火场怪力 5 ×1.30'][b.f]+'</h2><em>'+fmt(b.mean)+' / 轮</em></div><small>比较 '+b.count.toLocaleString()+' 组　怒前 '+fmt(b.value[0])+'　怒后 '+fmt(b.value[1])+(b.sec?'　DPS '+fmt(b.mean/b.sec):'')+'</small><p>'+b.c.gear.map(v=>catalog[v][0]).join(' · ')+'</p><details><summary>孔位与技能</summary>'+b.c.gear.map((v,k)=>'<p>'+catalog[v][0]+'<br><small>'+b.c.gems[k].filter(x=>x>=0).map(x=>catalog[x][0]).join('　')+'</small></p>').join('')+'<p>'+b.sk.map((x,k)=>x?skills[k]+x:'').filter(Boolean).join(' · ')+'</p></details><button type="button" class="primary full" onclick="takeBest('+i+')">应用这套配装</button></section>').join('')+'<p>仅为所列候选及已计入效果的最优。未搜索随机护石、全复原词条、全防具排列和特殊追加伤害。开火禁用无伤，猫火与火场怪力不叠加。请核对覆盖率和武器特性。</p>')
}
function takeBest(i){let b=savedResults[i];work[w]=clone(b.c);fireMode=b.f;dlg.close();loadGear();toast('已应用 · 可在配装方案中保存')}

try{restore(location.hash?JSON.parse(atob(location.hash.slice(1))):store('last'))}catch{setup();if(location.hash)toast('无法读取分享链接，已使用默认配置')}

;
