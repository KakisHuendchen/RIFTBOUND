// Shared by the visible numbers, every path candidate and the equipment search.
const supplies=(()=>{
 const defaults={charm:0,drug:0,seed:0,pill:0,powder:0,bullet:0,seconds:0,meal:0,mood:0,wet:0,rest:0,mantle:0,uptime:100,cat:0,horn:0}
 const limit={drug:2,seconds:3600,meal:3,mood:2,mantle:3,horn:3,uptime:100}
 let selected={...defaults},tab=0
 function read(x){
  let out={...defaults}
  for(const k of Object.keys(out)){
   const n=x?.[k]
   if(Number.isInteger(n)&&n>=0&&n<=(limit[k]??1))out[k]=n
  }
  return out
 }
 function effects(b=selected){
  const t=b.seconds,drug=t<1800?[0,5,7][b.drug]:0,powder=t<180?10*b.powder:0,
   seed=t<180?10*b.seed:0,pill=t<20?25*b.pill:0,bullet=t<180?10*b.bullet:0,
   meal=[0,2,5,0][b.meal],rest=b.meal?15*b.rest:0,mood=b.meal?[0,7,15][b.mood]:0,wet=b.meal?3*b.wet:0,
   strongest=Math.max(seed,pill,rest,bullet),charm=b.charm*6,
   flat=drug+powder+strongest+meal+mood+wet+charm,
   factor=b.mantle?[1,1.2,1,1.05][b.mantle]:1,aff=[0,0,.05,.10][b.mantle],
   duty=b.mantle?b.uptime/100:0,cat=b.cat?1.15:1,horn=[1,1.03,1.05,1.10][b.horn]
  return {drug,powder,seed,pill,bullet,meal,rest,mood,wet,strongest,charm,flat,factor,aff,duty,cat,horn}
 }
 function change(k,v){
  const previous=cur[mode].all/(combo.sec||1)
  if(k==='reset'){selected={...defaults};if(fireMode===1)fireMode=0}
  else if(k==='trio')Object.assign(selected,{drug:2,seed:1,pill:0,powder:1,seconds:0})
  else if(k==='catFire')fireMode=fireMode===1?0:1
  else selected=read({...selected,[k]:v})
  loadGear()
  let delta=cur[mode].all/(combo.sec||1)-previous
  toast((training()?(mode?'木桩模拟怒后':'木桩怒前'):mode?'怒后':'怒前')+' '+(combo.sec?'DPS ':'单轮 ')+(delta>0?'+':'')+fmt(delta))
 }
 function draw(){
  const b=selected,a=effects(),ex=$('supplies')
  function sw(k,label,tip,on=!!b[k],disabled=false){
   return '<div class="supplyLine"><div><b>'+label+'</b><small>'+tip+'</small></div><button type="button" class="switch" id="ext_'+k+'" role="switch" aria-label="'+label+'" aria-checked="'+on+'" '+(disabled?'disabled':'')+' onclick="supplies.change(\''+k+'\','+(on?0:1)+')"></button></div>'
  }
  function choose(k,title,values){
   return '<label class="supplyChoice"><span>'+title+'</span><select id="ext_'+k+'" onchange="supplies.change(\''+k+'\',+this.value)">'+list(values,b[k])+'</select></label>'
  }
  function slot(k,amt,time){
   return '+'+amt+' · '+time+(b[k]?a[k]===0?(k==='rest'?' · 需用餐':' · 已结束'):a[k]<a.strongest?' · 被覆盖':a[k]===a.strongest?' · 同组取高':'':'')
  }
  let n=b.drug?1:0,icons=[]
  if(a.flat)icons.push('+'+a.flat+' 攻')
  if(a.cat!==1)icons.push('随从 ×1.15')
  if(a.horn!==1)icons.push('旋律 ×'+a.horn)
  if(a.duty&&a.factor!==1)icons.push('衣装 ×'+a.factor)
  if(a.aff&&a.duty)icons.push('会心 +'+pct(a.aff))
  if(a.duty&&a.duty<1)icons.push('衣装覆盖 '+pct(a.duty))
  if(fireMode===1)icons.push('猫火 ×1.35')
  let slotText=[n+b.seed+b.pill+b.powder+b.charm+b.bullet,+(!!b.meal)+(b.meal?Number(!!b.mood)+b.wet+b.rest:0)+(fireMode===1?1:0),+(!!b.mantle)+b.cat+Number(!!b.horn)]
  let h='<div class="row"><h2>外部增益</h2><button id="ext_reset" class="flat" onclick="supplies.change(\'reset\',0)">清空</button></div>'
  h+='<div class="supplyTotal"><b>'+(icons.join('　')||'未启用外部增益')+'</b><small>有效攻击 '+fmt(stats.raw+4*mode*stats.agi)+' · '+(combo.sec?'当前 DPS ':'单轮 ')+fmt(cur[mode].all/(combo.sec||1))+'</small></div>'
  h+='<div class="supplyTabs">'+['道具','猫饭','衣装与支援'].map((label,i)=>'<button type="button" id="ext_tab'+i+'" class="'+(i===tab?'on':'')+'" aria-pressed="'+(i===tab)+'" onclick="supplies.tab('+i+')">'+label+(slotText[i]?' · '+slotText[i]:'')+'</button>').join('')+'</div>'
  if(tab===0){
   h+='<button type="button" id="trio" onclick="supplies.change(\'trio\',1)">鬼人三件套 <span>大药＋种子＋粉尘</span></button>'
   h+=choose('drug','鬼人药',['关闭','鬼人药 +5','鬼人药大 +7'])
   if(b.drug)h+='<small>持续 30 分钟'+(a.drug?'':' · 已结束')+'</small>'
   h+=sw('seed','怪力种子',slot('seed',10,'180 秒'))+sw('powder','鬼人粉尘','+10 · 180 秒'+(b.powder&&!a.powder?' · 已结束':''))+sw('pill','怪力药丸',slot('pill',25,'20 秒'))+sw('charm','力量之护符','+6 · 放入道具袋')+sw('bullet','鬼人弹支援',slot('bullet',10,'180 秒'))
   h+='<label class="supplyChoice"><span>用药后秒数</span><input id="ext_seconds" type="number" min="0" max="3600" step="1" value="'+b.seconds+'" onchange="supplies.change(\'seconds\',Math.max(0,Math.min(3600,Math.floor(+this.value))))"></label><small>道具按同时使用估算。种子、药丸、鬼人弹和休息术只取最高值，当前 +'+a.strongest+'。三件套会重置秒数并关闭药丸。</small>'
  }else if(tab===1){
   h+=choose('meal','餐点',['未用餐','烤肉 +2','聚落 / 集会所 +5','鱼 / 菜 +0'])
   if(b.meal){
    h+=choose('mood','无常术',['未触发','小 +7 · 10 秒','大 +15 · 10 秒'])
    h+=sw('wet','水心术','淋湿时 +3')+sw('rest','休息术',slot('rest',15,'起身后 30 秒'))
   }
   h+=sw('catFire','餐点火场怪力','低血量 ×1.35 · 与装备开火互斥',fireMode===1)
   h+='<small>按实际抽到并触发的效果选择，未校验菜谱。猫火与左侧开火条件联动，单独模拟时不自动添加餐点攻击。</small>'
  }else{
   h+=choose('mantle','衣装状态',['无攻击增益','回避成功 ×1.20','蚀攻 · 克服前','蚀攻 · 克服后'])
   if(b.mantle){
    h+='<small>'+['','精准回避成功后约 10 秒，穿上未触发请选无增益。','会心 +5 个百分点。','基础攻击 ×1.05，会心合计 +10 个百分点。'][b.mantle]+'</small>'
    h+='<label class="supplyChoice"><span>生效覆盖 %</span><input id="ext_uptime" type="number" min="0" max="100" value="'+b.uptime+'" onchange="supplies.change(\'uptime\',Math.min(100,Math.max(0,Math.round(+this.value))))"></label>'
    h+='<small>按生效与未生效分开算，再按覆盖率加权。'+(b.mantle===1?'巧击请按回避情况另设。':'未计衣装专有追击、掉血和回槽速度，满血技能请按实际设置。')+'</small>'
   }
   h+=sw('cat','随从力量音色','生效期间基础攻击 ×1.15')
   h+=choose('horn','笛子攻击旋律',['未生效','小 ×1.03','小重奏 / 大 ×1.05','大重奏 ×1.10'])
  }
  if(config.boost.slice(0,3).some(Boolean))h+='<small class="manualWarning">额外手填的攻击、属性或会心仍会叠加，请避免重复。</small>'
  h+='<small class="persistNote">全武器共用 · 按选定时点估算</small>'
  webActions.redraw(ex,h)
 }
 return {draw,change,effects,tab:i=>{tab=i;draw()},save:()=>({...selected}),load:b=>{selected=read(b)}}
})()

