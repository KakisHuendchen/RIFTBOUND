/* One module for the browser and WeChat. Only evaluate when a report opens.
 * Buildup has its own units. Never use an abnormality as an element index.
 */
const ailments=(()=>{
 const weapons=__WEAPONS__,monsters=__MONSTERS__,moves=__MOVES__,zones=__ZONES__
 const native=id=>weapons[id]||null
 const profile=name=>Object.prototype.hasOwnProperty.call(monsters,name)?monsters[name]:null
 const display=(id,g)=>native(id)?.join(' ')||(g[7]+(g[8]||''))
 function bottles(id,g){
  const meta=kit.meta(id)
  if(meta&&g[1]==='弓')return meta.map(n=>n+'瓶').join(' / ')
  if(meta&&g[1]==='斩斧')return meta[0]+(meta[1]?' '+meta[1]:'')
  return g[10]||''
 }
 function hint(id,g){
  const parts=[native(id)?.join(' ')]
  if(g[1]==='弓'||g[1]==='斩斧')parts.push(bottles(id,g))
  return parts.filter(Boolean).map(t=>'　'+t).join('')
 }
 const num=v=>String(+v.toFixed(2))
 const role={毒:150,麻痹:180,睡眠:150,爆破:70,眩晕:120}
 const desc='物种基础值，未乘任务、历战或人数倍率。以 34 种怪物的常见首次阈值判断易感性。'
 const caveat='积蓄不计入直伤 DPS。估算未扣自然衰减，未模拟触发后的重置、冷却及控场收益。'
 const ratio=v=>v==null?'未收录':v+'%'
 function zoneKO(i,m){
  if(training()||!rows[i]?.[m+3])return null
  return zones[groups[target][1]-1+i]?.[m]??null
 }
 function defenses(){
  const table=profile(base(target))
  if(!table)return []
  return Object.keys(role).map(name=>{
   const a=table[name]
   if(!a||a.immune)return {label:name+' · '+(a?'免疫':'未知'),first:'—',gain:'—',limit:'—',note:''}
   const rank=a.base<role[name]?(name==='毒'?'弱毒':'易感'):a.base>role[name]?'耐受':'一般'
   const effect=name==='爆破'?'每次 '+a.damage+' 伤害':'首次 '+a.duration+' 秒'+(name==='毒'?' · 共 '+a.damage+' 伤害':'')
   return {label:name+' · '+rank,first:a.base,gain:'+'+a.inc,limit:a.max,
    note:effect+'　每 '+a.interval+' 秒衰减 '+a.decay}
  })
 }
 // Use only sequences that follow the same order and number of contacts as
 // the motion table. A missing multiplier or a partial row is not a zero.
 function sequence(){
  const a=singles.get(),j=+config.move,t=config.tech||0
  if(a){
   let key=String(singles.id())
   if(w===1&&key==='11'&&singles.stage()===3)key='12'
   if(a.lv)key+='c'+singles.charge()
   else if(a.amp&&config.amped)key+='a'
   else if(a.saw&&config.saw)key+='s'
   if(a.insect===2||a.detonate||combo.k==='bow')return []
   return [key]
  }
  if(j===2)return []
  if(w===4)return t===1?[13]:t===2?[12]:j?[11]:[3,4,5]
  if(w===5)return t===2?[3]:t?[]:j?[0,2]:[4,5]
  if(w===3)return [[60,62],[59,61,63],[59],[61],[63],[59,60,61,62,63]][t]||[]
  if(w===0&&!t&&j)return [3]
  if(w===13&&!combo.k)return j?['0c3','4c3']:['0c3','4c3','7c3']
  return []
 }
 function contacts(field){
  const seq=sequence(),out=[]
  if(!seq.length)return null
  for(const key of seq){
   const values=moves[w]?.[key]?.[field]
   if(!values||values.some(v=>v==null))return null
   out.push(...values)
  }
  if(singles.get()?.dragon)out.length=Math.min(out.length,combo.hits.length)
  if(w===13&&!singles.get()&&field==='ail')return out
  return out.length===combo.hits.length&&combo.hits.every(hit=>hit[2]===1)?out:null
 }
 function level(name){
  return Math.min(3,config.gear.concat(config.gems.flat()).reduce((s,id)=>s+(pieces[id]?.find(p=>p[0]===name)?.[1]||0),0))
 }
 function buildup(){
  const out=[],id=config.gear[0],g=stats.gun,p=profile(base(target)),innate=native(id)
  const put=(name,value,note='')=>out.push([name,value,note])
  const ko=contacts('ko'),kc=zoneKO(zone[mode],mode)
  put(rows[zone[mode]][1]+' · 眩晕补正',ratio(kc))
  if(ko){
   const landing=cur[mode].path.map(r=>zoneKO(rows.indexOf(r),mode))
   if(landing.length===ko.length&&landing.every(v=>v!=null)){
    const lv=level('击晕术'),boost=[1,1.2,1.3,1.4][lv]
    const pts=ko.reduce((s,v,i)=>s+v*landing[i]/100,0)*boost
    put('本轮眩晕积蓄',num(pts),ko.map((v,i)=>v+'×'+landing[i]+'%').join(' + ')+(lv?'，合计再乘击晕术 Lv.'+lv+' ×'+boost:'')+'。按逐击落点估算。')
   }
  }else if(!training())put('本轮眩晕积蓄','—','当前招式没有完整的眩晕记录。')
  const weights=contacts('ail'),sum=weights?.reduce((s,v)=>s+v,0)
  if(innate){
   const [name,shown]=innate,lv=level(name+'属性强化')
   const panel=shown*[1,1.05,1.1,1.2][lv]+[0,10,20,50][lv]
   put(name+' · 武器面板',num(panel),lv?'基础 '+shown+' · '+name+'属性强化 Lv.'+lv:'武器基础值')
   if(p?.[name]?.immune)put(name+' · 目标免疫','无法触发')
   else if(sum!=null&&cur[mode].lines.length===weights.length){
    const crit=level('会心击【特殊】')
    const scale=([0,4,5,12].includes(w)?[1,1.1,1.2,1.4]:[1,1.05,1.1,1.2])[crit]
    const weighted=weights.reduce((s,v,i)=>s+v*(1+cur[mode].lines[i].pos*(scale-1)),0)
    const potential=panel/10*weighted
    put(name+' · 每轮期望积蓄',num(potential/3)+' / '+num(potential/2),
     '假设每击分别有 1/3、1/2 概率积蓄。面板 ÷ 10 × 补正之和 '+num(sum)+(crit?'，按每击正会心率折算会心击【特殊】 Lv.'+crit+' 后为 '+num(weighted):'')+'。两种假设均不保证触发。')
   }else put(name+' · 每轮积蓄','—','当前招式的异常补正不完整，仅列武器面板。')
   const skip=['蓄力大师','蓄击强化','毒伤害强化'].filter(s=>level(s)&&(s!=='毒伤害强化'||name==='毒'))
   if(skip.length)put('未折算的技能',skip.join('、'))
  }
  if(w===13&&['毒','麻痹','睡眠','爆破'].includes(kit.coat())){
   const name=kit.coat()
   const disputed=singles.chargeable()&&singles.charge()<3
   put(name+'瓶 · 异常补正',sum==null||disputed?'待核实':'基础合计 ×'+num(sum),p?.[name]?.immune?'该目标免疫。':disputed?'低蓄力档的公开数据有分歧。':'未含技能，未核实每箭基础积蓄，暂不推算触发次数。')
  }else if(w===13&&kit.coat()==='减气')put('减气瓶','未估算','未核实减气和眩晕的瓶补正。')
  if(w===8&&['毒瓶','麻痹瓶','减气瓶'].includes(g[10])){
   const v=kit.meta()?.[0]===g[10]?kit.meta()[1]:null
   put('斩斧 · '+g[10],v?'瓶面板 '+v:'未标数值','仅列瓶信息，未合并剑击和追击的瓶积蓄。')
  }
  if(w===11||w===12){
   const rounds=allAmmo(),names={poison:'毒',paralysis:'麻痹',sleep:'睡眠',exhaust:'减气',sticky:'彻甲榴'}
   const list=Object.keys(names).filter(k=>rounds[k]?.[1]).map(k=>names[k]+'弹 Lv.'+rounds[k][0]+' ×'+rounds[k][1])
   if(list.length)put('可用特殊弹','弹匣容量',list.join(' · ')+'。仅列装填信息。')
  }
  return out
 }
 // Independent, observed contribution. No proc-rate or player-count inference.
 let trial
 function sample(){
  const scope=JSON.stringify([target,hpPanel.save(),w,config.gear[0]])
  if(trial?.scope!==scope)trial={scope,seconds:60,poison:0,blast:0}
  return trial
 }
 function set(key,v){
  if(!['seconds','poison','blast'].includes(key)||!Number.isFinite(v))return
  const t=sample()
  if(key==='seconds')t.seconds=Math.min(36000,Math.max(1,v))
  if(key==='blast')t.blast=Math.min(999,Math.max(0,Math.floor(v)))
  t.poison=Math.min(t.seconds,Math.max(0,key==='poison'?v:t.poison))
 }
 function bonus(){
  const t=sample(),p=profile(base(target))
  if(!p)return null
  const poison=p.毒.immune?0:t.poison*p.毒.damage/p.毒.duration
  const blast=p.爆破.immune?0:t.blast*p.爆破.damage
  return {...t,allowPoison:!p.毒.immune,allowBlast:!p.爆破.immune,damage:num(poison+blast),dps:num((poison+blast)/t.seconds)}
 }
 return {native,profile,display,bottles,hint,zoneKO,ratio,defenses,buildup,bonus,set,desc,caveat}
})()
