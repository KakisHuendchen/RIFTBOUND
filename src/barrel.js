 if(name==='训练木桩'){
  pal=[0x91522e,0xc4884a,0x293b42,0xe8b656,0xb03c2e,0xfde8b2,0x593630,0xffce26].map(c=>new T.Color(c))
  const box=(tag,x,y,z,w,h,d,k)=>{let a=mesh(hero,new T.BoxGeometry(w,h,d),k,tag);a.position.set(x,y,z);return a}
  function disk(tag,x,y,z,r,d,k,axis='z'){
   let a=mesh(hero,new T.CylinderGeometry(r,r,d,40),k,tag)
   a.position.set(x,y,z)
   if(axis==='z')a.rotation.x=Math.PI/2
   if(axis==='x')a.rotation.z=Math.PI/2
   return a
  }
  hero.rotation.y=-.75
  mapped={mouth:'正面皮靶',left:'左轮',right:'右轮',body:'躯干',claw:'拳套',back:'背部'}
  let hard=target!==trainingStart
  box('body',0,-.69,0,2.75,.25,2.45,0)
  for(let j=0;j<20;j++){
   let a=j*Math.PI/10
   box('body',1.14*Math.sin(a),.37,1.14*Math.cos(a),.343,2.08,.16,j%2).rotation.y=a
  }
  for(let y of [-.6,-.38,1.1,1.34])disk('body',0,y,0,1.24,.112,2,'y')
  disk('body',0,1.4,0,1.16,.09,1,'y')
  for(let j=0;j<16;j++){
   const a=j*Math.PI/8
   for(let y of [-.38,1.1])ball(hero,3,[1.24*Math.sin(a),y,1.24*Math.cos(a)],[.048,.05,.048],'body')
  }
  for(const side of [-1,1]){
   const k=side<0?'left':'right'
   for(let z of [-.71,.71]){
    const x=1.3*side
    disk(k,x,-.98,z,.54,.38,2,'x')
    disk(k,x+.2*side,-.98,z,.46,.09,hard?0:1,'x')
    for(let a=0;a<4;a++)box(k,x+.25*side,-.98,z,.07,.82,.068,1).rotation.x=a*Math.PI/4
    disk(k,x+.32*side,-.98,z,.155,.12,3,'x')
    disk(k,x+.4*side,-.98,z,.085,.08,2,'x')
   }
   const x=.56*side
   disk('body',x,.54,1.13,.54,.69,1)
   disk('body',x,.54,1.48,.56,.08,2)
   disk('body',x,.54,1.53,.485,.06,0)
   for(const slant of [-1,1])box('body',x,.54,1.57,.84,.085,.04,3).rotation.z=slant*.77
  }
  // The low hide panel spans the front of the cart, below the twin barrels.
  for(const x of [-.88,-.32,.32,.88])box('mouth',x,-.47,1.32,.075,1.32,.095,5)
  box('mouth',0,-.51,1.45,2.16,.99,.14,6)
  box('mouth',0,-.51,1.53,2.08,.91,.055,hard?0:1)
  for(const x of [-.94,.94])for(const y of [-.14,-.88])disk('mouth',x,y,1.57,.06,.046,2)
  for(let i=0;i<6;i++){
   const bar=box('mouth',-.75+i*.30,-.51,1.59,.56,.087,.04,7)
   bar.rotation.z=(i%2?-1:1)*.94
  }
  for(let j=0;j<8;j++)box('back',-.84+.24*j,.29,-1.18,.222,1.41,.13,j%2)
  for(let y of [-.26,.84])box('back',0,y,-1.27,1.92,.12,.12,2)
  for(let j=0;j<4;j++)disk('claw',0,1.53+j*.13,0,.32,.11,j%2?3:2,'y')
  ball(hero,4,[0,2.21,0],[.67,.49,.53],'claw')
  ball(hero,4,[.46,2.05,.24],[.31,.25,.32],'claw')
  for(let j=0;j<4;j++)ball(hero,4,[-.42+j*.27,2.34,.29],[.21,.295,.24],'claw')
  marks={mouth:group(hero,0,-.51,1.67),left:group(hero,-1.76,-.92,.74),right:group(hero,1.76,-.92,-.74),back:group(hero,.65,1.16,-1.24),body:group(hero,.57,.54,1.59),claw:group(hero,0,2.53,0)}
  return
 }
