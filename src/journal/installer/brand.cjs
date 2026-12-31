// Rasterize the site's own SVG at Windows icon resolutions and as MUI artwork.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
const v=process.env.V
const svg=fs.readFileSync('dist/index.html','utf8').match(/class="brand">(<svg.*?<\/svg>)/)[1]
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME,args:['--disable-gpu']})
 try{
  const p=await b.newPage()
  const bitmaps=await p.evaluate(async svg=>{
   const img=new Image()
   img.src='data:image/svg+xml,'+encodeURIComponent(svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" ').replace('currentColor','#fff4d9'))
   await img.decode()
   return [16,24,32,48,64,128,164].map(w=>{
    const panel=w===164,h=panel?314:w
    const c=document.createElement('canvas');c.width=w;c.height=h
    const g=c.getContext('2d')
    g.fillStyle=panel?'#252521':'#b8361c'
    g.beginPath();g.roundRect(0,0,w,h,panel?0:w*.23);g.fill()
    if(panel){
     g.fillStyle='#ba371d';g.fillRect(0,0,w,6)
     g.strokeStyle='#45423b'
     for(const r of [60,76,92,108]){g.beginPath();g.arc(82,127,r,0,2*Math.PI);g.stroke()}
     g.drawImage(img,33,78,98,98)
     g.textAlign='center';g.fillStyle='#fff4d9';g.font='bold 18px Arial';g.fillText('RIFTBOUND',82,245)
     g.fillStyle='#ffac85';g.font='bold 10px Arial';g.fillText('H U N T   L O G    /    0 5',82,265)
    }else g.drawImage(img,w*.045,w*.045,w*.91,w*.91)
    return {w,h,bytes:Array.from(g.getImageData(0,0,w,h).data)}
   })
  },svg)
  const head=Buffer.alloc(6+16*(bitmaps.length-1)),icons=[head];head.writeUInt16LE(1,2);head.writeUInt16LE(bitmaps.length-1,4)
  let offset=head.length
  for(const [i,{w,h,bytes}] of bitmaps.entries()){
   const panel=w!==h,step=panel?3:4,mask=4*Math.ceil(w/32)
   const dib=Buffer.alloc(40+w*h*step+(panel?0:mask*h))
   dib.writeUInt32LE(40,0);dib.writeInt32LE(w,4);dib.writeInt32LE(panel?h:2*h,8)
   dib.writeUInt16LE(1,12);dib.writeUInt16LE(step*8,14);dib.writeUInt32LE(w*h*step,20)
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=((h-1-y)*w+x)*4,t=40+(y*w+x)*step
    dib[t]=bytes[a+2];dib[t+1]=bytes[a+1];dib[t+2]=bytes[a]
    if(!panel){dib[t+3]=bytes[a+3];if(!bytes[a+3])dib[40+w*h*4+y*mask+(x>>3)]|=128>>(x%8)}
   }
   if(panel){
    const bmp=Buffer.alloc(14);bmp.write('BM');bmp.writeUInt32LE(dib.length+14,2);bmp.writeUInt32LE(54,10)
    fs.writeFileSync(path.join(v,'sidebar.bmp'),Buffer.concat([bmp,dib]))
   }else{
    const n=6+16*i;head[n]=w;head[n+1]=w;head.writeUInt16LE(1,n+4);head.writeUInt16LE(32,n+6)
    head.writeUInt32LE(dib.length,n+8);head.writeUInt32LE(offset,n+12);icons.push(dib);offset+=dib.length
   }
  }
  fs.writeFileSync(path.join(v,'riftbound.ico'),Buffer.concat(icons))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
