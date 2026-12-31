// Instant DPS is binary. Old saves can also have a duty cycle in latent.
function latentActive(c){
 const flag=c.triggers?.[23]
 return typeof flag==='boolean'?flag:c.latent===100
}
function latentSeconds(){
 return [120,150,210][stats.fx.level[176]||0]
}
function latentInfo(c,level){
 const on=latentActive(c)
 const legacy=typeof c.triggers?.[23]!=='boolean'&&c.latent>0&&c.latent<100
 const name='力量解放 Lv.'+level
 const effect='会心 +'+level*10+'% · 固定耐力消耗 −'+(level<3?30:50)+'%'
 const note=(legacy?'旧档部分覆盖仅用于整场估算，当前按未发动。':'')+(on?'已发动':'未发动')+' · 持续 '+latentSeconds()+' 秒。'+(on?'':'发动时')+effect
 return {name,note,on}
}
function resetCoverageOverrides(c){
 const flag=c.triggers?.[23]
 if(typeof flag==='boolean')c.triggers={23:flag}
 else delete c.triggers
}
// cur is replaced whenever either phase is rescored. Collect both outcomes
// only when the relevant drawer is visible, including any change of best path.
const latentPairs=new WeakMap()
function latentReport(){
 if(!stats.sk[23])return null
 let pair=latentPairs.get(cur)
 if(!pair){
  const original=stats,on=latentActive(config)
  try{
   stats=calcStats({...config,triggers:{...config.triggers,23:!on}})
   const other=[best(0),best(1)]
   pair=(on?[other,cur]:[cur,other]).map(two=>two.map(r=>r.all/(combo.sec||1)))
   latentPairs.set(cur,pair)
  }finally{stats=original}
 }
 const seconds=latentSeconds()
 // A null override explicitly returns an old save to automatic mode.
 const manual=config.latentUptime===undefined?config.latent:config.latentUptime
 const fraction=manual==null?seconds/(120+seconds):manual/100
 const [off,on]=pair.map(v=>v[0]*(1-rate/100)+v[1]*rate/100)
 const unit=combo.sec?'DPS':'单轮伤害'
 const window='未发动 '+fmt(pair[0][mode])+'　发动中 '+fmt(pair[1][mode])+' '+unit
 const rule='战斗满 120 秒或累计受伤 130 点发动，持续 '+seconds+' 秒。结束后重新累计。'
 const estimate='怒前和怒后按相同覆盖率估算，按怒态占比加权。'+(manual==null?'自动值按持续战斗、不靠受伤提前发动的长期平均计算。':'已使用自定覆盖率。')
 return {seconds,window,rule,estimate,unit,off,on,auto:manual==null,coverage:+(fraction*100).toFixed(1),mean:off*(1-fraction)+on*fraction}
}
function setLatentUptime(value){
 if(value!==null&&(!Number.isFinite(value)||value<0||value>100))throw Error('覆盖率范围 0–100')
 config.latentUptime=value
}
