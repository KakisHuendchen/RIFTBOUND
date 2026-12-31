// Stable per-weapon IDs. Preset combos keep their old indices and timings.
const singles=(()=>{
 const data=SINGLE_DATA
 const id=()=>config.single??-1, get=()=>data[w][id()]
 const charge=()=>config.charge??3
 const chargeable=()=>!!get()?.lv
 const valid=(c,i)=> (!c.chase||i===11&&!c.move&&c.single==null)&&(c.single==null||(Number.isInteger(c.single)&&Object.hasOwn(data[i],c.single)&&!c.tech&&!c.move&&!c.ammo))&&
   Object.entries({charge:[1,3],saw:[0,1],hammerUp:[0,1],wyvernHits:[1,5],discharge:[0,3],detCount:[0,12],bugPower:[1,15],bugType:[0,1],redExtract:[0,2],bugCount:[1,12],chase:[0,1]}).every(([k,[a,b]])=>c[k]==null||Number.isInteger(c[k])&&c[k]>=a&&c[k]<=b)
 const sword=()=>[10,15,17,19,20,22,24,26,28,30,32,34,36,37,38,39,40,41,43,59,60,65,81,82,84,90].includes(id())||id()>=61&&id()<=68
 const axe=()=>w===8&&(get()?!sword():[2,3].includes(config.tech))
 const scales=[1,1.05,1.075,1.10]
 function color(){
  const i=id()
  if(!get())return config.tech===2?2:config.tech||config.move===1?3:-1
  if(i===12||i>=23&&i<=28||i===54)return 3
  if(i>=31&&i<=33)return i-31
  if(i===34)return 2
  if(i>=36&&i<=43)return (i-36)%4
  if(i>=48&&i<=53)return Math.floor((i-48)/2)
  return -1
 }
 function stage(){
  const lv=color()
  if(lv>=0)return lv
  return Math.min([0,1,2,20,21,22].includes(id())?2:3,config.gauge||0)
 }
 function factor(){
  if(w===1)return scales[stage()]*([21,24].includes(id())?1.3:1)
  if(w===3)return config.demon?1.15:1
  if(w===5)return config.song?1.2:1
  if(w===10)return [86,87].includes(id())?1:[1,1.1,1.15][(id()>=71&&id()<=93||id()>=200)?config.redExtract??2:config.extract||0]
  return 1
 }
 function key(){
  const a=get()
  return 'one'+id()+(a.lv?'c'+charge():'')+(a.pierce&&kit.coat()==='贯通'?'p':'')+(a.saw&&config.saw?'s':'')+(a.amp&&config.amped?'a':'')+(w===9?'_'+[config.shield,config.charged,config.discharge,config.stocks].map(x=>x??'d').join('_'):'')
 }
 const shotNames=['通常弹','贯穿弹','散弹','火炎弹','水冷弹','电击弹','冰结弹','灭龙弹']
 const shotKeys=['','pierce','spread','fire','water','thunder','ice','dragon']
 function choices(presets){
  const cur=id(),guns=w===11||w===12
  let v=cur>=0?1000+cur:w===11&&config.chase?920+Math.max(0,shotKeys.indexOf(kind())):guns&&config.ammo&&kind()?900+shotKeys.indexOf(config.ammo):w===13&&config.ammo==='dragonShot'?899:config.tech?config.tech+2:config.move
  const group=(label,arr)=>arr.length?'<optgroup label="'+label+'">'+opt(arr,v)+'</optgroup>':''
  let h=group('循环与常用招式',presets.filter(([i])=>i!==2))
  if(guns)h+=group('当前武器 · 单发',shotKeys.flatMap((k,i)=>{const a=allAmmo()[k||'normal'];return a?[[900+i,shotNames[i]+' Lv.'+a[0]]]:[]}))
  if(w===11)h+=group('当前轻弩 · 仅追击',shotKeys.flatMap((k,i)=>allAmmo()[k||'normal']?[[920+i,shotNames[i]+' · 追击']]:[]))
  const main=[],other=[]
  for(const [i,x] of Object.entries(data[w])){
   const rare=/骑乘|下骑|水中|奇袭|角力|白痕|伤口|落地|空中|跳跃|蹬墙|集中|滑坡|箭雨/.test(x.n)
   ;(rare?other:main).push([1000+Number(i),x.n+(x.lv?' · 蓄力'+charge():'')])
  }
  if(w===13&&v===899)main.unshift([899,'龙之箭 · 无引导'])
  return h+group('单招 · '+types[w],main)+group('集中、空中与特殊动作',other)+opt([[2,'自定义循环']],v)
 }
 function pick(i){
  delete config.single;delete config.chase
  config.tech=0;config.move=0
  if(w>=11)config.ammo=''
  if(i>=1000){
   const next=i-1000
   if(w===9&&[23,31,35,43].includes(next))delete config.discharge
   config.single=next
  }
  else if(i>=920){config.chase=1;config.ammo=shotKeys[i-920]}
  else if(i>=900)config.ammo=shotKeys[i-900]
  else if(i>2)config.tech=i-2
  else config.move=i
  loadGear()
  if(i===2)timing()
 }
 function chase(k,lv,rapid,sk){
  const index=shotKeys.indexOf(k),pier=k==='pierce',dragon=k==='dragon',spread=k==='spread'
  const sum=k===''?rapid?.7*9:1.9*2:pier?rapid?.65*5:1.2*2:spread?rapid?.6*4:.85*2:dragon?rapid?.7*2.5:1.1:rapid?.6*4.7:.75*2
  const count=!k?rapid?5:2:pier?rapid?3:2:spread?(4+lv)*(rapid?3:2):dragon?rapid?2:1:rapid?3:2
  const base=!k?[0,17,23.8,30.6][lv]*(1+sk[17]*.05):spread?[0,13,15.6,18.2][lv]*(4+lv)*(1+sk[18]*.05):pier?(lv===1?11:12)*(1+sk[20]*.05):dragon?20:lv===1?8:10
  const el=!k||spread||pier?0:dragon?rapid?.7*2.4:1.2:sum
  const max=!k||spread?1:pier?16:dragon?7:6,num=Math.min(max,config.segments?.[k]||config.gunHits||(pier?5:max))
  const hits=Array.from({length:num},(_,j)=>[base*sum*(j<2?1:j===2?.9:j===3?.8:pier?.7:.5),el,count,'追击射击',2])
  return {name:shotNames[index]+' · '+(rapid?'速射':'')+'追击',k,max,num,hits,seq:false,dtype:2,sec:config.durations?.[kit.timeKey(k)]||0,mv:hits.reduce((s,x)=>s+x[0],0),em:num*el}
 }
 function kindKey(){
  if(w!==13)return ''
  return get().dragon?'dragonShot':get().pierce&&kit.coat()==='贯通'?'bow':''
 }
 function redShield(){return get()?[47,48].includes(id())||!!config.shield:config.tech>0||config.shield===1}
 function rates(){
  const i=id(),en=!!config.enhanced
  const [imp,ele]=i===48?en?[.45,14]:[.38,10]:i===47?en?[.30,11]:[.28,8.2]:[35,43].includes(i)?en?[.20,6]:[.16,4.2]:[23,31].includes(i)?en?[.14,2.4]:[.12,2.1]:[.05,1.5]
  return {imp,ele,red:redShield()}
 }
 function shellSpec(){
  let type=stats.gun[10],lv=forge.current(config)?3:kit.meta()?.[1]||2
  const line=type==='扩散型'?[[19,100,50,260,6,25,210],[21,110,55,290,7,27,230],[23,120,60,320,8,30,250]][Math.max(0,lv-2)]:
    type==='放射型'?[[11,150,43,240,7,37,210],[12,160,47,260,8,42,230]][Math.max(0,lv-2)]:
    [[7,60,39,220,5,23,190],[8,70,43,240,6,25,210],[9,80,47,260,7,28,230]][lv-1]
  return {type,line,count:type==='扩散型'?2:type==='放射型'?3:6}
 }
 function make(){
  let a=get(),i=id(),name=a.n,k=kindKey(),hits=[],max=1,num=1
  const src=w===1&&i===11&&stage()===3?data[1][12].h:a.lv?a.lv[charge()-1]:a.amp&&config.amped?a.amp:a.saw&&config.saw?a.saw:a.h
  if(a.lv)name+=' · 蓄力'+charge()
  if(a.insect===2){
   for(let j=0;j<([29,32].includes(i)?config.bugCount??3:1);j++)hits.push([i===29&&j>=3?0:src[0][0],1,1,'猎虫',config.bugType||0])
  }else if(a.detonate){
   const count=Math.min(i===48?12:8,config.detCount||0)
   const boost=i===48&&!count?1:1+(charge()-1)*.1+count*.01
   hits=src.map(([v,e,t])=>[v*boost,e,1,a.n,t])
  }else if(w===13){
   let sk=stats.sk
   const shotBonus=1+([0,31].includes(i)?sk[17]:[3,4,7,21,32,33,34,46].includes(i)?sk[18]:0)*.05
   if(k==='bow'){
    const ticks=a.pierce[a.lv?charge()-1:0]
    max=ticks.length;num=Math.min(max,config.boost[12])
    hits=ticks.slice(0,num).map(([v,e,c])=>[v*shotBonus,e,c,a.n,2])
   }else if(k==='dragonShot'){
    max=20;num=Math.min(max,config.dpHits||6)
    const bonus=i===122?1:kit.boost()*(1+.1*Math.min(2,stats.fx.other['特殊射击强化']||0))*(1+sk[20]*.05)
    for(let j=0;j<num;j++){
     const [v,e]=a.dragon[j<2?0:j<10?1:j<12?2:j<14?3:4]
     hits.push([v*bonus,e,1,a.n,0])
    }
   }else hits=src.map(([v,e,t])=>[v*shotBonus*(a.pierce?kit.boost():1),e,1,a.n,t])
  }else if(w===7){
   let {line,type,count}=shellSpec(),linked=i===9||i===10
   for(let [v,e,t] of src){
    if(t===5){
     for(let j=0;j<(linked?15:9);j++)hits.push([line[4],e,1,'龙杭炸裂',0])
    }else if(t===6)hits.push([line[5]*(linked?1.1:1),0,1,'炮击',0,line[6]*(linked?1.1:1)])
    else if(t===3&&i>=7&&i<=22){
     const fire=i===19||i===20,cap=fire?config.wyvernHits??5:[11,12,15].includes(i)?1:count+Number([8,10,14,17,22].includes(i))
     const mul=i<=10?(type==='扩散型'?1.05:type==='放射型'?1.1:1.25):i>=12&&i<=14?1.8:i>=15&&!fire?(type==='扩散型'?1.35:1.4):1
     for(let j=0;j<cap;j++)hits.push([line[fire?2:0]*mul,0,1,'炮击',0,line[fire?3:1]])
    }else hits.push([v,e,1,t===3?'固定':a.n,t])
   }
  }else if(w===9){
   const blade=i<11||[57,63,64,69,70,71].includes(i)
   const bottle=()=>hits.push([0,0,1,'瓶爆',0])
   for(let [v,e,t] of src){
    if(v)hits.push([v,e,1,t===3?'固定':blade?'剑击':v===12&&a.saw?'锯击':'斧击',t])
    if(blade&&config.charged)bottle()
    if(i===9&&redShield())hits.push([0,0,1,'高压瓶',0])
   }
   if(redShield()&&[5,61,62].includes(i))bottle()
   let n=[47,48].includes(i)?config.stocks??5:[23,31,35,43].includes(i)?Math.min(config.discharge??3,[31,35].includes(i)?2:i===23?1:3):0
   for(let j=0;j<n;j++)bottle()
   if(!hits.length)hits=[[0,0,1,'无瓶爆',0]]
  }else{
   for(let [j,[v,e,t,fire]] of src.entries()){
    let tag=t===3?w===5?'音波':'固定':t===4?'固定弹':a.n
    if(w===8){
     if(i===43&&j!==0&&j!==4){tag='追击';e=stats.gun[10]==='强属性瓶'?.8:.35}
     else if((i===19||a.amp&&config.amped&&v===12)){tag='追击';e=stats.gun[10]==='强属性瓶'?1:.35}
    }
    if(w===11&&i>=6&&i<=16)v*=1+.05*stats.sk[17]
    if(w===12&&i===0){for(let u=0;u<40;u++)hits.push([10,0,1,a.n,2]);continue}
    if(w===1&&i>=40&&i<=42&&j>0)tag='升刃追击'
    if(w===1&&i===34&&j>=3)tag='白刃追击'
    hits.push([v,[11,12].includes(w)?0:e,1,tag,t,fire||0])
   }
  }
  if(!k)max=num=hits.length
  const dtype=hits.find(x=>x[4]<3)?.[4]??(w>=11?2:w===5?1:0)
  return {name,sec:config.durations?.[key()]||0,k,hits,num,max,seq:!k,dtype,mv:hits.reduce((s,x)=>s+x[0],0),em:hits.reduce((s,x)=>s+x[1],0)}
 }
 function options(select,sw,optlist){
  let h='',i=id(),a=get()
  if(w===1){
   const names=['无色','白刃','黄刃','红刃']
   const s=stage()
   h+=color()<0?select('起手刃色','gauge',optlist(names.map((v,j)=>v+' ×'+scales[j]))):''
   const start=i>=31&&i<=33?names[s+1]+'起跳，':!a&&config.tech===2?'红刃起跳，':''
   h+='<small>'+start+'命中按'+names[s]+'计算，基础攻击 ×'+scales[s]+(i>=40&&i<=42?'，追击 ×'+scales[s+1]:i===34?'，后续追击按白刃 ×1.05 估算':[21,24].includes(i)?'，见切成功额外 ×1.30':'')+'。</small>'
  }
  if(w===3){
   let state=a?[59,61,63,64,65,66,67,68,69,70,200].includes(i)?'鬼人化':[60,62].includes(i)?'鬼人强化':i<8?'普通 / 鬼人强化':'随动作':config.tech===5?'鬼人化与强化交替':config.tech?'鬼人化':config.move?'普通':'鬼人强化'
   h+='<div class="stateLine">双刀状态<b>'+state+'</b></div>'+sw('鬼人精准回避强化 · 20 秒','demon')+'<small>各击已使用对应动作的属性补正。精准回避成功后基础攻击 ×1.15，属性伤害 ×1.30。</small>'
  }
  if(w===3&&a&&[3,200].includes(i))h+=field('上挑斩模式','<select id="dbState" onchange="kit.selectMove(+this.value)">'+opt([[1003,'通常 / 鬼人强化'],[1200,'鬼人化']],1000+i)+'</select>')
  if(w===4)h+=sw('蓄力打击强化 · 物理 ×1.03','hammerUp')
  if(!a)return h
  if(w===13&&a.lv)h+=select('蓄力等级','charge',[[1,'Ⅰ · 一蓄'],[2,'Ⅱ · 二蓄'],[3,'Ⅲ · 三蓄']],3)
  if(a.detonate)h+=select('引爆前命中射击次数','detCount',Array.from({length:13},(_,j)=>[j,j+' 次']),0)+'<small>按命中射击次数累计，每次 +1%，龙箭引爆最多按 8 次计算。未命中便自然引爆时无蓄力加成。</small>'
  if(w===13&&combo.k)h+=field('贯穿命中','<select id="singleTicks" onchange="changeHits(+this.value)">'+opt(Array.from({length:combo.max},(_,j)=>[j+1,(j+1)+' 跳']),combo.num)+'</select>')
  if(w===13&&a.pierce)h+='<small>每次 '+combo.hits[0][2]+' 支箭'+(combo.k?'，每箭最多 '+combo.max+' 跳，逐跳衰减。':'，按适正距离。')+'</small>'
  if(w===7&&[19,20].includes(i))h+=select('龙击炮命中数','wyvernHits',Array.from({length:5},(_,i)=>[i+1,i+1+' 击']),5)
  if(w===8)h+=a.amp?sw('高出力追击','amped'):!sword()?sw('斧强化 · 攻击 +10','axePower'):''
  if(w===9){
   h+=[47,48].includes(i)?select('超解命中瓶数 · 已开红盾','stocks',[1,2,3,4,5].map(n=>[n,n+' 瓶']),5):sw('红盾','shield')
   if(a.saw)h+=sw('斧强化 · 追加锯击','saw')
   if([23,31,35,43,47,48].includes(i))h+=sw('强化瓶','enhanced')
   if([23,31,35,43].includes(i))h+=select('瓶爆命中数','discharge',Array.from({length:(i===23?1:[31,35].includes(i)?2:3)+1},(_,j)=>[j,j+' 次']),i===23?1:[31,35].includes(i)?2:3)
   if(i<11||[57,63,64,69,70,71].includes(i))h+=sw('红剑追击','charged')
  }
  if(a.insect===2){
   h+=select('猎虫攻击类型','bugType',optlist(['切断','打击']))+select('猎虫力量 · 手动','bugPower',Array.from({length:15},(_,j)=>[j+1,'Lv.'+(j+1)]),10)
   if([29,32].includes(i))h+=select('猎虫命中数','bugCount',Array.from({length:12},(_,j)=>[j+1,j+1+' 击']),3)
  }else if(w===10)h+=[86,87].includes(i)?'<small>飞天螺旋斩消耗三灯，棍击不再乘三灯倍率。</small>':(i>=71&&i<=93||i>=200)?select('精华 · 强化招式','redExtract',optlist(['红灯 ×1','红白 ×1.10','三灯 ×1.15']),2):select('精华','extract',optlist(['未强化','红白 ×1.10','三灯 ×1.15']))
  return h
 }
 function note(){
  if(!get())return kit.note[w]
  let a=get(),i=id()
  return [a.insect===2?'猎虫单独试算，力量默认 Lv.10，未计猎虫专属奖励。':a.insect?'只算棍击，未计猎虫。':'',w===5&&i>=29&&i<=55?'仅估算物理，不含响周波的独立属性与异常。':'',w===8&&i>=49&&i<=68?'变形连段按起手模式估算瓶效果。':'',w===8&&i>=36&&i<=42?'仅按表列动作基础段试算，解放追加补正待核。':'',w>=11&&w<=12?'独立动作试算，未校验该枪装填与特殊弹限制，未计异常积蓄。':'',w===13&&i>=30&&i<48?'引导与引爆分开计算。':'',w===9&&[35,43].includes(i)?'高出力最多 2 次瓶爆，追击高出力最多 3 次。':'',a.h.some(x=>x[2]===3||x[2]===4)&&w!==7?'固定段按基础动作倍率估算。':'',/伤口|白痕/.test(a.n)?'请对应选择伤口或白痕，未加破坏固定伤害。':'',!combo.sec?'未填耗时，仅计算单次伤害。':''].filter(Boolean).join(' ')
 }
 function title(){return get()?get().n:combo.name}
 function search(q){
  const list=$('moveMatches')
  list.replaceChildren()
  if(!q.trim())return
  const fold=s=>s.trim().normalize('NFKC').replace(/[·\s]/g,'').replace(/[氣気]/g,'气').replace(/刚连(?!射)/g,'刚连射').toLowerCase()
  for(const option of $('moveCopy').options)if(fold(option.text).includes(fold(q))){
   const b=document.createElement('button')
   b.textContent=option.text
   b.setAttribute('aria-pressed',String(option.selected))
   b.onclick=()=>pick(Number(option.value))
   list.appendChild(b)
  }
  if(!list.children.length)list.textContent='未找到匹配动作'
 }
 return {data,get,id,key,chase,valid,choices,pick,kindKey,charge,chargeable,make,options,factor,axe,sword,redShield,rates,stage,scales,note,title,search}
})()
