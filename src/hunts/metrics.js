// RIFTBOUND personal v1. This is our adapter boundary, not HunterPie's upload format.
const huntMetrics=(()=>{
 const tracks={
  counter:{name:'逆袭',skill:6,slot:4},
  evade:{name:'巧击',skill:7,slot:5},
  fury:{name:'海龙的涡雷',skill:14,slot:7,min:2},
  latent:{name:'力量解放',skill:23},
  burst:{name:'连击',skill:19},
  rage:{name:'怪物愤怒',skill:4}
 }
 function check(ok){if(!ok)throw Error('战报字段或时间范围不正确')}
 function exact(o,keys){
  check(o&&typeof o==='object'&&!Array.isArray(o))
  check(Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)))
 }
 function context(target,weapon){
  for(const s of [target,weapon])check(typeof s==='string'&&/^[\p{L}\p{N}·・ /【】（）-]{1,48}$/u.test(s)&&s.trim())
 }
 function analyze(input){
  exact(input,['version','source','id','target','weapon','duration','damage','states'])
  const {version,source,id,target,weapon,duration,damage,states}=input
  check(version===1&&source==='simulation'&&typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id))
  context(target,weapon)
  check(Number.isSafeInteger(duration)&&duration>0&&duration<=36000000)
  const valid=t=>Number.isInteger(t)&&t>=0&&t<=duration
  check(Array.isArray(damage)&&damage.length<=50000)
  const buckets=Array(Math.ceil(duration/30000)).fill(0)
  let total=0,prev=0
  for(const p of damage){
   check(Array.isArray(p)&&p.length===2)
   const [t,d]=p
   check(valid(t)&&t>=prev&&Number.isInteger(d)&&d>0&&d<=10000000)
   prev=t
   total+=d
   buckets[Math.min(buckets.length-1,Math.floor(t/30000))]+=d
  }
  const segments=buckets.map((d,i)=>d*1000/Math.min(30000,duration-i*30000))
  check(states&&typeof states==='object'&&!Array.isArray(states))
  const rows=[]
  for(const [key,list] of Object.entries(states)){
   check(Object.hasOwn(tracks,key)&&Array.isArray(list)&&list.length<=5000)
   const spans=[]
   for(const pair of list){
    check(Array.isArray(pair)&&pair.length===2&&pair.every(valid)&&pair[0]<pair[1])
   }
   for(const [a,b] of list.slice().sort((x,y)=>x[0]-y[0])){
    const last=spans.at(-1)
    if(last&&last[1]>=a)last[1]=Math.max(last[1],b)
    else spans.push([a,b])
   }
   const active=spans.reduce((n,[a,b])=>n+b-a,0)
   let during=0,i=0
   for(const [t,d] of damage){
    while(i<spans.length&&spans[i][1]<=t&&spans[i][1]!==duration)i++
    if(i<spans.length&&spans[i][0]<=t)during+=d
   }
   rows.push({key,spans,active,coverage:active*100/duration,during,share:total?during*100/total:null})
  }
  return {id,target,weapon,source,duration,total,dps:total*1000/duration,segments,rows}
 }
 // Only the matched inputs change. A trigger override would otherwise mask the rate.
 function changes(report,target,weapon,sk){
  if(report.target!==target||report.weapon!==weapon)return []
  return applicable(report.rows,sk)
 }
 function applicable(rows,sk){
  return rows.filter(({key})=>key==='rage'||(Object.hasOwn(tracks,key)&&key!=='burst'&&sk[tracks[key].skill]>=(tracks[key].min||1)))
 }
 function apply(rows,c,currentRate){
  let weight=currentRate
  for(const {key,coverage} of rows){
   const {skill,slot}=tracks[key]
   if(key==='rage')weight=Math.round(coverage*10)/10
   else if(key==='latent')c.latentUptime=coverage
   else if(slot!=null){
    c.boost[slot]=coverage
    if(c.triggers)delete c.triggers[skill]
   }
  }
  return weight
 }
 return {tracks,analyze,changes,applicable,apply,context}
})()
if(typeof module!=='undefined'&&module.exports)module.exports=huntMetrics
