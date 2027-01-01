// The page only receives display values. Catalog lookups and mutations stay in this module.
const numbered=(a,start=0)=>a.map((x,i)=>[i+start,x])
const count=(a,b,s='')=>Array.from({length:b-a+1},(_,i)=>[i+a,(i+a)+s])
const steps=count(0,20).map(([i])=>[i*5,i*5+'%'])
const binary=numbered(['关闭','开启'])
const slotNames=['主武器','头部','胸部','手部','腰部','腿部','护石']
const weaponNames=types.map(x=>x==='双剑'?'双刀':x)
const listParts=m=>ind(rows,x=>x[m+3]).map(([x,i])=>[i,x[1]])
const levels=m=>groups[m][0].split(' / ')[1]
const variants=n=>ind(groups,(_,i)=>base(i)===n).map(([x,i])=>[i,levels(i)])
const phases=['怒前','怒后']
function chooseGear(i,id){
 const c=config,e=catalog[id]
 if(!e||e[1]!==gearType(i))throw Error('装备类型不匹配')
 armorUpgrade.replace(c,i,id,armorUpgrade.has(c,id))
 const slots=armorUpgrade.get(c,id)
 c.gems[i]=c.gems[i].map((v,j)=>v>=0&&catalog[v][2]<=slots[2+j]?v:-1)
 if(i===0){
  delete c.edgeLimit
  c.bottle=0
  const f=forge.focus(w,id)
  if(f<0)delete c.art
  else if(c.art?.[0]!==f)c.art=forge.makeArt(w,f)
  if(c.ammo&&w!==13&&!allAmmo()[c.ammo])c.ammo=''
 }
}
// Select both phase variants before scoring. A part-list selection can still
// override the active variant, so evaluating inside pickPart would do it twice.
function pickPart(i){
 const prior=partStates.get(part(rows[i]))
 if(prior&&prior.every((v,m)=>rows[v]?.[3+m]))zone=prior.slice()
 else {preparePhase(i);rememberZones()}
}
function apply(key,x){
 const [k,id,b]=key.split('.'),i=Number(id),j=Number(b)
 const c=config
 if(k==='hunt'){
  const list=variants(names[x])
  target=(list.find(v=>v[1]===levels(target))||list[0])[0];setup();return
 }
 if(k==='tier'){target=x;setup();return}
 if(k==='weapon'){
  shotRoutes.set(w,[pathMode,customPaths]);w=x
  ;[pathMode,customPaths]=shotRoutes.get(w)||[training()?0:1,[[],[]]]
 }else if(k==='part'){
  if(!rows[x]?.[3+mode])return
  if(part(rows[x])!==part(rows[zone[mode]]))pickPart(x)
  zone[mode]=x;rememberZones();return update()
 }else if(k==='pin'){
  const a=ind(rows,r=>part(r)===x&&r[3+mode])
  if(a.length)pickPart((a.find(([r])=>r[2]==='常规')||a[0])[1])
  return update()
 }else if(k==='zone'){mode=i;zone[i]=x;rememberZones();return update()}
 else if(k==='path')return routeMode(x)
 else if(k==='ticks')return changeHits(x)
 else if(k==='hit')return combo.seq?setPartHit(mode,i,x):editPath(mode,i,x)
 else if(k==='dummy'){dummyStar=x;hpPanel.render(true)}
 else if(k==='rank')dummyLow=!!x
 else if(k==='hp')hpPanel.set(id,x)
 else if(k==='gear')chooseGear(i,x)
 else if(k==='gem')c.gems[i][j]=x
 else if(k==='art'){
  const a=c.art.slice()
  a[i]=x
  const err=forge.error(w,a)
  if(err)throw Error(err)
  c.art=a
  if(w===13)c.bottle=0
  if((w===11||w===12)&&c.ammo&&!allAmmo()[c.ammo])c.ammo=''
 }else if(k==='preset'){
  work[w]=x===0?beginner():x===1?make(w):graduation(w);fireMode=0
 }else if(k==='fire')fireMode=x
 else if(k==='supply'){
  let v=supplies.save()
  if(id==='trio')Object.assign(v,{drug:2,seed:1,pill:0,powder:1,seconds:0})
  else v[id]=x
  supplies.load(id==='reset'?{}:v)
 }else if(k==='fx')c.fx={...c.fx,[id]:x}
 else if(k==='trig'){
  if(c.triggers)delete c.triggers[i]
  if(i===19)c.burst=x
  else if(i===22)c.guts=!!x
  else if(i===23)c.triggers={...c.triggers,23:!!x}
  else c.boost[coverIndex[i]]=x
 }else if(k==='move'){kit.selectMove(x);return}
 else if(k==='ammo'){setAmmo(x);return}
 else if(k==='opt'){kit.change(id,x);return}
 else if(k==='time'){
  const t=c.move===2?'':kit.timeKey(combo.k)
  if(t)c.durations={...c.durations,[t]:x}
  else c.time[c.move]=x
 }else if(['custom','boost','raw','charm'].includes(k))c[k][i]=x
 loadGear()
}
// pack() only serializes the active weapon. A failed edit or import must
// also preserve the other weapons' routes, which restore() normally clears.
function rollbackPoint(){
 const last=pack(),prior={...work},paths=Array.from(shotRoutes),battleMode=lastBattleMode
 return ()=>{
  work=prior
  restore(last)
  lastBattleMode=battleMode
  for(const [key,value] of paths)shotRoutes.set(key,value)
 }
}
function safeChange(k,v){
 if(k==='latentUptime')return setLatentUptime(v)
 if(k==='latentAuto')return setLatentUptime(null)
 if(k.startsWith('trial.'))return ailments.set(k.slice(6),v)
 // Both phases were computed on the last damage change.
 if(k==='mode'&&(v===0||v===1)){mode=v;return}
 if(k==='ratio'&&Number.isFinite(v)&&v>=0&&v<=100){rate=v;return}
 if(k==='ticks'&&(!Number.isInteger(v)||v<1||v>combo.max||!combo.k))throw Error('命中次数超出范围')
 if(k==='mode'||k==='ratio')throw Error('阶段或占比超出范围')
 const rollback=rollbackPoint()
 try{apply(k,v);if(cur.some(c=>!Number.isFinite(c.all)))throw Error('无法计算此组合')}
 catch(e){rollback();throw e}
}
function load(b){
 const rollback=rollbackPoint()
 try{restore(b,true);restore(b);if(!cur.every(c=>Number.isFinite(c.all)))throw Error()}
 catch(e){rollback();throw Error('配装数据不完整或版本不兼容')}
}
function home(){
 const r=rows[zone[mode]],hp=hpPanel.panel(),[star,,num]=hpPanel.save(),c=cur[mode],n=base(target)
 const af=c.lines.filter(l=>!l.special).map(l=>Math.round(100*l.cf))
 const low=Math.min(...af),high=Math.max(...af)
 return {monster:n,english:groups[target][7].replace(/[-_]/g,' ').toUpperCase(),tier:levels(target),dummy:training(),
  star:training()?'★ '+dummyStar:'★ '+star+'　│　'+(num===1?'单人':num+' 人'),blood:hp.blood,quest:hp.title,phase:phases[mode],mode,
  selected:r[1],key:part(r),parts:keys.filter(k=>rows.some(x=>part(x)===k&&x[3+mode])),
  hz:r.slice(6+8*mode,14+8*mode),weapon:weaponNames[w],move:combo.name,all:fmt(c.all),sec:combo.sec||0,
  dps:fmt(c.dps),average:combo.sec?fmt(cur[0].dps*(1-rate/100)+cur[1].dps*rate/100):'—',
  aff:!af.length?'—':(low===high?low:low+'~'+high)+'%',rate,attack:fmt(stats.raw+4*mode*stats.agi)}
}
let options=new Map()
function fieldRow(key,label,items,v,note=''){
 options.set(key,{items,v,label})
 return {key,label,note,value:items.find(a=>a[0]===v)?.[1]||'选择',toggle:items===binary,on:!!v}
}
function panel(side,tab,slot){
 options.clear()
 const sections=[],c=cur[mode],sk=stats.sk,fx=stats.fx,gun=stats.gun,b=supplies.save()
 function section(title,note=''){sections.push({title,note,rows:[]})}
 const add=row=>{const list=sections[sections.length-1].rows;list.push({...row,uid:row.key||"info"+list.length})}
 const pick=(...a)=>add(fieldRow(...a))
 const button=(key,label,value,note='')=>add({key,label,value,note})
 const number=(key,label,value,max=10000,min=0,note='')=>add({key,label,value,note,max,min,number:true})
 const info=(label,value,note='')=>add({key:'',label,value,note})
 const bar=(label,value,width,accent=false,key='')=>add({label,value,width,accent,key,bar:true})
 const moveSelect=()=>{
  const {entries,v}=kit.choices()
  pick('move','招式选择',entries,v)
  number('time','每轮耗时 / 秒',combo.sec||0,3600,0,'可按实测修改，未计时仅显示伤害')
 }
 if(side==='left'&&tab===0){
  section('装备配置')
  pick('weapon','武器类型',numbered(weaponNames),w)
  button('presets','更换预设','开荒 / 通用 / 机械')
  config.gear.forEach((_,i)=>{
   let v=item(i)
   button('slot.'+i,slotNames[i],v[0],v.slice(2,5).map((s,j)=>s?(catalog[config.gems[i][j]]?.[0]||'空槽 '+s):'').filter(Boolean).join('  ·  '))
  })
  section('武器面板')
  info('攻击 / 会心',gun[5]+' / '+pct(gun[6]))
  info(ailments.display(config.gear[0],gun),gun[10]||gun[9])
  if(forge.current(config))button('slot.0','机械武器','调整词条',forge.describe(w,config.art))
  section('我的配装','保存到本机，配装码可与网页版互通。')
  button('save','保存当前配装','＋');button('library','我的装备','武器 / 护石');button('compare','配装对比','最多三套');button('share','分享配装','海报 / 配装码');button('import','导入配装','预览');button('faces','捏脸码库','猎人 / 随从猫')
 }else if(side==='left'&&tab===4){
  const i=slot,e=item(i)
  section(slotNames[i],e[11]||'可按名称搜索替换')
  button('gear.'+i,'更换装备',e[0])
  e.slice(2,5).forEach((s,j)=>{if(s)button('gem.'+i+'.'+j,gemType(i,j)+'　'+s,catalog[config.gems[i][j]]?.[0]||'空槽')})
  if(!i&&forge.current(config)){
   const a=config.art,art=(i,title,arr)=>pick('art.'+i,title,arr,a[i])
   section('机械武器',forge.titles[a[0]]+' · 激化类型可在更换装备中选择')
   art(1,'零件属性',numbered(attr.slice(1),1));art(2,'同属性零件',count(2,3,' 件'))
   art(3,'生产加成',numbered(['3 会心','1 攻 2 会','2 攻 1 会','3 攻击']))
   if(w===11||w===12)art(11,'属性弹等级',count(1,2))
   if(a[0]){art(4,'系列技能',numbered(['无',...forge.sets]));art(5,'组合技能',numbered(['无',...forge.groupsList]))}
   section('复原强化')
   for(let j=6;j<11;j++)art(j,'词条 '+(j-5),forge.validRolls(w,a[0]).map(k=>[k,forge.rollName(w,k)]))
  }
  if(e[0].startsWith('自定')){
   if(i)skills.forEach((s,j)=>pick('charm.'+j,s,count(0,5),config.charm[j]))
   else {['攻击','会心 %','属性面板'].forEach((s,j)=>number('raw.'+j,s,config.raw[j],j===1?100:5000,j===1?-100:0));pick('raw.3','属性',numbered(attr),config.raw[3]);if(w<11)pick('raw.4','斩味',numbered(sharp.slice(1),1),config.raw[4])}
  }
 }else if(side==='left'&&tab===1){
  section('技能触发','弱点特效按每击判断，挑战者随怒态生效。'+(sk[23]?'力量解放的覆盖率仅用于「分析 → 伤害总览」的整场估算，耐力节省不折算为 DPS。':''))
  const co=triggerConfig(config)
  if(sk[4])info('挑战者 Lv.'+sk[4],mode?'怒后 · 生效':'怒前 · 关闭')
  if(sk[3]){
   const h=c.lines.filter(x=>!x.special)
   info('弱点特效 Lv.'+sk[3],h.reduce((a,x)=>a+(x.bonus?x.count:0),0)+' / '+h.reduce((a,x)=>a+x.count,0)+' 击')
  }
  for(const id of [23,5,6,7,8,14,15,19,22]){
   if(!sk[id]||([14,15].includes(id)&&sk[id]<2)||id===22&&sk[id]<3)continue
   if(id===23){
    const p=latentInfo(config,sk[id])
    pick('trig.23',p.name,binary,+p.on,p.note+'\n'+latentReport().window)
    continue
   }
   const name=({14:'苍雷',15:'黑蚀克服',22:'霸主之魂'})[id]||skills[id]
   if(id===8&&fireMode){info(name,'开火时不可用');continue}
   const v=id===19?co.burst??2:id===22?+(co.guts!==false):co.boost[coverIndex[id]]
   pick('trig.'+id,name,id===19?numbered(['未发动','首击后','五击后']):id===22?numbered(['已消耗','未消耗']):steps,v)
  }
  section('套装技能','件数包含机械武器词条。部分效果仅展示，不计入伤害。')
  const effect=(k,label,values=binary,def=0)=>pick('fx.'+k,label,values,fx.flags[k]??def)
  for(const s of Object.keys(fx.sources).sort((a,b)=>fx.level[b]-fx.level[a])){
   const id=+s,name=setFX.byId[id],entries=setFX.book[name][1],lv=fx.level[id],n=fx.sources[id].length
   info(name+' · '+n+' 件',lv?'Lv.'+lv+' '+entries[lv-1][1]:entries[0][0]+' 件激活',lv?entries[lv-1][2]:'')
   if(!lv)continue
   if([170,171,175,179,188,165].includes(id)||id===215&&lv===2&&sk[7])effect(id,'触发状态')
   if(id===168)effect(id,'力尽次数',count(0,2))
   if(id===237)effect(id,'共鸣状态',numbered(['未满足','远','近']))
   if(id===212)effect(211,'苍雷一闪')
   if(id===178&&fx.other['怨恨'])effect(178,'恨击',binary,1)
  }
  if(fx.white||fx.level[180])effect(180,'火焰追击',numbered(['不计','冷却就绪','持续输出']),2)
  if(fx.level[236]||fx.other['怨恨'])effect(60,'红血')
  for(const [i,n] of [[28,'攻击守势'],[111,'攻势'],[113,'因祸得福']])if(fx.other[n])effect(i,n)
  if(sk[26]){effect(191,'属性变换');if(fx.flags[191])effect(192,'龙属性追击')}
  section('装备技能')
  sk.forEach((v,i)=>{if(v&&!setFX.book[skills[i]])info(skills[i],'Lv.'+v)})
 }else if(side==='left'&&tab===2){
  section('道具与开火','种子、药丸、休息术和鬼人弹取最高值。')
  pick('fire','开火条件',numbered(['不开火','猫火 ×1.35',...(sk[21]?['装备火场怪力']:[])]),fireMode)
  button('trio','鬼人三件套','一键使用')
  const supply=(k,n,a=binary)=>pick('supply.'+k,n,a,b[k])
  supply('drug','鬼人药',numbered(['关闭','普通 +5','大 +7']))
  for(const [k,n] of [['seed','怪力种子'],['powder','鬼人粉尘'],['pill','怪力药丸'],['bullet','鬼人弹'],['charm','力量之护符']])supply(k,n)
  number('supply.seconds','用药后秒数',b.seconds,3600)
  section('猫饭与支援')
  supply('meal','餐点',numbered(['未用餐','烤肉','聚落 / 集会所','鱼 / 菜']))
  if(b.meal){supply('mood','无常术',numbered(['未触发','小','大']));supply('wet','水心术');supply('rest','休息术')}
  supply('mantle','衣装',numbered(['关闭','回避成功','蚀攻 · 克服前','蚀攻 · 克服后']))
  if(b.mantle)supply('uptime','覆盖率',steps)
  supply('cat','随从支援');supply('horn','旋律',numbered(['关闭','×1.03','×1.05','×1.10']))
  button('clear','外部增益','清空')
 }else if(side==='left'){
  section('输出招式',singles.note()||'')
  moveSelect()
  if(config.move===2){number('custom.0','动作值',config.custom[0]);number('custom.1','属性补正',config.custom[1])}
  else{
   const opt=(label,key,arr,d=0)=>{pick('opt.'+key,label,arr,config[key]??d);return ''}
   const sw=(l,k)=>opt(l,k,binary)
   singles.options(opt,sw,numbered)
   if(w<11){const mx=sharp.indexOf(item(0)[9]);opt('斩味','edgeLimit',[[0,'默认 '+sharp[mx]],...numbered(sharp.slice(1,mx),1)])}
   if(w===13){opt('装填瓶','bottle',[...numbered(kit.coatings().map(x=>x+'瓶')),[-1,'不装瓶']]);if(!singles.get())pick('ammo','射击方式',[['','平射 / 刚射'],['dragonShot','龙之箭']],config.ammo||'')}
   if(w===5){sw('自我强化重奏','song');if(config.tech===1)opt('响鸣音波','waves',count(0,10),10)}
   if(w===8||w===9){
    if(item(0)[0].startsWith('自定'))opt('瓶种','phial',numbered(w===8?['强击瓶','强属性瓶','灭龙瓶','毒瓶','麻痹瓶','减气瓶']:['榴弹瓶','强属性瓶']))
    else info('瓶种',gun[10])
    if(!singles.get()){
     if(w===8){if(!kit.sword())sw('斧强化','axePower');else if(!config.tech||config.tech===4)sw('高出力追击','amped')}
     else{if(config.tech)opt('超解瓶数','stocks',count(1,5),5);else sw('红盾','shield');if(config.tech||config.move)sw('强化瓶','enhanced');else sw('红剑追击','charged');if(config.move===1)opt('二解瓶爆','cbOff',numbered(['计两次','不计']))}
    }
   }
   if(w===10&&!singles.get()&&!config.tech&&config.move)opt('精华','extract',numbered(['未强化','红白','三灯']))
   if((w===11||w===12)&&!singles.get()){
    const a=allAmmo(),arr=Object.entries(a).filter(([k])=>kit.ammoNames[k]).map(([k,[lv,n]])=>[k==='normal'?'':k,kit.ammoNames[k]+' Lv.'+lv+' · '+n+' 发'])
    if(!a.normal)arr.unshift(['','通常弹 · 自定'])
    pick('ammo','装填弹种',arr,config.ammo||'')
    if(w===11){if(!config.move)opt('射击阶段','chase',numbered(['起手','仅追击']));if(a[config.ammo||'normal']?.[2])sw('速射模式','rapid')}
   }
   if(combo.k&&combo.max>1)pick('ticks','贯穿命中',count(1,combo.max,' 跳'),combo.num)
  }
  section('招式参数')
  info('动作值合计',fmt(c.mv));info('属性补正合计',String(+combo.em.toFixed(3)))
  button('details','逐段核算','查看')
 }else if(tab===0){
  section('单轮伤害构成')
  add({mix:true,phys:fmt(c.phys),elem:fmt(c.element),added:fmt(c.added),pw:pct(c.phys/(c.all||1)),ew:pct(c.element/(c.all||1))})
  section('怒前与怒后',combo.sec?'按愤怒时间加权，循环耗时为示例或手填值。':'当前显示单轮伤害，填写耗时后计算 DPS。')
  cur.forEach((q,m)=>bar(phases[m],fmt(combo.sec?q.dps:q.all),pct(q.all/Math.max(...cur.map(a=>a.all),1)),m===1,'phase.'+m))
  if(combo.sec){add({slider:true});info('综合 DPS',home().average)}
  button('details',combo.k?'贯穿路径':'逐段核算',combo.k?c.path.map(r=>r[1]).join(' → '):c.lines.length+' 段')
  const power=latentReport()
  if(power){
   section('力量解放 · 整场估算',power.rule)
   number('latentUptime','整场覆盖率 %',power.coverage,100)
   if(!power.auto)button('latentAuto','恢复自动估算','自动')
   info('未发动 / 发动中',fmt(power.off)+' / '+fmt(power.on))
   info('整场估算 '+power.unit,fmt(power.mean),power.estimate)
  }
  section('输出循环')
  button('actions','招式与耗时',combo.name,combo.sec?combo.sec+' 秒 / 轮':'待计时')
  info('有效攻击',home().attack)
  if(!training())button('defenses','异常与眩晕','查看怪物信息','毒与爆破伤害单独试算，未合入上方 DPS。')
 }else if(tab===1){
  section('部位肉质',base(target)==='锁刃龙'?'锁翼刃形态与怒态独立，默认单刃、双刃仅作对比。':'分别选择怒前和怒后的部位与状态。')
  zone.forEach((z,m)=>{pick('zone.'+m,phases[m],listParts(m),z);add({hz:rows[z].slice(6+8*m,14+8*m)})})
  if(!training())button('defenses','眩晕补正',zone.map((z,m)=>phases[m]+' '+ailments.ratio(ailments.zoneKO(z,m))).join(' / '),'点击查看耐性与本轮积蓄')
  section('同部位整轮对比','按当前怒态排序，不含伤口、白痕及特殊弱点。')
  const rank=ind(rows,r=>r[mode+3]&&!['伤口','白痕','弱点'].includes(r[2])).map(([r,i])=>[i,r[1],score(r,mode).all]).sort((a,b)=>b[2]-a[2])
  rank.forEach(([i,n,v])=>bar(n,fmt(v),pct(v/(rank[0][2]||1)),i===zone[mode],'rankpart.'+i))
 }else if(tab===2){
  section(combo.k?'贯穿路径':'逐段核算',combo.k?'候选路径按每跳重新计算弱特与衰减，未验证实际弹道交点。':'按招式顺序拆分，固定伤害段不计会心。')
  pick('mode','阶段',numbered(phases),mode)
  if(combo.k&&combo.max>1){
   pick('path','路径方案',numbered(['固定部位','候选路径择优','锁翼刃 → 头 → 锁翼刃','手动逐跳']),pathMode)
   pick('ticks','命中次数',count(1,combo.max,' 跳'),combo.num)
  }
  c.lines.forEach((l,i)=>{
   const title=(i+1)+'  /  '+l.count+' 击',note='物理 '+fmt(l.ph)+'　属性 '+fmt(l.et)+'　会心 '+pct(l.cf)+'\n肉质 '+l.meat+'　吸收 '+l.abs+'　弱特 +'+pct(l.bonus)
   if(combo.num>1&&(combo.seq||combo.k))pick('hit.'+i,title,listParts(mode),rows.indexOf(l.r),note)
   else info(title,l.r[1],note)
  })
 }else{
  const hp=hpPanel.panel(),[star,quest,n]=hpPanel.save()
  section('任务条件')
  pick('tier','个体',variants(base(target)),target)
  if(training()){
   pick('dummy','木桩强度',count(1,9,' 星'),dummyStar)
   pick('rank','追击基准',numbered(['上位','下位']),+dummyLow)
   section('训练说明','正面皮靶指木桶下方画有黄色锯齿纹的皮面。强度不改变此处肉质。★8、9 仅作扩展对照，怒后为模拟触发。')
  }else{
   pick('hp.star','任务星级',hp.stars,star);pick('hp.people','人数',hp.people,n);pick('hp.quest','选择任务',hp.quests,quest)
   section(hp.blood,hp.desc+' · 仅当前目标初始体力')
   section('异常耐性',ailments.desc)
   sections[sections.length-1].defenses=true
   ailments.defenses().forEach(r=>add(r))
   section('当前招式 · '+phases[mode],combo.name+'。'+ailments.caveat)
   ailments.buildup().forEach(r=>info(...r))
   const trial=ailments.bonus()
   if(trial){
    section('毒与爆破 · 单独试算','填写实测或假设的中毒累计秒数和爆破次数。按基础伤害折算，结果仅在本次试算使用。')
    number('trial.seconds','狩猎时长 / 秒',trial.seconds,36000,1)
    if(trial.allowPoison)number('trial.poison','中毒时长 / 秒',trial.poison,trial.seconds)
    if(trial.allowBlast)number('trial.blast','爆破次数',trial.blast,999)
    info('异常伤害 '+trial.damage,trial.dps+' DPS')
   }
   section('任务血量明细')
   hp.info.forEach(t=>info('','',t))
  }
 }
 return sections
}
function pickList(key){
 const [k,a,b]=key.split('.'),i=+a,j=+b
 let label,items,v
 if(k==='hunt'){label='选择怪物';items=numbered(names);v=names.indexOf(base(target))}
 else if(k==='part'){label='命中部位';items=listParts(mode);v=zone[mode]}
 else if(k==='tier'){label='选择个体';items=variants(base(target));v=target}
 else if(k==='presets'){label='替换当前配装';items=numbered(['开荒','通用校服','机械武器示例']);key='preset'}
 else if(k==='gear'){
  label='选择'+slotNames[i];v=config.gear[i]
  items=ind(catalog,e=>e[1]===gearType(i)&&(!e[0].startsWith('自定护石')||e[0].includes(types[w]))).map(([e,t])=>[t,(!i&&forge.focus(w,t)>=0?'机械 · '+forge.titles[forge.focus(w,t)]+' · '+e[0].split('（')[0]:e[0]),(!i?'攻 '+e[5]+'　'+ailments.display(t,e)+'　'+ailments.bottles(t,e)+'  ':'')+(e[11]||'')])
 }else if(k==='gem'){
  label='选择装饰品';v=config.gems[i][j];items=[[-1,'卸下'],...ind(catalog,e=>e[1]===gemType(i,j)&&e[2]<=item(i)[2+j]).map(([e,t])=>[t,e[0],e[11]||''])]
 }else{
  const option=options.get(key)
  if(!option)return null
  ;({label,items,v}=option)
 }
 return {label,items,v,key}
}
setup()
module.exports={home,impact,panel,choices:pickList,pack,load,change:safeChange}
