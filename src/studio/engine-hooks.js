
// Read-only evaluations use the normal engine, never the visible page's settings.
function activeSkills(sk){
 return sk.map((n,i)=>n>0&&!setFX.book[skills[i]]?skills[i]+' '+n:'').filter(Boolean)
}
function rbSkillNames(b){
 const previousWeapon=w,previousConfig=config
 try{
  w=b.w;config=b.config
  return activeSkills(gearSkills(triggerConfig(config)).sk)
 }finally{
  config=previousConfig;w=previousWeapon
 }
}
// Keep the displayed status separate from the five elemental damage columns.
function rbNativeStatus(id){
 return typeof ailments!=='undefined'&&ailments.native(id)||null
}
function rbEvaluate(b,read){
 const rollback=rollbackPoint()
 try{
  work={}
  restore(b,true);restore(b)
  if(!cur.every(c=>Number.isFinite(c.all))||combo.sec&&!cur.every(c=>Number.isFinite(c.dps)))throw Error('参数超出范围')
  return read()
 }finally{rollback()}
}
function rbTrial(b,targetId,apply,seconds){
 if(!Number.isInteger(targetId)||targetId<0||targetId>=groups.length)throw Error('无法识别试算目标')
 return rbEvaluate(b,()=>{
  // Restore first so legacy builds are upgraded before any target changes.
  if(targetId!==target){
   target=targetId
   delete config.partsByHit
   hpPanel.load()
   setup()
  }
  if(seconds!=null){
   if(!Number.isFinite(seconds)||seconds<0.01||seconds>3600)throw Error('无效的每轮用时')
   safeChange('time',seconds)
  }
  const k=config.move===2?'':kit.timeKey(combo.k)
  const hasTime=!!(k?config.durations?.[k]:config.time[config.move])
  const score=()=>latentReport()?.mean??((cur[0].all*(1-rate/100)+cur[1].all*(rate/100))/(combo.sec||1))
  const before=score(),boost=triggerConfig(config).boost
  const preset={rage:rate,counter:boost[4],evade:boost[5],fury:boost[7],latent:latentReport()?.coverage}
  rate=apply(stats.sk,config,rate)
  if(!Number.isFinite(rate)||rate<0||rate>100)throw Error('怒态占比超出范围')
  loadGear()
  const after=score(),build=pack()
  if(!Number.isFinite(before)||!Number.isFinite(after))throw Error('参数超出范围')
  restore(build,true)
  const paths=cur.map(c=>c.path.map(r=>r[1]))
  const routeIds=cur.map(c=>c.path.map(r=>rows.indexOf(r)))
  const piercing=!!combo.k&&!combo.seq&&combo.k!=='spread'&&combo.num>1
  return {before,after,hasTime,sec:combo.sec||0,move:combo.name,build,parts:zone.map(i=>rows[i][1]),
   preset,paths,routeIds,piercing,levels:stats.sk.slice()}
 })
}
function rbProbe(b){
 return rbEvaluate(b,()=>{
  const ranged=w===11||w===12
  const h=home(),gun=stats.gun,result=pack()
  const status=rbNativeStatus(config.gear[0])
  const affinity=cur[1].lines.filter(l=>!l.special).map(l=>Math.round(l.cf*100))
  const act=activeSkills(stats.sk)
  const bonus=Object.keys(stats.fx.sources).map(k=>{const name=setFX.byId[k],lv=stats.fx.level[k];return name+' '+stats.fx.sources[k].length+'件'+(lv?'':' · 未激活')})
  const detail=slotNames.map((slot,i)=>{
   const v=item(i),jewels=config.gems[i].filter(id=>id>=0).map(id=>catalog[id][0])
   const skillsHere=skills.map((s,j)=>v[12+j]>0?s+' '+v[12+j]:'').filter(Boolean)
   const id=config.gear[i],name=i?armorUpgrade.name(config,id):v[0]
   const sockets=armorUpgrade.can(id)?v.slice(2,5).map(n=>n||'–').join(' / '):''
   return {slot,name,sockets,note:i===0&&forge.current(config)?forge.describe(w,config.art):skillsHere.join(' · ')||v[11]||'',gems:jewels.join(' · ')}
  })
  // A locked comparison may request ammo the other bowgun cannot load.
  // Label the shot actually scored and retain the mismatch for the ranking.
  const ammoFallback=ranged&&config.move!==2&&!!config.ammo&&!combo.k
  const coating=ranged?kit.ammoNames[combo.k||'normal']:w===13&&gun[10]==='无瓶'?'不装瓶':gun[10]||''
  const applied=w===13||ranged||kit.sword()
  const statusName=status?.[0]||(applied&&/^(毒|麻痹|睡眠|爆破)[瓶弹]/.exec(coating)?.[1])||''
  const attackLabel=status?'基础'+status.join(' '):gun[7]!=='无'?gun[7]+'属性':statusName?'':'物理'
  const bowCoatings=w===13?kit.coatings().map(name=>name+'瓶'):null
  return {h,b:result,act,bonus,detail,element:gun[7],raw:gun[5],elem:gun[8],status,statusName,attackLabel,coating,bowCoatings,ammoFallback,scores:cur.map(c=>c.all),affinity:affinity.length?[...new Set([Math.min(...affinity),Math.max(...affinity)])].join('–')+'%':'—',route:cur.map(c=>c.path.map(v=>v[1])),routeIds:cur.map(c=>c.path.map(v=>rows.indexOf(v))),pierce:!!combo.k}
 })
}
function rbWeakness(wp,el,statusName){
 // The poster prefers lower first-proc thresholds. These are never damage multipliers.
 if(statusName&&typeof ailments!=='undefined'&&ailments.profile){
  const scores=new Map()
  for(let m=0;m<trainingStart;m++){
   const name=base(m),s=ailments.profile(name)?.[statusName]
   if(s&&!s.immune&&s.base>0)scores.set(name,1/s.base)
  }
  return [...scores].sort((a,b)=>b[1]-a[1])
 }
 const col=attr.indexOf(el)>0?8+attr.indexOf(el):wp>=11?2:[4,5].includes(wp)?1:0
 const idx=col>=9?col-6:col,byName={}
 for(let m=0;m<trainingStart;m++){
  const n=base(m),g=groups[m]
  const vs=db.slice(g[1]-1,g[1]-1+g[2]).filter(r=>r[2]==='常规').map(r=>Math.max(r[3]?r[6+idx]:0,r[4]?r[14+idx]:0))
  byName[n]=Math.max(byName[n]||0,...vs)
 }
 return Object.entries(byName).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1])
}
module.exports.studio={probe:rbProbe,trial:rbTrial,skillNames:rbSkillNames,nativeStatus:rbNativeStatus,weakness:rbWeakness,gearType,gemType,forge,skills,catalog,slotNames,weaponNames,attr,armorUpgrade,
 validate:b=>restore(b,true),label:b=>[base(b.target),groups[b.target][0].split(' / ')[1],weaponNames[b.w]],base,make:graduation}
