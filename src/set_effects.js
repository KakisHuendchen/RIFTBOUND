// IDs match the hunter skill catalogue. Counts come from the equipped pieces,
// never from adding up effect levels. A Gogma weapon has two independent slots.
const setFX=(()=>{
 const book=SET_BOOK
 const byId=Object.fromEntries(Object.entries(book).map(([n,[id]])=>[id,n]))
 const extra={60:'怨恨',28:'攻击守势',113:'因祸得福',191:'属性变换'}
 const applied=new Set([165,168,170,171,175,176,178,179,180,182,183,186,188,205,212,215,236,237,239])
 const related=new Set(['攻势','心眼','特殊射击强化','白炽奔流',...Object.values(extra)])
 const ids=new Map(Object.entries(book).map(([n,[id]])=>[n,id]))
 const known=pieces
 const setParts=Object.fromEntries(Object.entries(known).map(([k,v])=>[k,v.map(([n])=>ids.get(n)).filter(Boolean)]))
 const has=(name)=>applied.has(ids.get(name))||related.has(name)
 function gather(c,sk){
  const sources={},level={},other={}
  const add=(id,pos)=>{if(id)(sources[id]??=[]).push(pos)}
  for(let pos=0;pos<c.gear.length;pos++){
   if(!pos&&forge.current(c)){
    add(ids.get(forge.sets[c.art[4]-1]),0);add(ids.get(forge.groupsList[c.art[5]-1]),0)
   }else for(const id of setParts[c.gear[pos]]||[])add(id,pos)
  }
  for(const id of Object.keys(sources)){
   level[id]=book[byId[id]][1].filter(([need])=>sources[id].length>=need).length
  }
  for(const [idx,id] of [[14,212],[15,183],[22,205],[27,180]])sk[idx]=Math.min(id===205?3:4,sources[id]?.length||0)
  for(const k of c.gear.concat(c.gems.flat()))for(const [n,v] of known[k]||[])if(related.has(n))other[n]=(other[n]||0)+v
  const flags=c.fx||{},active=(id,limit=1)=>level[id]?Math.min(limit,flags[id]||0):0
  const lv=id=>Math.min(id===60?5:3,other[extra[id]]||0)
  const red=!!flags[60],vengeance=red?lv(60):0
  const omega=active(237,2),coal=flags[113]?lv(113):0,guard=flags[28]?lv(28):0,convert=flags[191]?sk[26]:0
  const chain=sk[19]&&c.burst!==0&&level[186]?[0,8,18][level[186]]:0
  const repeat=level[215]===2&&sk[7]&&c.boost[5]>0&&flags[215]
  const foray=flags[111]?Math.min(5,other['攻势']||0):0
  const extraAttack=[0,6,8,10,12,15][foray]+chain+vengeance*5+10*active(170)+10*active(171)+active(175)*(level[175]===2?25:10)+25*active(179)*(level[179]||0)+15*active(188)*(level[188]||0)+(omega===1?10*level[237]:0)
  const extraAffinity=[0,0,.05,.10,.15,.20][foray]+active(165)*.30+(omega===2?level[237]*.20:0)
  const atkMul=1.1**active(168,2)*(1+guard*.05)*(repeat?1+.05*c.boost[5]/100:1)
  const elMul=(1+.05*coal)*(red&&level[236]?([0,4,5].includes(w)?1.20:1.14):1)
  return {level,sources,other,flags,extraAttack,extraAffinity,atkMul,elMul,convert,chain,vengeance,red,white:!!other['白炽奔流'],charge:level[239]||0}
 }
 function set(id,v){
  const before=cur[mode].all
  config.fx={...config.fx,[id]:Number(v)}
  loadGear()
  const diff=(cur[mode].all-before)/(combo.sec||1)
  toast((byId[id]||extra[id]||'条件')+' · '+(combo.sec?'DPS ':'单轮 ')+(diff>=0?'+':'')+fmt(diff))
 }
 function valid(c){
  if(c.fx==null)return true
  return typeof c.fx==='object'&&!Array.isArray(c.fx)&&Object.entries(c.fx).every(([k,v])=>/^\d{1,3}$/.test(k)&&Number.isInteger(v)&&v>=0&&v<=([168,237,180].includes(+k)?2:1))
 }
 function controls(){
  const {sources,level:L,other,flags:f,chain,white}=stats.fx,sk=stats.sk
  const option=(id,label,a=['关闭','开启'],def=0)=>'<label class="fxChoice">'+label+'<select id="fx'+id+'" onchange="setFX.set('+id+',this.value)">'+opt(a.map((x,i)=>[i,x]),f[id]??def)+'</select></label>'
  const notes={
   165:'滑行后会心 +30%',168:'每次力尽攻击 ×1.10',170:'激励生效时攻击 +10',171:'异常状态中攻击 +10',
   175:'角力或抵消成功 · 攻击 +'+(L[175]===2?25:10),176:'力量解放持续 '+latentSeconds()+' 秒，不增加技能等级。',
   178:stats.fx.vengeance?'按命中肉质计算，冷却约 2 秒':'需装备怨恨并开启红血',
   179:'解除束缚或角力后攻击 +'+25*L[179],180:'灼热化 · 33% 触发，冷却约 2 秒'+(white?'，与白炽奔流合并':''),
   182:'战嚎增益作用于周围队友，未给自己加攻',
   183:'克服会心 +15%'+(L[183]===2?' · 感染攻击 +10，克服后共 +15':'')+' · 见下方黑蚀开关',
   186:'连击发动时 +'+[0,8,18][L[186]]+' 攻击 · 当前 +'+chain,188:'食用烤肉后攻击 +'+15*L[188],
   205:'未消耗时基础攻击 ×1.05，消耗后解除',212:'苍雷会心 +15% · 持续 '+(L[212]===2?30:20)+' 秒，见下方开关',
   215:'巧击延长 15 秒'+(L[215]===2?' · 再次触发攻击 ×1.05，按巧击覆盖率':''),
   236:'红血属性 ×'+([0,4,5].includes(w)?'1.20':'1.14')+' · 不模拟特殊动作',
   237:'远和近互斥，仅计猎人自身共鸣增益',
   239:(mode?'怒后生效':'当前未生效')+' · 属性 ×'+(L[239]===2?'1.30 +40':'1.20 +20')
  }
  const proc=(id,label)=>option(id,label,['不计追击','冷却就绪 · 首轮','持续输出估算'],2)+(combo.sec?'':'<small>未填写用时，暂按冷却就绪的一轮估算。</small>')
  const change=id=>{
   if([170,171,175,179,188,165].includes(id))return option(id,'触发状态')
   if(id===168)return option(id,'力尽次数',['0 次','1 次','2 次'])
   if(id===215&&L[id]===2&&sk[7])return option(id,'再次触发')
   if(id===237)return option(id,'共鸣状态',['未满足','远 · 攻击 +'+10*L[id],'近 · 会心 +'+20*L[id]+'%'])
   if(id===180)return proc(id,'火焰追击')
   if(id===212)return option(211,'本轮雷追击',['未蓄满','触发 1 次'])
   if(id===178&&other['怨恨'])return option(178,'本轮恨击',['未就绪','触发 1 次'],1)
   if(id===205)return '<button class="flat" onclick="toggleTrigger(22,'+(triggerConfig(config).guts===false)+')">毅力 · '+(triggerConfig(config).guts===false?'已消耗':'未消耗')+'　切换 ›</button>'
   return ''
  }
  const slot=['机械武器','头','胸','手','腰','腿','护石']
  const list=Object.keys(sources).map(Number).sort((a,b)=>Number(!L[a])-Number(!L[b])||b-a)
  let html='<div class="row"><h2>套装技能</h2><small>'+list.filter(id=>L[id]).length+' 已激活</small></div>'
  for(const id of list){
   const n=byId[id],rows=book[n][1],rank=L[id],num=sources[id].length
   const next=rows[rank]?.[0],entry=rows[rank?rank-1:0]
   const names=sources[id].map(i=>i?slot[i]+' · '+catalog[config.gear[i]][0]:'机械武器 · '+(rows.length===1?'组合':'系列')+'词条')
   html+='<div class="setCard '+(rank?'litSet':'')+'"><div class="row"><b>'+esc(n)+'</b><small>'+num+' 件'+(next?' · 差 '+(next-num)+' 件':' · 最高档')+'</small></div><div class="setSteps">'+rows.map(([need,title],i)=>'<span class="'+(i===rank-1?'earned':'')+'">'+need+' 件　'+esc(title)+'</span>').join('')+'</div><small>'+sources[id].map(i=>slot[i]).join(' ＋ ')+'</small>'
   if(rank)html+='<p>'+(notes[id]||([207,221,223,225].includes(id)?'活动效果未折算为伤害':id===209?'专属动作未模拟':'无直接伤害加成'))+'</p>'+change(id)
   html+='<details><summary>装备与效果</summary><small>'+names.map(esc).join('<br>')+'</small>'+rows.map(([need,title,desc])=>'<p>'+need+' 件 · '+esc(title)+'　'+esc(desc)+'</p>').join('')+'</details></div>'
  }
  if(!list.length)html+='<small>未装备系列或组合技能</small>'
  let h=''
  if(other['怨恨']||L[236])h+=option(60,'红血'+(other['怨恨']?' · 怨恨 +'+5*Math.min(5,other['怨恨']):''))
  if(other['攻势'])h+=option(111,'攻势 · 毒或麻痹')
  if(other['心眼']&&w<11)h+='<p>心眼 · 原物理肉质低于 45 时自动生效</p>'
  if(other['特殊射击强化']&&w===13)h+='<p>特殊射击强化 · 仅计龙之箭的物理加成</p>'
  if(other['攻击守势'])h+=option(28,'攻击守势 ×'+(1+.05*Math.min(3,other['攻击守势'])).toFixed(2))
  if(other['因祸得福'])h+=option(113,'因祸得福 · 属性 ×'+(1+.05*Math.min(3,other['因祸得福'])).toFixed(2))
  if(sk[26])h+=option(191,'属性变换 · 龙 +'+[0,80,120,180][sk[26]])+(f[191]?option(192,'本轮龙追击',['未蓄满','触发 1 次']):'')
  if(white&&!L[180])h+=proc(180,'白炽奔流')
  $('trialBtn').textContent=trialState.has(config)?'结束试刀 · 恢复之前的条件':'试刀 · 关闭条件增益和套装追击'
  $('setPanel').innerHTML=html+(h?'<div class="setAux">'+h+'</div>':'')
 }
 return {gather,controls,set,valid,book,has}
})()