function critDamage(level){return [1.25,1.28,1.31,1.34,1.37,1.40][level]}
function elementCrit(level,weapon=w){return 1+level*([0,4,5,12].includes(weapon)?.07:.05)}
function shotCapacity(){
 if(w<11||config.move===2)return 0
 if(w===13)return kit.coat()==='无'||kind()==='dragonShot'?0:10
 return allAmmo()[kind()||'normal']?.[1]||0
}
function shotWeights(cap,opening=0,tetrad=true){
 if(!cap)return [[0,1]]
 const eligible=tetrad?Number(cap>=4)+Number(cap>=6):0,first=Number(!!opening),late=tetrad?Math.max(0,cap-3-eligible):0
 return [[0,(cap-late-eligible-first)/cap],[1,late/cap],[2,eligible/cap],[3,first/cap]].filter(x=>x[1]>0)
}
// Beyond the affinity cap, surplus is wasted. Average AFTER capping each state.
// affinity, probability, attack offset from the expected panel, attack bonus for the shot.
function hitExpectation(stats,power,bonus){
 const {crit,sk,distribution}=stats
 const physCrit=critDamage(crit),elCrit=elementCrit(sk[24])
 let elementShot=0,pos=0,neg=0,physical=0,physicalBase=0,elementMul=0,elementPower=0,overflow=0
 for(const [af,p,offset,shot,shotMul=1] of distribution){
  let v=af+bonus,a=Math.max(-1,Math.min(1,v)),positive=Math.max(0,a),negative=Math.max(0,-a)
  pos+=p*positive;neg+=p*negative;overflow+=p*Math.max(0,v-1)
  const damageBase=power+offset+shot
  physicalBase+=p*damageBase
  physical+=p*damageBase*(1+positive*(physCrit-1)-negative*.25)
  const mul=p*(1+positive*(elCrit-1))
  elementMul+=mul
  elementPower+=mul*(power+offset)*shotMul
  elementShot+=mul*shotMul
 }
 return {pos,neg,overflow,physical,pm:physicalBase?physical/physicalBase:1,elementMul,elementPower,elementShot}
}

