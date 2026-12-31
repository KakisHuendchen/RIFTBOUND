// Same portrait is drawn to an HTML canvas and a WeChat canvas 2D node.
const QR=require('./qr/index')
const W=1440,H=2688
let lastQR
function matrix(link,code){
 const text=link.length<2180?link:code
 if(text.length>2240)throw Error('此配装太长，请复制配装码分享')
 if(lastQR&&lastQR.text===text)return lastQR
 const q=new QR(0,0)
 q.addData(text);q.make()
 return lastQR={text,bits:q.modules}
}
function draw(canvas,a,img){
 const {v,name,monster,show}=a,p=v.h
 canvas.width=W;canvas.height=H
 const c=canvas.getContext('2d'),red='#c5361b',ink='#20211f',paper='#f2efe6',gray='#6b675f'
 c.save();c.scale(2,2)
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 function text(t,x,y,size=24,col=ink,bold=true,max=610,font='sans-serif',style=''){
  c.fillStyle=col;c.font=style+(bold?'bold ':'')+size+'px '+font;c.textBaseline='middle'
  let str=String(t||'')
  if(c.measureText(str).width>max){while(str.length&&c.measureText(str+'…').width>max)str=str.slice(0,-1);str+='…'}
  c.fillText(str,x,y)
 }
 rect(0,0,720,1344,paper)
 c.lineWidth=3;c.strokeStyle=red;c.beginPath()
 for(const [x,y] of [[42,34],[63,47],[84,34],[75,66],[63,75],[51,66],[42,34],[63,59],[84,34]])c.lineTo(x,y)
 c.stroke()
 text('RIFTBOUND',96,55,36,ink,true,310,'sans-serif','italic ')
 text(p.weapon+'  /  配装档案',494,56,19,ink,true,200)
 rect(40,91,640,1,'#bcb7ae')
 c.fillStyle=red;c.beginPath();c.moveTo(278,118);c.lineTo(700,118);c.lineTo(567,501);c.lineTo(145,501);c.closePath();c.fill()
 const scale=Math.min(602/img.width,428/img.height)
 const w=img.width*scale,h=img.height*scale
 c.drawImage(img,713-w,318-h/2,w,h)
 rect(30,132,Math.min(228,Math.max(142,monster.length*36+18)),64,paper)
 rect(30,193,140,30,paper)
 text(monster,38,162,36,ink,true,220)
 text('FIELD  /  ART',42,208,15,red)
 rect(0,534,720,138,ink)
 text([v.attackLabel,v.coating,p.weapon].filter(Boolean).join('   /   '),40,570,19,paper,false,415)
 text(name,39,622,35,paper,true,410)
 text(show?(p.sec?'理论综合 DPS':'综合单轮伤害'):'武器攻击力',480,570,20,paper)
 const amount=show?(p.sec?p.average:(v.scores[0]*(1-p.rate/100)+v.scores[1]*p.rate/100).toFixed(1)):String(v.raw)
 text(amount,477,624,50,'#ff7655',true,218)
 text(v.detail[0].name,40,710,26)
 text(v.detail[0].note||v.detail[0].gems,40,748,17,gray,false,646)
 const equipped=v.detail.slice(1)
 equipped.forEach((g,i)=>{
  const x=i%2?367:40,y=794+44*Math.floor(i/2)
  text(g.slot,x,y,17,gray,false,60)
  text(g.name,x+54,y,20,ink,true,252)
 })
 rect(40,914,640,51,'#e1dbcc')
 text('护石技能   '+(v.detail[6].note||'无'),55,939,19,ink,true,604)
 text('狩猎目标    '+p.tier+' · '+p.monster,40,1007,23,ink,true,332)
 text(p.move,40,1052,20,gray,false,320)
 text((show?'愤怒占比 '+p.rate+'%   ·   ':'')+(p.sec?p.sec+' 秒 / 轮':'未计时'),40,1087,18,gray,false,320)
 text('扫码查看配装',40,1174,30,red,true,323)
 text('也可在 RIFTBOUND 导入原图',40,1219,18,ink,false,320)
 text(show&&v.statusName?'理论伤害仅供参考，未计异常触发收益。':'理论伤害仅供参考，实战会有差异。',40,1276,15,gray,false,317)
 c.restore()
 const {bits}=matrix(a.link,a.code),n=bits.length,step=Math.floor(640/(n+8)),len=(n+8)*step,x=Math.floor(1050-len/2),y=Math.floor(2300-len/2)
 rect(x,y,len,len,'#fff')
 bits.forEach((r,j)=>r.forEach((black,i)=>{if(black)rect(x+(i+4)*step,y+(j+4)*step,step,step,'#070707')}))
 return canvas
}
module.exports={draw,W,H,matrix}
