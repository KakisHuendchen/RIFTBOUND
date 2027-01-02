// SPDX-License-Identifier: GPL-3.0-or-later
const archiveCore=(()=>{
 const weapons='大剑 太刀 片手剑 双剑 大锤 狩猎笛 长枪 铳枪 斩斧 盾斧 操虫棍 轻弩 重弩 弓'.split(' ')
 const labels={counter:'逆袭',evade:'巧击',latent:'力量解放',burst:'连击',rage:'怪物愤怒',polish:'刚刃研磨',guard:'攻击守势',draw:'拔刀术【技】',coal:'转祸为福',ambush:'急袭',
  revolt:'冻峰龙之反叛',absorb:'属性吸收',convert:'属性变换',might:'辟兽之力',vigor:'暗器蛸之力',pulse:'护龙之脉动',protection:'护龙之守护',
  cry1:'战吼 I',cry2:'战吼 II',leather:'皮革制品之顺滑',cover:'波衣龙之守护',fury:'海龙的涡雷',stone:'能量石',darkside:'暗黑'}
 const check=v=>{if(!v)throw Error('战报数据无效')}
 const exact=(o,allowed)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>allowed.includes(k)))
 const whole=(i,max)=>Number.isSafeInteger(i)&&i>=0&&i<=max
 const species=n=>n.split(' / ')[0]
 // Keep imports, offline storage and the SQLite writer strictly success-only.
 function validate(r){return checkReport(r,false)}
 function temporary(r){return checkReport(r,true)}
 function checkReport(r,transient){
  exact(r,['v','source','id','result','at','duration','weapons','targets','total','dps','states',...(r?.v===3?['damage1s']:[])])
  check(transient?['failed','abandoned'].includes(r.result):r.result==='success')
  check(typeof r.id==='string'&&/^[a-zA-Z0-9_-]{6,80}$/.test(r.id))
  if(transient&&Object.keys(r).length===2)return {id:r.id,result:r.result}
  check((r.v===2||r.v===3&&!transient)&&['demo','hunterpie'].includes(r.source))
  check(whole(r.at,8640000000000000)&&r.at>=1e12)
  check(transient&&r.duration===null||whole(r.duration,36000000)&&r.duration>0)
  check(transient&&r.total===null||whole(r.total,2147483647))
  check(r.dps===null||Number.isFinite(r.dps)&&r.dps>=0&&r.dps<=2147483647)
  if(r.v===3){
   check(Array.isArray(r.damage1s)&&r.damage1s.length===Math.ceil(r.duration/1000))
   let total=0
   for(const damage of r.damage1s){
    check(whole(damage,r.total-total))
    total+=damage
   }
   check(total===r.total)
  }
  check(Array.isArray(r.targets)&&(transient||r.targets.length>0)&&r.targets.length<=16)
  check(r.targets.every(t=>typeof t==='string'&&/^[\p{L}\p{N}· -]{1,48} \/ (普通|历战|历战王|狂龙|未知)$/u.test(t)))
  check(Array.isArray(r.weapons)&&r.weapons.length<=14&&r.weapons.every(w=>weapons.includes(w)))
  exact(r.states,Object.keys(labels))
  if(r.duration===null)check(Object.keys(r.states).length===0)
  for(const a of Object.values(r.states)){
   check(Array.isArray(a)&&a.length<=3000)
   for(const pair of a)check(Array.isArray(pair)&&pair.length===2&&pair.every(t=>whole(t,r.duration))&&pair[0]<pair[1])
  }
  return {...r,weapons:[...new Set(r.weapons)]}
 }
 // One point per observed second, from quest start. Do not invent the portion
 // of a bucket cut by a rolling window ending on a fractional last second.
 function dpsCurve(r,seconds=10){
  if(r.v!==3||!r.damage1s||![5,10,30].includes(seconds))return null
  const points=[]
  let cumulative=0,windowTotal=0,peak=null,quietStart=0,gap=null,max=0
  for(const [i,damage] of r.damage1s.entries()){
   cumulative+=damage
   windowTotal+=damage
   if(i>=seconds)windowTotal-=r.damage1s[i-seconds]
   const end=Math.min(r.duration,1000*(i+1))
   const mean=cumulative*1000/end
   const rolling=i+1>=seconds&&end%1000===0?windowTotal/seconds:null
   const point={end,mean,rolling}
   points.push(point)
   max=Math.max(max,mean,rolling??0)
   if(rolling!==null&&(!peak||rolling>peak.rolling))peak=point
   if(damage)quietStart=end
   else if(!gap||end-quietStart>gap.end-gap.start)gap={start:quietStart,end}
  }
  return {points,peak,gap,max}
 }
 // Aggregate a single measured state. Only the timeline needs merged intervals.
 function activeTime(raw,spans){
  let ordered=raw,active=0,end=-1
  for(let i=1;i<raw.length;i++)if(raw[i][0]<raw[i-1][0]){
   ordered=raw.slice().sort((x,y)=>x[0]-y[0]);break
  }
  for(const [a,b] of ordered){
   if(b<=end)continue
   active+=b-Math.max(end,a)
   if(spans){
    if(a<=end)spans.at(-1)[1]=b
    else spans.push([a,b])
   }
   end=b
  }
  return active
 }
 function rows(r){
  return Object.entries(r.states).map(([key,raw])=>{
   const spans=[],active=activeTime(raw,spans)
   return {key,active,spans,coverage:100*active/r.duration}
  })
 }
 // Input is newest first. Keep chronological positions and statistics independent
 // of the graph width, including the distinction between unmeasured and zero.
 function trendSeries(list,key){
  const values=[],direct=key==='dps'||key==='duration'
  let min=Infinity,max=-Infinity
  for(let i=list.length-1;i>=0;i--){
   const r=list[i]
   const v=direct?r[key]:Object.hasOwn(r.states,key)?100*activeTime(r.states[key])/r.duration:null
   if(v==null)continue
   values.push({r,v})
   min=Math.min(v,min);max=Math.max(v,max)
  }
  const recent=values.slice(-10)
  const avg=recent.length?recent.reduce((sum,x)=>sum+x.v,0)/recent.length:null
  return {values,min:values.length?min:null,max:values.length?max:null,avg}
 }
 // Use the original index for x, never the rank within the sampled vertices.
 function trendIndices(values,width){
  const n=values.length,bins=Math.max(1,Math.floor(width/14))
  if(n<=2*bins)return values.map((_,i)=>i)
  const indices=[0]
  for(let b=0;b<bins;b++){
   const first=Math.floor(n*b/bins),end=Math.floor(n*(b+1)/bins)
   let low=first,high=first
   for(let i=first+1;i<end;i++){
    if(values[i].v<values[low].v)low=i
    if(values[i].v>values[high].v)high=i
   }
   const left=Math.min(low,high),right=Math.max(low,high)
   if(left!==0)indices.push(left)
   if(right!==left)indices.push(right)
  }
  if(indices.at(-1)!==n-1)indices.push(n-1)
  return indices
 }
 function stats(list){
  const arms=Object.fromEntries(weapons.map(w=>[w,0])),monsters=new Map()
  for(const r of list){
   for(const w of new Set(r.weapons))arms[w]++
   for(const t of r.targets){const name=species(t);monsters.set(name,(monsters.get(name)||0)+1)}
  }
  const sort=(a,b)=>b[1]-a[1]
  return {arms:Object.entries(arms).sort(sort),monsters:[...monsters].sort(sort)}
 }
 function sumCoverage(sums,r){
  for(const [key,raw] of Object.entries(r.states)){
   const s=sums.get(key)||{key,coverage:0,n:0}
   s.coverage+=100*activeTime(raw)/r.duration;s.n++;sums.set(key,s)
  }
 }
 function finishCoverage(sums){
  return [...sums.values()].map(s=>({...s,coverage:s.coverage/s.n}))
 }
 function average(list){
  const sums=new Map()
  for(const r of list)sumCoverage(sums,r)
  return finishCoverage(sums)
 }
 function matching(list,r,w,scope){
  if(!r||!r.weapons.includes(w)||r.targets.length!==1)return []
  if(scope==='one')return [r]
  // Archive views provide newest first. Stop at ten instead of scanning
  // thousands of older records to populate a single scope selector.
  const found=[]
  for(const a of list){
   if(a.source!==r.source||a.targets.length!==1||a.targets[0]!==r.targets[0]||!a.weapons.includes(w))continue
   found.push(a)
   if(scope==='ten'&&found.length===10)break
  }
  return found
 }
 function example(i,target='锁刃龙 / 历战王',weapon='弓',at=Date.now()){
  const small=i%6,duration=1000*(580-small*12-(i%4)*17-i%31),dps=+(134+i%35+small*5.1+(i%3)*5.7).toFixed(1)
  const spans=(pct,n,shift=0)=>Array.from({length:n},(_,j)=>[Math.round((j+shift)*duration/n),Math.round((j+shift+pct/100)*duration/n)])
  return validate({v:2,id:'demo-'+at+'-'+i,source:'demo',result:'success',at,duration,
   targets:[target],weapons:small===2?[weapon,'太刀']:[weapon],total:Math.round(dps*duration/1000),dps,
   states:{burst:spans(86+small,8,.04),rage:spans(72+i%11,4,.08),counter:spans(37+small*4,8,.24),evade:spans(26+i%18,10,.15),latent:spans(21+small,2,.65)}})
 }
 // Deterministic synthetic bursts and pauses for the explicitly marked demo.
 // Rounding cumulative shares keeps the last point tied to the example total.
 function curveExample(i,target,weapon,at){
  const r=example(i,target,weapon,at)
  const weights=Array.from({length:r.duration/1000},(_,t)=>{
   const phase=(t+i*7)%127
   if(t<8||phase>=106)return 0
   const pace=1+0.34*Math.sin(t/12+i)+0.18*Math.cos(t/6)
   const burst=phase>=43&&phase<58?1.85:1
   return pace*burst*[.34,1.6,0,1.14,2,.51,.98][(t+i)%7]
  })
  const sum=weights.reduce((a,b)=>a+b,0)
  let cumulative=0,last=0
  const damage1s=weights.map(value=>{
   cumulative+=value
   const before=last
   last=Math.round(cumulative*r.total/sum)
   return last-before
  })
  return validate({...r,v:3,damage1s})
 }
 function examples(){
  const now=Date.now(),other=['海龙 / 历战','煌雷龙 / 历战王','锁刃龙 / 普通','黑蚀龙 / 历战','泡狐龙 / 普通']
  return Array.from({length:32},(_,j)=>curveExample(32-j,j%3===0&&j?other[j%5]:undefined,j%3===0&&j?weapons[j%14]:undefined,now-j*21600000))
 }
 return {validate,temporary,rows,stats,average,sumCoverage,finishCoverage,matching,example,curveExample,examples,labels,weapons,species,trendSeries,trendIndices,dpsCurve}
})()
if(typeof module!=='undefined')module.exports=archiveCore