function drawAudit(){
 const hits=cur[mode].lines.filter(x=>!x.special)
 const range=key=>{
  const a=hits.map(x=>x[key]),lo=Math.min(...a).toFixed(3),hi=Math.max(...a).toFixed(3)
  return lo===hi?'×'+lo:'×'+lo+' – '+hi
 }
 $('result').insertAdjacentHTML('beforeend',singleResults(cur[mode])+'<div class="auditBar"><div>'+(hits.length?'<small>物理会心期望 <b>'+range('pm')+'</b></small>'+(hits.some(x=>x.et)?'<small>属性会心期望 <b>'+range('emulCrit')+'</b></small>':''):'<small>本次攻击不触发会心</small>')+'</div><button type="button" class="flat" id="auditBtn" onclick="showAudit()">逐段核算 ›</button></div>')
}
function showAudit(){
 const c=cur[mode],a=stats.ext,m=training()?(mode?'木桩模拟怒后':'木桩怒前'):mode?'怒后':'怒前'
 const raw=stats.raw+4*mode*stats.agi,other=stats.raw-a.flat-stats.scaledBase
 const pct1=x=>fmt(x*100)+'%'
 const item=(k,v)=>'<div><small>'+k+'</small><b>'+v+'</b></div>'
 let h='<div class="auditGrid">'+item('武器基础攻击',stats.gun[5])+item('倍率后基础攻击',fmt(stats.scaledBase))+item('道具与餐点','+'+a.flat)+item('技能与手填加算',fmt(other))+item('挑战者攻击','+'+4*mode*stats.agi)+item('有效攻击',fmt(raw))+'</div>'
 h+='<p>基础攻击先乘武器、技能、开火、随从、旋律和衣装倍率，再加固定攻击。衣装按覆盖率折算。强四射击等逐发加成另计。</p>'
 const z=sharp.indexOf(stats.gun[9]),fx=stats.fx
 h+=singleResults(c)
 h+='<p>'+esc(combo.name)+' · '+['斩击','打击','射击'][combo.dtype]+'肉质。'+(w<11?sharp[z]+'斩物理 ×'+[1,.5,.75,1,1.05,1.2,1.32,1.39][z]+'，属性 ×'+[1,.25,.5,.75,1,1.0625,1.15,1.25][z]+'。':'远程不计斩味。')+'当前怪物倍率 ×'+(mode?groups[target][3]:1)+'，手填物理 ×'+config.boost[9]/100+'，属性 ×'+config.boost[10]/100+'。</p>'
 h+='<p>'+['精神抖擞','逆袭','巧击','无伤','苍雷','黑蚀克服'].flatMap((n,i)=>stats.sk[[5,6,7,8,14,15][i]]>=(i>=4?2:1)?[n+' '+triggerConfig(config).boost[3+i]+'%']:[]).join(' · ')+'</p>'
 for(const [n,[id,ranks]] of Object.entries(setFX.book)){
  if(fx.level[id])h+='<small>'+esc(n)+' · '+fx.sources[id].length+' 件　'+esc(ranks[fx.level[id]-1][1])+'</small><br>'
 }
 if(w<11&&c.lines.length===1&&!c.lines[0].special){
  const x=c.lines[0]
  h+='<p>真攻击 '+fmt(raw)+'　×　动作值 '+fmt(x.v)+'%　×　肉质 '+x.meat+'%　×　物理斩味 '+[1,.5,.75,1,1.05,1.2,1.32,1.39][z]+'　×　会心期望 '+x.pm.toFixed(3)+'，另乘部位、怒态和技能修正。</p>'
  if(stats.gun[7]!=='无')h+='<p>'+stats.gun[7]+'属性 '+fmt(c.elem*10)+' ÷ 10　×　属性补正 '+x.e+'　×　吸收 '+x.abs+'%　×　属性斩味 '+[1,.25,.5,.75,1,1.0625,1.15,1.25][z]+'，另乘属性会心和状态修正。</p>'
 }
 if(w===8&&[2,3].includes(config.tech))h+='<p>斧模式 · 不套用剑瓶或高出力追击，斧强化 '+(config.axePower?'+10 攻击':'关闭')+'。</p>'
 if(w===1&&config.tech===2)h+='<p>红刃起跳，兜割下落按黄刃 ×1.075。</p>'
 if(c.proc.notes.length)h+='<p>'+c.proc.notes.map(([n,q,v])=>esc(n)+'　'+fmt(v)+' × '+Number(q.toFixed(4))+' ＝ '+fmt(v*q)).join('<br>')+'</p><small>蓄积追击和恨击按首个可用直击部位估计。灼热化按命中次数估计，非逐帧判定。手填追加另计 '+fmt(config.boost[11])+'。</small>'
 if(w===8&&config.move!==2&&kit.sword())h+='<p>剑模式 · '+esc(stats.gun[10])+'。'+(stats.gun[10]==='强属性瓶'?'基础属性 ×1.45，全解放追击另按 ×0.8，普通剑击追击 ×1。':(stats.gun[10]==='强击瓶'?'基础攻击 ×1.17。':'')+'追击基础属性 ×0.35。')+'追击计斩味和会心。</p>'
 if(w===9&&config.move!==2)h+='<p>榴弹瓶按攻击计算，强属性瓶按属性及对应部位吸收计算。瓶爆不计斩味与会心。红盾时斧击 ×1.1、榴弹瓶 ×1.2、强属性瓶 ×1.3。</p>'
 if(w===0&&combo.hits.at(-1)?.[3]==='真蓄判定')h+='<p>真蓄首击斩肉质 '+c.lines.at(-2).meat+'，'+(c.lines.at(-1).v===267?'触发强击，末击动作值 267。':'未触发强击，末击动作值 209。')+'</p>'
 if(stats.opening&&stats.magazine)h+='<p>首发迅击按满装 '+stats.magazine+' 发计算，首发物理攻击 +'+5*stats.opening+'，基础属性 ×1.10。未自动缩短装填耗时。</p>'
 if(stats.sk[25]&&stats.magazine>=4)h+='<p>强四射击按 '+stats.magazine+' 发平均。第 4 发起加会心，第 4、6 发物理攻击 +'+[0,3,6,10][stats.sk[25]]+'，基础属性按 ×1.05 估算。提前换弹或补瓶时会有偏差。</p>'
 h+='<div class="auditGrid">'+item('正会心 · 超会心 Lv.'+stats.crit,'×'+critDamage(stats.crit).toFixed(2))+item('负会心','×0.75')+item('会心击【属性】','×'+elementCrit(stats.sk[24]).toFixed(2))+'</div>'
 h+='<p>每段按对应肉质和弱特判定。每种触发组合把会心限制在 −100% 至 100%，再算加权伤害。物理期望倍率为 1 ＋ 正会心概率 × 正会心增幅 − 负会心概率 × 0.25。属性只有正会心且装备会心击【属性】时才加成。</p>'
 h+=c.lines.map((x,i)=>'<div class="auditHit"><div class="row"><b>'+(i+1)+'　'+esc(x.r[1])+'</b><small>'+esc(x.tag||'')+' '+x.count+' 击</small></div>'+
  (w<11&&!x.special?'<small>动作值 '+Number(x.v.toFixed(2))+'　属性补正 ×'+x.e+(w===3&&config.demon&&config.move!==2?'　鬼人闪避属性 ×1.30':'')+'</small>':'')+
  (x.tag==='瓶爆'?'<small>'+ (stats.gun[10]==='榴弹瓶'?'攻击 ×'+phialRates().imp:'属性 ×'+phialRates().ele)+(phialRates().red?'　红盾 ×'+(stats.gun[10]==='榴弹瓶'?1.2:1.3):'')+'</small>':'')+
  (x.special?'<small>独立结算，不触发会心</small>':'<small>肉质 '+x.meat+' · '+stats.gun[7]+'吸收 '+x.abs+' · 弱特 +'+pct1(x.bonus)+' · 正会心 '+pct1(x.pos)+' · 负会心 '+pct1(x.neg)+(x.over>.00001?' · 平均溢出 '+pct1(x.over):'')+'</small>')+
  '<div class="row"><span>物理 '+fmt(x.ph)+(x.special?'':' <small>会心 ×'+x.pm.toFixed(3)+'</small>')+'</span><span>属性 '+fmt(x.et)+(x.special||!x.et?'':' <small>会心 ×'+x.emulCrit.toFixed(3)+'</small>')+'</span></div></div>').join('')
 h+='<p>'+m+'单轮约 '+fmt(c.phys)+' 物理 ＋ '+fmt(c.element)+' 属性 ＋ '+fmt(c.added)+' 追加 ＝ '+fmt(c.all)+(combo.sec?'。除以 '+combo.sec+' 秒，得到 '+fmt(c.dps)+' DPS。':'。请填写循环耗时后计算 DPS。')+'</p>'
 if(combo.sec)h+='<p>综合 DPS ＝ 怒前 '+fmt(cur[0].dps)+' × '+(100-rate)+'% ＋ 怒后 '+fmt(cur[1].dps)+' × '+rate+'% ≈ '+fmt(cur[0].dps*(1-rate/100)+cur[1].dps*rate/100)+'</p>'
 h+='<small>物理按攻击、动作值、物理肉质、斩味、会心及各项修正计算。属性按属性值、招式属性补正、属性吸收和相应倍率单独计算。部分招式合并多击。保留小数后求期望，未复现游戏逐击舍入。未计走位、补给和装填用时，实战可手填总耗时。</small>'
 modal('伤害核算 · '+m,h)
}
