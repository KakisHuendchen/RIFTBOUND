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
  exact(r,['v','source','id','result','at','duration','weapons','targets','total','dps','states'])
  check(transient?['failed','abandoned'].includes(r.result):r.result==='success')
  check(typeof r.id==='string'&&/^[a-zA-Z0-9_-]{6,80}$/.test(r.id))
  if(transient&&Object.keys(r).length===2)return {id:r.id,result:r.result}
  check(r.v===2&&['demo','hunterpie'].includes(r.source))
  check(whole(r.at,8640000000000000)&&r.at>=1e12)
  check(transient&&r.duration===null||whole(r.duration,36000000)&&r.duration>0)
  check(transient&&r.total===null||whole(r.total,2147483647))
  check(r.dps===null||Number.isFinite(r.dps)&&r.dps>=0&&r.dps<=2147483647)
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
 function rows(r){
  return Object.entries(r.states).map(([key,raw])=>{
   const spans=[]
   for(const [a,b] of raw.slice().sort((x,y)=>x[0]-y[0])){
    const end=spans.at(-1)
    if(end&&a<=end[1])end[1]=Math.max(end[1],b)
    else spans.push([a,b])
   }
   const active=spans.reduce((n,[a,b])=>n+b-a,0)
   return {key,active,spans,coverage:100*active/r.duration}
  })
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
 function average(list){
  const sums=new Map()
  for(const r of list)for(const {key,coverage} of rows(r)){
   const s=sums.get(key)||{key,coverage:0,n:0}
   s.coverage+=coverage;s.n++;sums.set(key,s)
  }
  return [...sums.values()].map(s=>({...s,coverage:s.coverage/s.n}))
 }
 function matching(list,r,w,scope){
  if(!r||!r.weapons.includes(w)||r.targets.length!==1)return []
  if(scope==='one')return [r]
  return list.filter(a=>a.source===r.source&&a.targets.length===1&&a.targets[0]===r.targets[0]&&a.weapons.includes(w)).slice(0,scope==='ten'?10:undefined)
 }
 function example(i,target='锁刃龙 / 历战王',weapon='弓',at=Date.now()){
  const small=i%6,duration=1000*(580-small*12-(i%4)*17-i%31),dps=+(134+i%35+small*5.1+(i%3)*5.7).toFixed(1)
  const spans=(pct,n,shift=0)=>Array.from({length:n},(_,j)=>[Math.round((j+shift)*duration/n),Math.round((j+shift+pct/100)*duration/n)])
  return validate({v:2,id:'demo-'+at+'-'+i,source:'demo',result:'success',at,duration,
   targets:[target],weapons:small===2?[weapon,'太刀']:[weapon],total:Math.round(dps*duration/1000),dps,
   states:{burst:spans(86+small,8,.04),rage:spans(72+i%11,4,.08),counter:spans(37+small*4,8,.24),evade:spans(26+i%18,10,.15),latent:spans(21+small,2,.65)}})
 }
 function examples(){
  const now=Date.now(),other=['海龙 / 历战','煌雷龙 / 历战王','锁刃龙 / 普通','黑蚀龙 / 历战','泡狐龙 / 普通']
  return Array.from({length:32},(_,j)=>example(32-j,j%3===0&&j?other[j%5]:undefined,j%3===0&&j?weapons[j%14]:undefined,now-j*21600000))
 }
 return {validate,temporary,rows,stats,average,matching,example,examples,labels,weapons,species}
})()
if(typeof module!=='undefined')module.exports=archiveCore
