def audit(s,src):
 def sub(k,v):
  nonlocal s
  assert s.count(k)==1,(k,s.count(k))
  s=s.replace(k,v)
 sub('function calcStats(configInput=config)',(src/'set_effects.js').read_text().replace('SET_BOOK',(src/'sets.json').read_text().strip())+'\nfunction calcStats(configInput=config)')
 # A library search only needs the equipped skills and set counts. Share the
 # same aggregation with combat, without calculating paths or restoring a hunt.
 sub('function calcWithTriggers(config){','function gearSkills(config){')
 sub(' let gun=kit.prep(item(0))',' return {sk,fx:setFX.gather(config,sk)}}\nfunction calcWithTriggers(config,equippedSkills=gearSkills(config)){const {sk,fx}=equippedSkills;let gun=kit.prep(item(0))')
 sub('let baseAtk=ext.cat','let baseAtk=fx.atkMul*ext.cat')
 sub('let raw=scaledBase+ext.flat+(w===8&&config.axePower&&config.tech>=2?10:0)','let raw=scaledBase+ext.flat+fx.extraAttack+(w===8&&config.axePower&&[2,3].includes(config.tech)?10:0)')
 sub('let emul=[1,1,1.1,1.2][ev],eadd=([0,40,50,60][ev]+ele+be)/10',"""let emul=fx.elMul*[1,1,1.1,1.2][ev],eadd=([0,40,50,60][ev]+ele+be)/10+(gun[7]==='龙'?[0,8,12,18][fx.convert]:0)""")
 sub('let distribution=[[gun[6]+eye*.04','let distribution=[[fx.extraAffinity+gun[6]+eye*.04')
 sub('return {raw,el,gun,sk,weak','return {raw,el,gun,sk,fx,ev,burstEl:be/10,weak')
 sub(' let power=raw+4*m*agi,elem=',""" if(m&&stats.fx.charge){
  emul*=[1,1.2,1.3][stats.fx.charge]
  eadd+=2*stats.fx.charge
  if(gun[7]!=='无'&&!bullet)el=Math.min(Math.max(gun[8]*2.3,gun[8]+400)/10,gun[8]/10*(kit.sword()&&gun[10]==='强属性瓶'?1.45:1)*emul+eadd)
 }
 let power=raw+4*m*agi,elem=""")
 sub(' let all=phys+element+config.boost[11];return {h,a,f,phys,element,all,',""" const proc=extraProcs(path,m,power,emul,eadd,details),added=config.boost[11]+proc.amount
 let all=phys+element+added;return {h,a,f,phys,element,all,added,proc,elem,emul,eadd,""")
 sub("'<"+"/small><small>追加 '+config.boost[11]+","'</small><small>追加 '+fmt(c.added)+")
 sub('hitFormat:2,supplies:', 'hitFormat:2,dummyStar,dummyLow,supplies:')
 sub('shotRoutes.clear();supplies.load','shotRoutes.clear();dummyStar=idx(b.dummyStar,10)&&b.dummyStar?b.dummyStar:1;dummyLow=b.dummyLow===true;supplies.load')
 sub('shotRoutes.get(w)||[1,[[],[]]]','shotRoutes.get(w)||[training()?0:1,[[],[]]]')
 sub("if(i===0){if(w===13)config.bottle=0","if(i===0){delete config.edgeLimit;if(w===13)config.bottle=0")
 sub("config.art=a;if(i===13)config.bottle=0","config.art=a;delete config.edgeLimit;if(i===13)config.bottle=0")
 # A stats snapshot fixes skill levels. Reserve three keys per phase for
 # hard parts (Mind's Eye), ordinary weak points and wounded weak points.
 sub('const ck=m+bonus', '''const mind=w<11&&!effective?[0,.1,.15,.3][Math.min(3,stats.fx.other['心眼']||0)]:0
 const ck=m*3+(effective?(r[2]==='伤口'?2:1):0)''')
 sub('hitExpectation(stats,power,bonus+m*','hitExpectation(stats,power+mind*stats.scaledBase,bonus+m*')
 sub('27.5*kit.boost()','27.5*kit.boost()*(1+.1*Math.min(2,stats.fx.other["特殊射击强化"]||0))')
 sub("if(combo.seq){let saved=", "if(combo.seq&&n===1)return [same];if(combo.seq){let saved=")
 sub('function drawSequence(c){','''function drawSequence(c){
 if(c.lines.length===1){
  const x=c.lines[0]
  $('route').innerHTML='<h2>'+esc(combo.name)+'</h2><p>'+esc(x.r[1])+'　/　'+(x.special?'独立结算':'动作值 '+x.v+' · 属性补正 ×'+x.e)+'</p>'+singleResults(c)+'<p>物理 '+fmt(x.ph)+'　属性 '+fmt(x.et)+'　追加 '+fmt(c.added)+'</p>'
  return
 }''')
 sub("drawAnalysis();hpPanel.render();trainingUI()", "drawAnalysis();trainingUI()")
 sub('function update(){combo=', 'function update(){hpPanel.render();combo=')
 sub("let idx=skills.indexOf(k),n=current[k]||0,on=idx>=0", "let idx=skills.indexOf(k),n=current[k]||0,rec=setFX.book[k],on=setFX.has(k)||idx>=0")
 sub("if(stats.sk[i])current[s]=stats.sk[i]","if(stats.sk[i]&&!setFX.book[s])current[s]=stats.sk[i]")
 sub("+(n?'Lv.'+n:'')+'　'+(on?", "+(rec?(n?n+' 件 · '+(rec[1].filter(x=>x[0]<=n).at(-1)?.[1]||'未激活'):''):n?'Lv.'+n:'')+'　'+(on?")
 sub("sv.map((x,i)=>'<p>'+ (i+1)+'　'+esc(x||'—')+'</p>').join('')","(rec?rec[1].map(([need,title,description])=>'<p>'+need+' 件 · '+esc(title)+'　'+esc(description)+'</p>'):sv.map((x,i)=>'<p>'+ (i+1)+'　'+esc(x||'—')+'</p>')).join('')")
 sub("v&&(i<25||i===25&&w>=11)?", "v&&!setFX.book[skills[i]]&&(i<25||i===25&&w>=11||i===26)?")
 sub(" if(stats.opening)$('skills')",""" for(let [n,[id,levels]] of Object.entries(setFX.book)){
  const total=stats.fx.sources[id]?.length
  if(total)$('skills').insertAdjacentHTML('beforeend','<span class="chip">'+esc(n)+'<b>'+total+' 件 · '+(levels[stats.fx.level[id]-1]?.[1]||'未激活')+'</b></span>')
 }
 if(stats.opening)$('skills')""")
 sub("炽热化、属性变换等未计入。","灼热化和属性变换在技能页单独设置。")
 sub("属性变换、炽热化等额外效果未自动加入。","系列与组合技能按装备件数激活。灼热化按冷却就绪首轮或均匀命中估算，苍雷、属性变换的蓄积追击需指定。")
 sub("['伤害与","""['技能与追击','https://kuroyonhon.com/mhwilds/program/skill.php'],['套装数值','https://mhws-info.eggtargaryen.com/zh-hans/skill_details/'],['刃色补正','https://note.com/tarotaro0_game/n/n5e516653b972'],['伤害与""")
 sub("modal('数据依据与边界','<h2>","""modal('数据依据与边界','<p>本体 Ver.1.043.00.00　/　2026-12-24 对照。<a href="https://store.steampowered.com/news/app/2246340/view/668383840418398841" target="_blank" rel="noopener">版本公告 ↗</a>　<a href="https://kuroyonhon.com/mhwilds/memo/'+(w+3)+'.php" target="_blank" rel="noopener">'+types[w]+'动作与补正 ↗</a></p><h2>""")
 return s
