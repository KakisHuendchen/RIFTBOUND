def combat(s,src):
 def replace(key,value):
  nonlocal s
  assert s.count(key)==1,(key,s.count(key))
  s=s.replace(key,value)
 def section(start,end,value):
  nonlocal s
  a=s.index(start); b=s.index(end,a+len(start))
  s=s[:a]+value+s[b:]
 key='function calcStats(configInput=config)'
 replace(key,(src/'combat.js').read_text()+'\n'+key)
 replace('function pack(){return clone({hp:', 'function pack(){return clone({supplies:supplies.save(),hp:')
 replace('shotRoutes.clear();hpPanel.load(b.hp);setup(true)', 'shotRoutes.clear();supplies.load(b.supplies);hpPanel.load(b.hp);setup(true)')
 replace("triggersPanel();store('last',pack())","triggersPanel();supplies.draw();drawAudit();store('last',pack())")
 replace('let baseAtk=gun[5]', 'const ext=supplies.effects()\n let baseAtk=ext.cat*ext.horn*gun[5]')
 replace('let raw=baseAtk+[0,3,5', '''const mantleExtra=baseAtk*(ext.factor-1),scaledBase=baseAtk+mantleExtra*ext.duty
 let raw=scaledBase+ext.flat+[0,3,5''')
 section(' let odds=[[gun[6]', '\n}', ''' let distribution=[[gun[6]+eye*.04+aff/100,1,0,0]]
 // The panel contains the mean flat bonus. Restore its two conditional values
 // so that an attack increase and its accompanying affinity roll stay paired.
 function branch(bonus,q,attack=0){
  if(!q||(!bonus&&!attack))return
  distribution=distribution.flatMap(([a,p,o])=>q===1?[[a+bonus,p,o,0]]:
   [[a+bonus,p*q,o+attack*(1-q),0],[a,p*(1-q),o-attack*q,0]])
 }
 branch(mm*.1,sm/100)
 branch(sea>=2?.15:0,sl/100)
 branch(gore>=2?.15+[0,.03,.06,.1][anti]:0,sg/100,gore>=4?5:0)
 branch(sk[23]*.1,latentActive(config)?1:0)
 branch(ext.aff,ext.duty,mantleExtra)
 const equipped=name=>Math.min(3,config.gear.concat(config.gems.flat()).reduce((a,id)=>a+(pieces[id]?.find(r=>r[0]===name)?.[1]||0),0))
 const opening=bullet?equipped('首发迅击'):0,magazine=(opening||sk[25])?shotCapacity():0
 if(magazine&&(opening||magazine>=4)){
  const lv=sk[25],fa=[0,.08,.10,.12][lv],add=[0,3,6,10][lv],weights=shotWeights(magazine,opening,!!lv)
  distribution=distribution.flatMap(([a,p,o])=>weights.map(([phase,q])=>[a+(phase===1||phase===2?fa:0),p*q,o,phase===2?add:phase===3?5*opening:0,phase===2?1.05:phase===3?1.1:1]))
 }
 const artillery=[7,9].includes(w)?equipped('炮术'):0
 return {raw,el,gun,sk,weak,agi,crit,distribution,opening,magazine,ext,scaledBase,artillery,emul,eadd,bullet,cache:new Map()}''')
 replace('raw,el,gun,weak,agi,crit,odds,emul,eadd,bullet','raw,el,gun,weak,agi,emul,eadd,bullet')
 section(' let cf=0,cm=1,positive=0',' let weighted=e*abs',''' const ck=m+bonus
 let outcome=stats.cache.get(ck)
 if(!outcome){
  outcome=hitExpectation(stats,power,bonus+m*[0,.03,.05,.07,.1,.15][agi])
  stats.cache.set(ck,outcome)
 }
 let cf=outcome.pos-outcome.neg
''')
 section(' let physical=power*cm',' let ph=physical*v',''' let physical=outcome.physical
 // For elemental ammo the rapid-fire correction affects the scalable
 // term, before adding flat element per projectile. Both terms use HZV.
 let perElement=bullet?(gun[7]==='无'||!e?0:outcome.elementPower*gun[8]*emul/1000+outcome.elementMul*eadd*count/e):elem*outcome.elementShot
''')
 replace('let et=critical*elem*weighted/100','let et=perElement*weighted/100')
 replace('if(details)lines.push({r,tag,meat,baseH,abs,cf,bonus,ph,et,v,e,count})',"""if(details){
  const special=['音波','炮击','瓶爆'].includes(tag)
  lines.push({r,tag,meat,baseH,abs,cf,bonus,ph,et,v,e,count,special,pos:special?0:outcome.pos,neg:special?0:outcome.neg,pm:special?1:outcome.pm,emulCrit:special?1:outcome.elementMul,over:special?0:outcome.overflow})
 }""")
 replace('ph=g[5]*v/100*count','ph=(power+stats.scaledBase*.05*stats.artillery)*v/100*count')
 replace('et=fire/10*r[9+8*m]', 'et=(fire+30*stats.artillery)/10*r[9+8*m]')
 replace('ph=imp?power*raw','ph=imp?(power+stats.scaledBase*.1*stats.artillery)*raw')
 replace('不计炮术、装填扩充','计入炮术，未计装填扩充')
 replace('瓶爆不会心，未计炮术','瓶爆不会心，炮术只影响榴弹瓶')
 replace('if(sk[25]&&kind()===\'bow\')','if(sk[25]&&w>=11)')
 replace('按射击顺序估算',"""'+(stats.magazine>=4?'按 '+stats.magazine+' 发整装平均':'本次不触发')+'""")
 replace('i<25||i===25&&kind()==="bow"','i<25||i===25&&w>=11')
 replace("idx>=0&&(idx<25||idx===25&&combo.k==='bow')","idx>=0&&(idx<25||idx===25&&w>=11)||k==='炮术'&&[7,9].includes(w)||k==='首发迅击'&&stats.bullet")
 replace(" let g=stats.gun;$('stats')",""" if(stats.opening)$('skills').insertAdjacentHTML('beforeend','<span class="chip">首发迅击<b>'+stats.opening+'</b></span>')
 if(stats.artillery)$('skills').insertAdjacentHTML('beforeend','<span class="chip">炮术<b>'+stats.artillery+'</b></span>')
 let g=stats.gun;$('stats')""")
 replace('弩强四、炽热化','炽热化')
 section('属性会心按大剑','属性变换、炽热化等','会心击【属性】按大剑、大锤、狩猎笛、重弩每级 7%，其余 5% 估算。强四射击按弓装瓶十发或弩弹匣容量平均，第 4 发起增加会心，第 4、6 发增加物理攻击，基础属性按 ×1.05 估算。弩首发迅击按装满后首发的攻击和基础属性加成计算。')
 replace("[['装备及技能',", """[['伤害与会心','https://macarongamemo.com/entry/mhwilds-damage_calculation'],['道具叠加','https://wildsbuilds.com/wiki/items/'],['餐点','https://wildsbuilds.com/wiki/meals/'],['攻击增益','https://macarongamemo.com/entry/mhwilds-damage_up'],['蚀攻衣装','https://macarongamemo.com/entry/mhwilds-corrupted_mantle'],['射击属性实测','https://note.com/kehaar6/n/n71765756ee8c'],['强四射击','https://mhws-info.eggtargaryen.com/zh-hans/skill_details/HunterSkill_197'],['炮术','https://mhws-info.eggtargaryen.com/zh-hans/skill_details/HunterSkill_035'],['弩弹修正','https://kuroyonhon.com/mhwilds/d/dame.php'],['装备及技能',""")
 replace('function critDamage(level)',(src/'melee.js').read_text()+'\nfunction critDamage(level)')
 replace('let raw=scaledBase+ext.flat','let raw=scaledBase+ext.flat+(w===8&&config.axePower&&config.tech>=2?10:0)')
 replace('let phys=0,element=0,lines=[]','let actualMv=0,phys=0,element=0,lines=[]')
 replace(' let meat=r[o+dtype]',""" if(tag==='真蓄判定'){
  const strong=path[i-1][o+dtype]>=45
  v=strong?267:209;tag=strong?'真蓄强击':'真蓄末击'
 }
 actualMv+=v
 let meat=r[o+dtype]""")
 replace('return {h,a,f,phys,element,all,dps:','return {h,a,f,phys,element,all,mv:actualMv,dps:')
 replace('fmt(combo.mv)','fmt(cur[mode].mv)')
 replace('combo.seq?Math.min(1,e)','combo.seq?e/count')
 replace(' let ph=physical*v/100',""" if(w===8&&tag==='追击'&&gun[7]!=='无'&&e){
  const baseElement=gun[8]/10*(gun[10]==='强属性瓶'?1.45:1)*emul
  perElement=Math.min(Math.max(gun[8]*2.3,gun[8]+400)/10,baseElement*e+eadd)*outcome.elementMul/e
 }
 let ph=physical*v/100""")
 replace('可分别指定怒前、怒后各段的落点。','可分别指定怒前、怒后各段的落点。点击「逐段核算」查看动作值和属性补正。')
 replace('function pack(){return clone({supplies:', 'function pack(){return clone({hitFormat:2,supplies:')
 replace('work[w]=clone(c);partStates.clear();',"""work[w]=clone(c)
 if(b.hitFormat!==2&&work[w].partsByHit){
  // Expand the stored aggregate targets in older shared builds.
  for(const [key,sets] of Object.entries(work[w].partsByHit)){
   const tech=Number(key.split('_skill')[1])
   for(let n=0;n<2;n++){
    let hits=sets[n]
    if(w===3&&(tech===1||tech===5)){
     const sizes=tech===1?[12,4,11]:[12,4,4,4,11]
     sets[n]=sizes.flatMap((count,j)=>Array(count).fill(hits[j]??-1))
    }
    if(w===5&&tech===1)sets[n]=[hits[0],hits[0],...hits]
   }
   if(w===9&&key.endsWith('_phial0_0'))work[w].partsByHit[key+'_s'+ +(c.charged||0)]=sets
  }
 }
 partStates.clear();""")
 return s