function extraProcs(path,m,power,emul,eadd,details){
 const {flags,level,white,vengeance,convert}=stats.fx
 const fire=level[180]||0,procMode=flags[180]??2,thunder=level[212]
 let amount=0,notes=[]
 if(!((fire||white)&&procMode||thunder&&flags[211]||convert&&flags[192]||vengeance&&level[178]&&(flags[178]??1)))return {amount,notes}
 const star=hpPanel.save()[0],low=training()?dummyLow:star>0&&star<4
 const o=6+8*m,events=[]
 for(let i=0;i<combo.hits.length;i++){
  const [v,,n,tag]=combo.hits[i]
  if(v>0&&!['炮击','音波','追击','瓶爆','锯击'].includes(tag))events.push([path[i],n])
 }
 if(!events.length)return {amount,notes}
 const first=events[0][0],sec=combo.sec||0
 function add(label,n,value){
  amount+=n*value
  if(details)notes.push([label,n,value])
 }
 function procElement(x,k,h){
  if(!x)return 0
  const lv=stats.sk[k+8],mul=emul/[1,1,1.1,1.2][stats.ev]
  const v=x/10*mul*[1,1,1.1,1.2][lv]+[0,4,5,6][lv]+stats.burstEl
  return h?v*h/100:1
 }
 if(procMode&&(fire||white)){
  const [base,element]=(white?(low?[[30,0],[40,400],[60,750]]:[[50,0],[60,700],[80,1400]]):(low?[null,[20,240],[30,600]]:[null,[20,600],[40,1200]]))[fire]
  const count=events.reduce((s,[r,n])=>s+n,0),sustain=procMode===2&&sec>0
  // Equal spacing for continuous fire. For a ready cooldown, stop at the
  // first success and weight its body part by the probability of reaching it.
  const n=sustain?count/(Math.max(1,Math.ceil(2*count/sec-1e-10))+1/.33-1):1-.67**count
  let miss=1,value=0
  for(const [r,k] of events){
   const probability=sustain?k/count:miss*(1-.67**k)/n
   value+=probability*(base+procElement(element,1,r[o+3]))
   miss*=.67**k
  }
  add((white?'白炽奔流':'')+(fire?(white?'＋':'')+'灼热化':'')+(sustain?' · 均匀命中':' · 冷却就绪，最多一次'),n,value)
 }
 if(thunder&&flags[211]){
  const [v,e]=(low?[[20,500],[40,700]]:[[30,700],[60,2000]])[thunder-1]
  add('苍雷一闪 · 本轮触发',1,v+procElement(e,3,first[o+5]))
 }
 if(convert&&flags[192]&&stats.gun[7]!=='无')add('属性变换 · 本轮触发',1,[0,150,200,280][convert]+[0,60,80,100][convert]*first[o+7]/100)
 if(vengeance&&level[178]&&(flags[178]??1)){
  const v=(low?[23,50]:[45,85])[level[178]-1]
  add('恨击 · 本轮触发',1,v*first[o+combo.dtype]/100)
 }
 return {amount,notes}
}
const trialState=new WeakMap()
function cleanTrial(){
 // Preserve all existing sliders. Only clear conditional bonuses on this build.
 if(trialState.has(config)){
  const x=trialState.get(config)
  config.triggers=x.triggers;config.fx=x.fx
  trialState.delete(config);loadGear();return
 }
 trialState.set(config,{triggers:config.triggers,fx:config.fx})
 config.triggers={...config.triggers}
 for(const k of [5,6,7,8,14,15,19,23])config.triggers[k]=false
 config.fx={180:0,178:0}
 loadGear()
}
function singleResults(c){
 const x=c.lines[0]
 if(c.lines.length!==1||x.special||x.count!==1||stats.bullet)return ''
 const phys=x.ph/x.pm,el=x.et/x.emulCrit
 const plain=phys+el,crit=phys*critDamage(stats.crit)+el*elementCrit(stats.sk[24])
 return '<div class="soloCompare"><div>普通命中<b>'+fmt(plain)+'</b></div><div>正会心<b>'+fmt(crit)+'</b></div>'+(x.neg?'<div>负会心<b>'+fmt(phys*.75+el)+'</b></div>':'')+'<div>直击期望<b>'+fmt(x.ph+x.et)+'</b></div></div><small>同一增益面板下的单击对照，不含额外追击。覆盖率在中间值时为平均面板。</small>'
}
