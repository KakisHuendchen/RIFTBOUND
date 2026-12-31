const kit=(()=>{
 const info=DETAILS_DATA
 const extra=[
  [['真蓄力斩Ⅲ · 自动判定',283,3.5,2],['真蓄力斩Ⅲ · 通常',225,3.5,2],['真蓄力斩Ⅲ · 仅末击',209,2.5,1]],
  [['红刃Ⅰ～Ⅲ接旋转斩',245,7.4,8],['红刃兜割 · 仅下落',161,2.2,7]],
  [['强化蓄力斩落',158,7.2,6],['突进斩',28,1,1]],
  [['乱舞Ⅰ～Ⅲ',393,20,27],['乱舞Ⅰ',138,9.2,12],['乱舞Ⅱ',63,2.8,4],['乱舞Ⅲ',192,8,11],['乱舞穿插鬼人连斩',503,27.2,35]],
  [['全力蓄力敲打',240,3.5,3],['全力蓄力上捞',130,1,1]],
  [['响鸣之调 · 笛击与音波',62,3,3],['后方攻击',46,1,1]],
  [['蓄力反击二连刺Ⅲ',141.1,2,2],['横扫',80,1.4,1]],
  [['下砸接全弹发射',57,2,1],['单发炮击',0,0,0],['蓄力炮击 · 单发',0,0,0]],
  [['全解放斩',367,10,10],['斧模式 · 螺旋充填',89,2,2],['斧模式 · 纵斩',45,1,1],['剑模式 · 纵斩',40,1,1]],
  [['超高出力属性解放斩',139,3,3],['高出力派生超解 · 仅超解',139,3,3]],
  [['飞天螺旋斩 · 蓄力Ⅱ',384,4.8,6],['急袭斩 · 蓄力Ⅱ',80,4,4]],
  [],[],[]
 ]
 const note=['真蓄首击命中斩肉质 ≥45 时末击 267，否则 209。可分别指定落点。','红刃动作固定红刃，气刃连段可换刃色。','蓄力斩落按剑刃命中，未计盾击。','完整乱舞共 27 击。鬼人闪避强化可选，未扣积攒槽的时间。','按打击肉质，不折算眩晕收益。','响鸣音波按命中次数衰减，不计响玉和其他旋律伤害。','按反击蓄力阶段计，不自动触发防御增益。','按炮型和等级计算固定部分与火伤，不计炮术、装填扩充。','瓶随武器固定。剑击可触发瓶效果，斧击不套用。','红盾与瓶爆分开计算，瓶爆不会心，未计炮术。','飞天螺旋斩按消耗三灯后六次棍击，未计猎虫追加。','按枪型列出直伤弹，异常与辅助弹不折算伤害。','按枪型列出直伤弹，未计特殊机关和辅助弹。','瓶种随武器变化，未折算异常触发次数。']
 const ammoNames={normal:'通常弹',spread:'散弹',pierce:'贯穿弹',fire:'火炎弹',water:'水冷弹',thunder:'电击弹',ice:'冰结弹',dragon:'灭龙弹'}
 const meta=(id=config.gear[0])=>info[id]
 const t=()=>config.tech||0
 const red=()=>w===1&&(t()>0||config.move===1)
 const sword=()=>w===8&&(t()<2||t()===4)&&config.move!==2
 const defaultMove=(c,i)=>{
  c.tech=extra[i].length&&i!==1?1:0;c.move=i===1?1:0
  if(i===11||i===12)c.ammo='pierce'
  return c
 }
 function normalize(a){
  let o={...a}
  if(a.flaming)o.fire=a.flaming
  if(a.freeze)o.ice=a.freeze
  delete o.flaming;delete o.freeze
  return o
 }
 function coatings(c=config){
  if(forge.current(c))return [forge.statsFor(13,c.art).v[10]]
  return info[c.gear[0]]||['贯通','强击','接击']
 }
 function coat(){return config.bottle===-1?'无':coatings()[config.bottle||0]||coatings()[0]||'无'}
 function boost(){return coat()==='接击'?1.4:coat()==='强击'?1.35:1}
 function prep(v){
  if(w===8||w===9){
   if(w===8&&meta()&&!forge.current(config)){
    v[10]=meta()[0]
    if(v[10]==='灭龙瓶'&&sword()){v[7]='龙';v[8]=meta()[1]}
   }
   if(!v[10]||v[0].startsWith("自定"))v[10]=w===8?['强击瓶','强属性瓶','灭龙瓶','毒瓶','麻痹瓶','减气瓶'][config.phial||0]:['榴弹瓶','强属性瓶'][config.phial||0]
  }
  if(w===13){
   v[10]=coat()+'瓶'
   if(!['贯通','接击','强击','无'].includes(coat())){v[7]='无';v[8]=0}
  }
  if(w<11&&config.edgeLimit)v[9]=sharp[Math.min(sharp.indexOf(v[9]),config.edgeLimit)]
  return v
 }
 function factor(){
  if(config.move===2)return 1
  if(w===1&&t()===2)return 1.075
  if(w===1)return [1,1.05,1.075,1.1][red()?3:config.gauge||0]
  if(w===3&&config.demon&&config.move!==2)return 1.15
  if(w===5&&config.song&&config.move!==2)return 1.2
  if(w===10)return t()===1?1:[1,1.1,1.15][!t()&&!config.move?2:config.extract||0]
  return 1
 }
 function rapid(k){return w===11&&!!config.rapid&&!!allAmmo()[k||'normal']?.[2]}
 function timeKey(k){
  if(w===8&&t()===4)return 'skill4_'+ +(config.amped||0)
  if(w===10&&!t()&&config.move===1&&config.extract===2)return 'tripleSweep'
  if(t())return 'skill'+t()
  if((w===8||w===9)&&config.move!==2)return 'phial'+config.move+'_'+ +(config.amped||0)
  if((w===11||w===12)&&config.move!==2)return (k||'normal')+(rapid(k)?'_rapid':'')+'_'+config.move
  if(w===13&&k==='dragonShot')return 'dragonShot'
  return ''
 }
 function move(){
  let j=config.move,k=kind(),{sk,gun}=stats,x=extra[w][t()-1]
  if(j===2)return null
  let [name,sec]=actions[w][j],num=1,max=1,hits=[],dtype=w>=11?2:[4,5].includes(w)?1:0,seq=false
  if(x){name=x[0];sec=0}
  if(w===5&&t()===1){
   seq=true;for(let n of [20,22,20])hits.push([n,1,1,'笛击'])
   let n=config.waves??10,steps=[1,1,.925,.85,.65,.5875,.525,.4625,.4,.25]
   for(let a=0;a<n;a++)hits.push([15*steps[a],.5,1,'音波'])
  }else if(w===8&&sword()){
   seq=true
   let full=t()===1||j===1,ph=gun[10]==='强属性瓶'
   if(t()===4){
    hits.push([40,1,1,'剑纵斩'])
    if(config.amped)hits.push([12,ph?1:.35,1,'追击'])
   }else if(full){
    name='全解放斩';sec=0
    hits=[50,20,20,20,82,35,35,35,35,35].map((v,i)=>[v,i===0||i===4?1:ph?.8:.35,1,i===0||i===4?'直击':'追击'])
   }else{
    for(let n of [22,26,34,46]){hits.push([n,1,1,'剑击']);if(config.amped)hits.push([12,ph?1:.35,1,'追击'])}
   }
  }else if(w===9){
   seq=true
   if(x){
    for(let n of [16,78,45])hits.push([n,1,1,'斧击'])
    for(let a=0;a<(config.stocks??5);a++)hits.push([0,0,1,'瓶爆'])
   }else if(j){
    for(let n of [35,58]){
     hits.push([n,1,1,'斧击']);for(let a=0;a<4;a++)hits.push([12,.2,1,'锯击'])
     if(config.cbOff!==1)hits.push([0,0,1,'瓶爆'])
    }
   }else for(let n of [25,16,30]){hits.push([n,1,1,'剑击']);if(config.charged)hits.push([0,0,1,'瓶爆'])}
  }else if(w===7&&x){
   seq=true
   if(t()===1)hits.push([57,2,1,'下砸'])
   let shell=gun[10]||meta()?.[0]||'通常型'
   hits.push([0,0,t()===1?({'通常型':6,'放射型':3,'扩散型':2}[shell]||1):1,'炮击'])
  }else if(w<11){
   hits=meleeHits(w,t(),j);seq=true
  }else if(w===11||w===12){
   let [lv]=allAmmo()[k||'normal']||[2],light=w===11,rf=rapid(k)
   let norm=!k,pier=k==='pierce',dragon=k==='dragon',spread=k==='spread'
   name=ammoNames[k||'normal']+' Lv.'+lv+(rf?' · 速射':'')+(norm&&j?light?'＋追击':' ×3':'')
   if(!norm||rf)sec=0
   if(norm){
    let v=(light?[0,17,23.8,30.6][lv]:[0,17,23.8,32.3][lv])*(1+sk[17]*.05)
    hits.push([v*(light?rf?3.5+(j?6.3:0):2.4+(j?3.8:0):j?9:3),0,light?rf?5*(1+j):3+2*j:j?9:3])
   }else if(spread){
    let n=(4+lv)*(rf?2:1)
    hits.push([[0,13,15.6,18.2][lv]*n*(light?rf?.6:.7:1)*(1+sk[18]*.05),0,n])
   }else{
    max=pier?16:dragon?7:6
    num=Math.min(max,config.segments?.[k]||config.gunHits||(pier?5:max))
    let count=rf?pier?3:2:1,fac=!light?1:rf?pier?.65:dragon?.7:.6:pier||dragon?.8:.7
    for(let a=0;a<num;a++){
     let decay=a<2?1:a===2?.9:a===3?.8:pier?.7:.5
     hits.push([(pier?lv===1?11:12:dragon?20:lv===1?8:10)*fac*count*decay*(pier?1+sk[20]*.05:1),pier?0:fac*count,count])
    }
   }
  }else return null
  if(seq)num=max=hits.length
  const sum=j=>hits.reduce((a,x)=>a+x[j],0)
  return {name,sec:(timeKey(k)?config.durations?.[timeKey(k)]:config.time[j])||sec,mv:sum(0),em:sum(1),hits,k,max,num,dtype,seq}
 }
 function adjust(kind,ph,et,abs,r,m,power,elem,count){
  const g=stats.gun,redShield=t()>0||config.shield===1
  if(w===7&&kind==='炮击'){
   let shell=g[10]||meta()?.[0]||'通常型',lv=meta()?.[1]||2
   if(forge.current(config))lv=3
   let [v,fire]=({'通常型':[[7,60],[8,70],[9,80]],'放射型':[null,[11,150],[12,160]],'扩散型':[null,[19,100],[21,110],[23,120]]})[shell][lv-1]
   ph=g[5]*v/100*count*(t()===1?shell==='扩散型'?1.35:1.4:t()===3?1.8:1)
   et=fire/10*r[9+8*m]/100*count
  }
  if(w===9){
   if(kind==='瓶爆'){
    let imp=g[10]==='榴弹瓶',enh=config.enhanced===1
    let {imp:raw,ele}=phialRates()
    ph=imp?power*raw*(redShield?1.2:1):0
    et=imp?0:elem*ele*abs/100*(redShield?1.3:1)
   }else if(redShield&&['斧击','锯击'].includes(kind)){ph*=1.1;et*=1.1}
  }
  if(w===3&&config.demon&&config.move!==2)et*=1.3
  return [ph,et]
 }
 function change(key,value){
  config[key]=+value
  if(key==='bottle'&&config.ammo!=='dragonShot')config.ammo=''
  loadGear()
 }
 function controls(){
  let h='',v=stats.gun
  const select=(title,key,options,def=0)=>field(title,'<select id="m_'+key+'" onchange="kit.change(\''+key+'\',this.value)">'+opt(options,config[key]??def)+'</select>')
  const sw=(title,key)=>select(title,key,[[0,'关闭'],[1,'开启']])
  const optlist=a=>a.map((x,i)=>[i,x])
  if(w<11){
   const max=sharp.indexOf(item(0)[9])
   h+=field('斩味 · 全轮固定','<select id="m_edgeLimit" onchange="kit.change(\'edgeLimit\',this.value)">'+opt([[0,'武器默认 · '+sharp[max]+'斩'],...Array.from({length:max-1},(_,i)=>[max-1-i,sharp[max-1-i]+'斩'])],config.edgeLimit&&config.edgeLimit<max?config.edgeLimit:0)+'</select>')
  }
  if(config.move===2)return h+'<small>使用自定义动作值，不附加专属追击与爆发。</small>'
  if(w===1)h+=t()===2?'<small>红刃起跳 · 下落时按黄刃 ×1.075 计算</small>':red()?'<small>红刃 · 攻击 ×1.10</small>':select('起手刃色','gauge',optlist(['无色','白刃 ×1.05','黄刃 ×1.075','红刃 ×1.10']))
  if(w===3)h+=sw('鬼人闪避强化 · 攻 ×1.15 / 属性 ×1.30','demon')
  if(w===5&&t()===1)h+=select('响鸣音波命中数','waves',Array.from({length:11},(_,i)=>[i,i+' 次']),10)
  if(w===5)h+=sw('自我强化重奏 · 攻击 ×1.20','song')+(meta()?'<details><summary>武器旋律</summary>'+meta().map(esc).join(' · ')+'</details>':'')
  if(w===7)h+='<small>'+(v[10]||meta()?.[0]||'通常型')+' · 炮击等级 '+(forge.current(config)?3:meta()?.[1]||2)+'</small>'
  if(w===8||w===9){
   if(catalog[config.gear[0]][0].startsWith("自定"))h+=select('自定义瓶种','phial',optlist(w===8?['强击瓶','强属性瓶','灭龙瓶','毒瓶','麻痹瓶','减气瓶']:['榴弹瓶','强属性瓶']))
   else h+='<div class="row"><em>'+v[10]+'</em><button class="flat" onclick="kit.switchPhial()">按瓶换武器 ›</button></div>'
   if(w===8)h+=!sword()?sw('斧强化 · 攻击 +10','axePower')+'<small>斧模式 · 不触发剑瓶</small>':config.move===0&&(!t()||t()===4)?sw('高出力追击','amped'):'<small>2 次直击 ＋ 8 次追击</small>'
   if(w===9){
    h+=t()?select('超解命中瓶数 · 已开红盾','stocks',[1,2,3,4,5].map(n=>[n,n+' 瓶']),5):sw('红盾','shield')
    h+=t()||config.move===1?sw('强化瓶','enhanced'):sw('红剑追击','charged')
    if(!t()&&config.move===1)h+=select('二解瓶爆','cbOff',[[0,'计两次'],[1,'不计瓶爆']])
   }
  }
  if(w===10)h+=(t()===1?'<small>飞天螺旋斩消耗三灯，棍击不计精华倍率</small>':!t()&&!config.move?'<small>已按三灯 ×1.15 计算</small>':select('精华','extract',optlist(['未强化','红白 ×1.10','三灯 ×1.15'])))+'<small>猎虫等级 '+(meta()||'未指定')+'</small>'
  if(w===13){
   let options=optlist(coatings().map(x=>x+'瓶'))
   h+=select('装填瓶','bottle',[...options,[-1,'不装瓶']])
   if(!['贯通','接击','强击','无'].includes(coat()))h+='<small>异常瓶仅对比物理直伤，未计属性及异常积蓄。</small>'
   h+=field('射击方式','<select id="ammo" onchange="setAmmo(this.value)">'+opt([['','平射 / 刚射'],['dragonShot','龙之箭']],config.ammo||'')+'</select>')
  }
  if(w===11||w===12){
   let a=allAmmo(),s=config.ammo||'normal'
   let options=Object.entries(a).filter(([key])=>ammoNames[key]).map(([key,[level,n,rapid]])=>[key==='normal'?'':key,ammoNames[key]+' Lv.'+level+' · '+n+' 发'+(w===11&&rapid?' · 可速射':'')])
   if(!a.normal)options.unshift(['','通常弹 · 自定 Lv.2'])
   h+=field('装填弹种','<select id="ammo" onchange="setAmmo(this.value)">'+opt(options,config.ammo||'')+'</select>')
   if(w===11)h+=a[s]?.[2]?sw('速射模式','rapid'):'<small>此枪当前弹种不支持速射</small>'
   if(combo.k&&combo.k!=='spread')h+='<small>每发 '+combo.num+' 跳 · 下方可编辑每跳部位</small>'
   else if(combo.k==='spread')h+='<small>同部位全中 · '+combo.hits[0][2]+' 弹丸</small>'
   h+='<details><summary>其他装填弹种 · 未计伤</summary>'+Object.entries(a).filter(([key])=>!ammoNames[key]).map(([key,[l,n]])=>(({tranq:'捕获用麻醉弹',poison:'毒弹',paralysis:'麻痹弹',sleep:'睡眠弹',sticky:'彻甲榴弹',cluster:'扩散弹',wyvern:'龙击弹',slicing:'斩裂弹',armor:'硬化弹',recover:'回复弹',demon:'鬼人弹',exhaust:'减气弹'})[key]||key)+' ×'+n).join('　')+'</details>'
  }
  if(w<11){
   let n=combo.seq?combo.hits.reduce((s,x)=>s+x[2],0):extra[w][t()-1]?.[3]||0
   if(w===0&&combo.hits.at(-1)?.[3]==='真蓄判定')h+='<small>本次末击 · '+(cur[mode].lines.at(-1).v===267?'强击 267':'通常 209')+'</small>'
   if(w===9&&combo.hits.some(x=>x[3]==='瓶爆')){
    const q=phialRates(),imp=v[10]==='榴弹瓶'
    h+='<small>每瓶 '+(imp?'攻击 ×'+q.imp:'属性 ×'+q.ele)+(q.red?' · 红盾 ×'+(imp?1.2:1.3):'')+'，单独结算</small>'
   }
   h+='<div class="moveMeta"><span>'+(n?n+' 击 · ':'')+'动作值 '+Number(cur[mode].mv.toFixed(2))+'</span><span>属性补正 '+Number(combo.em.toFixed(2))+'</span></div>'
  }
  return h+'<small class="kitnote">'+note[w]+'</small>'
 }
 function switchPhial(){
  let a=ind(catalog,(v,i)=>v[1]===types[w]&&v[10]&&!v[0].startsWith("自定")).map(([v,i])=>{
   let f=forge.focus(w,i),p=f===0?'强属性瓶':w===8&&f<0?info[i][0]:v[10]
   return [i,p,v[0].split('（')[0]+(f>=0?' · '+forge.titles[f]:'')]
  })
  modal('按瓶种更换'+types[w],field('瓶种','<select id="filterBottle">'+opt([...new Set(a.map(x=>x[1]))].map(p=>[p,p]),stats.gun[10])+'</select>')+field('武器','<select id="filterItem"></select>')+'<small>实装武器的瓶种固定。仅保留孔位兼容的装饰品，机械参数可到工坊细调。</small>',()=>{
   let id=val('filterItem'),f=forge.focus(w,id)
   if(config.gear[0]===id)return
   config.gear[0]=id;config.gems[0]=config.gems[0].map((x,j)=>x>=0&&catalog[x][2]<=catalog[id][2+j]?x:-1)
   if(f>=0)config.art=forge.makeArt(w,f);else delete config.art
   loadGear()
  })
  const refresh=()=>{$('filterItem').innerHTML=opt(a.filter(x=>x[1]===$('filterBottle').value).map(x=>[x[0],x[2]]),config.gear[0])}
  $('filterBottle').onchange=refresh;refresh()
 }
 function choices(){
  return opt([...extra[w].map((x,j)=>[j+3,x[0]]),...actions[w].map((x,j)=>[j,x[0]]).filter(([j])=>!(w===8&&j===1)),[2,'自定义循环']],t()?2+t():config.move)
 }
 function selectMove(i){config.tech=i>2?i-2:0;config.move=i>2?0:i;loadGear();if(i===2)timing()}
 function valid(c,i){
  if(!setFX.valid(c)||c.edgeLimit!=null&&(!Number.isInteger(c.edgeLimit)||c.edgeLimit<0||c.edgeLimit>6||i>=11))return false
  if(c.tech!=null&&(!Number.isInteger(c.tech)||c.tech<0||c.tech>extra[i].length||c.tech&&c.move!==0))return false
  for(let [k,n] of Object.entries({waves:10,axePower:1,shield:1,charged:1,enhanced:1,cbOff:1,amped:1,rapid:1,song:1,extract:2,gauge:3,demon:1,phial:i===8?5:1,stocks:5,bottle:3})){
   if(c[k]!=null&&(!Number.isInteger(c[k])||c[k]<(k==='bottle'?-1:k==='stocks'?1:0)||c[k]>n))return false
  }
  if(c.segments&&Object.values(c.segments).some(x=>!Number.isInteger(x)||x<1||x>16))return false
  return true
 }
 return {extra,note,normalize,coatings,coat,boost,factor,prep,rapid,move,sword,timeKey,adjust,change,controls,switchPhial,choices,selectMove,defaultMove,valid}
})()
