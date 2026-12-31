// A short hit at the contact point, independent of the static monster artwork.
// Inputs are calculated expected values, never random damage or crit rolls.
function paintContact(ctx,hit,ms,seed=1,still=false){
 const pi=Math.PI, sin=Math.sin,cos=Math.cos,cap=n=>Math.max(0,Math.min(1,n))
 const color=hit.element,t=ms/480, out=cap(1-t), rise=1-Math.pow(out,3)
 let state=seed+163
 const rand=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 function glow(x,y,r,c,a){
  if(a<=0||r<.01)return
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,c);g.addColorStop(1,'rgba(0,0,0,0)')
  ctx.globalAlpha=cap(a);ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
 }
 function poly(points,c,a,stroke=0){
  ctx.beginPath();ctx.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
  ctx.globalAlpha=cap(a)
  if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle=c;ctx.stroke()}
  else {ctx.closePath();ctx.fillStyle=c;ctx.fill()}
 }
 function fleck(x,y,angle,length,width,c,a){
  const u=cos(angle),v=sin(angle)
  poly([x-u*length,y-v*length,x+v*width,y-u*width,x+u*length*.25,y+v*length*.25,x-v*width,y+u*width],c,a)
 }
 ctx.save()
 if(!still&&out>0&&hit.color!=='zero'){
  const fire=color==='火',wet=color==='水',ice=color==='冰',volt=color==='雷',dragon=color==='龙'
  const tint=({'火':'#ff6921','水':'#72cdff','雷':'#ffcb33','冰':'#92efff','龙':'#ff1833'})[color]||'#ffcc8d'
  const axis=hit.dtype===0?-.83:hit.dtype===1?-1.46:-.28
  // Ash rolls behind the sparks. Flame tongues curl up instead of radiating uniformly.
  if(dragon||fire)for(let i=0;i<17;i++){
   const a=rand()*pi*2,d=(11+rand()*34)*rise
   const x=cos(a)*d+sin(t*5+i)*5,y=sin(a)*d*.78-t*(fire?42:25)
   glow(x,y,(10+rand()*16)*(.7+rise*.55),dragon?'#160e1a':'#822009',out*(dragon?.93:.43))
   if(fire){
    glow(x,y,21*out,'#ff540c',out)
    fleck(x,y,-1.55+sin(a+t*7)*.5,16*out,3.6*out,'#ffb227',out)
   }
  }
  glow(0,0,35+rise*28,tint,out*.87)
  // Short staggered discharges, double-edged for the dark dragon element.
  if(volt||dragon)for(let i=0;i<6;i++){
   const ang=axis+i*pi/3+(rand()-.5)*.92,dx=cos(ang),dy=sin(ang)
   const len=(42+rand()*44)*(.34+.66*rise)
   const points=[0,0]
   for(let j=1;j<=7;j++){
    const d=j*len/7,spread=(rand()-.5)*17+sin(j*37+i+Math.floor(ms/54))*4
    points.push(dx*d+dy*spread,dy*d-dx*spread)
   }
   const opacity=cap(1.55-t*2.2-i*.07)
   poly(points,dragon?'#290b17':'#b96b04',opacity*.85,3.5)
   poly(points,tint,opacity,2.1)
   poly(points,dragon?'#ffb19d':'#fffde0',opacity,.9)
   poly([points[8],points[9],points[8]+dx*5+dy*9,points[9]+dy*5-dx*9,points[8]+dx*16+dy*13,points[9]+dy*16-dx*13],tint,opacity,1)
  }
  for(let i=0;i<(wet?44:31);i++){
   const a=rand()*2*pi,d=(16+rand()*69)*rise,b=rand()
   let x=d*cos(a),y=d*sin(a)*.85
   const fade=cap(out*(.8+rand()*1.5))
   if(wet){
    y+=53*t*t-22*t
    const s=(.65+2.5*b)*out,dir=Math.atan2(y+47*t*t,x)
    ctx.save();ctx.translate(x,y);ctx.rotate(dir)
    ctx.globalAlpha=fade;ctx.fillStyle='#72c8f5';ctx.beginPath()
    ctx.moveTo(-s*(2+out*7),0);ctx.quadraticCurveTo(s,-s*2.3,s,0);ctx.quadraticCurveTo(s,s*2.3,-s*(2+out*7),0);ctx.fill()
    ctx.fillStyle='#edffff';ctx.beginPath();ctx.arc(0,-s*.3,s*.65,0,2*pi);ctx.fill();ctx.restore()
   }else if(ice){
    y+=22*t*t
    ctx.save();ctx.translate(x,y);ctx.rotate(a+t*4*(b-.5))
    const h=(2+11*b)*out,w=h*.31
    poly([-h,0,h*.2,-w,h*.7,0,0,w],'#62c8ee',fade)
    poly([-h,0,h*.2,-w,h*.7,0],'#f3ffff',fade)
    poly([h*.7,0,0,w,0,0],'#b7f9ff',fade)
    ctx.restore()
   }else{
    y+=fire?-32*t:18*t*t
    glow(x,y,5*b,tint,fade)
    fleck(x,y,a,2+13*b*out,.45+b*.9,i%3===0?'#fff6c2':tint,fade)
   }
  }
  const flash=cap(1-ms/170)
  if(flash>0){
   const l=hit.dtype===0?79:hit.dtype===1?32:46
   for(const a of [axis,axis+pi]){
    fleck(0,0,a,l*(1.4-flash*.5),4*flash,tint,flash)
    fleck(0,0,a,l,1.65*flash,'#fffce0',flash)
   }
   glow(0,0,35,'#ffffec',flash);glow(0,0,21,'#ffffff',flash)
  }
 }
 ctx.restore()
}
function contactLabel(hit,x,y,w,h,label){
 const left=label&&label.left<x, prefer=left?1:-1
 const cx=Math.max(54,Math.min(w-54,x+prefer*34))
 const down=y<84||!!(label&&label.y<y&&Math.abs(cx-(label.left+label.width/2))<label.width/2+40&&y<h-85)
 return {x:cx,y:Math.max(31,Math.min(h-34,y+(down?54:-52)))}
}
