const coverIndex={5:3,6:4,7:5,8:6,14:7,15:8}
function triggerConfig(c){
 if(!c.triggers)return c
 const out={...c,boost:c.boost.slice()}
 // Latent Power uses its own binary flag, independent of coverage settings.
 for(const id of [5,6,7,8,14,15,19,22]){
  let flag=c.triggers[id]
  if(typeof flag!=='boolean')continue
  if(id===19)out.burst=flag?2:0
  else if(id===22)out.guts=flag
  else out.boost[coverIndex[id]]=flag?100:0
 }
 return out
}
function toggleTrigger(i,flag){
 if(!config.triggers)config.triggers={}
 if(flag===null)delete config.triggers[i]
 else config.triggers[i]=flag
 const n=cur[mode].all/(combo.sec||1)
 loadGear()
 const diff=cur[mode].all/(combo.sec||1)-n
 toast(skills[i]+' · '+(combo.sec?'DPS ':'单轮 ')+(diff>=0?'+':'')+fmt(diff))
}
function triggersPanel(){
 const box=$('triggers'),sk=stats.sk,c=cur[mode],co=triggerConfig(config)
 const manual=[],automatic=[]
 const toggle=(i,name,label,on,locked=false)=>{
  let state=locked?' disabled':''
  return '<div class="condition"><div><b>'+name+'</b><small>'+label+'</small></div><button type="button" class="switch" id="trigger_'+i+'" role="switch" aria-label="'+name+'" aria-checked="'+!!on+'"'+state+(locked?'':' onclick="toggleTrigger('+i+','+(!on)+')"')+'></button></div>'
 }
 if(sk[4])automatic.push(toggle(4,'挑战者',mode?(training()?'木桩模拟怒后 · 生效':'怒后 · 自动生效'):'怒前 · 未生效',!!mode,true))
 if(sk[3]){
  const hits=c.lines.filter(l=>!['音波','炮击','瓶爆'].includes(l.tag)),n=hits.reduce((v,l)=>v+l.count,0)
  const yes=hits.reduce((v,l)=>v+(l.bonus>0?l.count:0),0)
  automatic.push('<div class="condition"><b>弱点特效</b><small>'+(!n?'本次不适用':n===1?(yes?'弱点命中':'未中弱点'):yes+' / '+n+' 击命中弱点')+'</small></div>')
 }
 if(sk[21])automatic.push(toggle(21,'火场怪力','跟随上方开火条件',fireMode===2,true))
 if(sk[25]&&kind()==='bow')automatic.push('<div class="condition"><b>强四射击</b><small>按射击顺序估算</small></div>')
 for(let id of [23,5,6,7,8,14,15,19,22]){
  if(!sk[id]||id===14&&sk[id]<2||id===15&&sk[id]<2||id===22&&sk[id]<3)continue
  if(id===23){const p=latentInfo(config,sk[id]);manual.push({id,html:toggle(id,p.name,p.note+'<span id="latentWindow"></span>',p.on)});continue}
  let name=({14:'苍雷',15:'黑蚀克服',22:'霸主之魂'})[id]||skills[id]
  let v=id===19?co.burst??2:id===22?+(co.guts!==false):co.boost[coverIndex[id]]
  let label=id===19?['未发动','首击后','五击后'][v]:id===22?(v?'未消耗':'已消耗'):+v.toFixed(1)+'% 覆盖'
  if(id===15&&sk[16])label+=' · 含无我之境'
  if(id===8&&fireMode){automatic.push(toggle(id,name,'开火时不可用',false,true));continue}
  manual.push({id,html:toggle(id,name,label,!!v)})
 }
 let summary=''
 if(manual.length){
  const before=stats
  let off
  try{
   const flags=Object.fromEntries(manual.map(x=>[x.id,false]))
   stats=calcStats({...config,triggers:flags})
   off=best(mode).all
  }finally{stats=before}
  const unit=combo.sec?'DPS':'单轮',base=off/(combo.sec||1),now=c.all/(combo.sec||1)
  summary='<div class="triggerDiff"><small>当前'+(training()?(mode?'木桩模拟怒后':'木桩怒前'):mode?'怒后':'怒前')+' · '+unit+'</small><b>'+fmt(now)+'</b><small>下方手动项全关 '+fmt(base)+'</small><em>'+(now>=base?'+':'')+fmt(now-base)+'</em></div>'
 }
 setFX.controls()
 const other=new Set()
 for(const id of config.gear.concat(config.gems.flat()))for(const [n] of pieces[id]||[])if(/锁刃刺击|属性吸收|蓄击强化/.test(n))other.add(n)
 webActions.redraw(box,'<div class="row"><h2>条件技能</h2>'+(manual.some(x=>x.id!==23)?'<button type="button" class="flat" id="trigger_reset" onclick="resetCoverageOverrides(config);loadGear()">恢复增益设置</button>':'')+'</div>'+summary+automatic.join('')+manual.map(x=>x.html).join('')+
 (!manual.length?'<small>当前没有可手动切换的技能</small>':'<small>开关模拟技能发动前后。'+(sk[23]?'力量解放的覆盖率仅用于「分析 → 伤害总览」的整场估算，耐力节省不折算为 DPS。':'')+'</small>')+
 (other.size?'<small class="omitted">未计入公式 · '+[...other].map(esc).join('、')+'</small>':''))
}
