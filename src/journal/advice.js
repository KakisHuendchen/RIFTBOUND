// SPDX-License-Identifier: GPL-3.0-or-later
// Only explicit requests enter this module. Trial scoring is isolated from the editor.
const huntAdvice=(()=>{
 function pathLabel(trial){
  const compress=path=>{
   const runs=[]
   for(const name of path){
    if(runs.at(-1)?.name===name)runs.at(-1).n++
    else runs.push({name,n:1})
   }
   return runs.map(({name,n})=>name+(n>1?' ×'+n:'')).join(' → ')
  }
  const [a,b]=trial.paths.map(compress)
  return a===b?'怒前 / 怒后　'+a:'怒前　'+a+'　/　怒后　'+b
 }
 function recent(list,r,weapon){
  if(r.targets.length!==1||r.targets[0].endsWith(' / 未知'))return []
  return list.filter(x=>x.result==='success'&&x.source===r.source&&x.targets.length===1&&x.targets[0]===r.targets[0]&&
   x.weapons.length===1&&x.weapons[0]===weapon).sort((a,b)=>b.at-a.at).slice(0,10)
 }
 // Yield to input between isolated evaluations. A microtask alone would
 // keep both painting and the cancel button waiting for the whole search.
 const giveWay=()=>typeof window.scheduler?.yield==='function'
  ?window.scheduler.yield():new Promise(resolve=>setTimeout(resolve,0))
 async function painted(){
  await new Promise(resolve=>requestAnimationFrame(resolve))
  await giveWay()
 }
 function slices(active){
  let deadline=performance.now()+8
  return async(force=false)=>{
   if(!active())return false
   if(force||performance.now()>=deadline){
    await giveWay()
    deadline=performance.now()+8
   }
   return active()
  }
 }
 // Keep utility and compound jewels in place. Only ordinary, single-skill
 // damage jewels that the calculator models can be added or removed.
 async function changes(base,averages,step){
  const b=base.build,c=b.config,seen=new Set(),pool=new Map(),out=[]
  const measured=new Set(averages.map(x=>x.key))
  const triggers={6:'counter',7:'evade',23:'latent'}
  for(const [id,v] of catalog.entries()){
   if(id%128===0&&!await step())return null
   if(!['防具珠','武器珠'].includes(v[1])||!v[2]||pieces[id]?.length!==1)continue
   const skill=skills.indexOf(pieces[id][0][0])
   if(skill<0||!v[12+skill])continue
   // Don't introduce an unobserved conditional skill or assume full uptime.
   const allowed=![5,8,16,19,21].includes(skill)&&(!triggers[skill]||measured.has(triggers[skill]))
   pool.set(id,{v,skill,allowed})
  }
  for(const [i,slots] of c.gems.entries())for(const [j,old] of slots.entries()){
   if(!await step())return null
   const size=armorUpgrade.get(c,c.gear[i])[2+j],type=gemType(i,j)
   if(!size||old>=0&&!pool.has(old))continue
   for(const [id,{v,skill,allowed}] of pool){
    if(!allowed||id===old||type!==v[1]||size<v[2])continue
    // The same exchange in two identical sockets has the same effect.
    const key=old+'-'+id
    if(seen.has(key))continue
    seen.add(key)
    out.push({i,j,old,id,skill,size})
   }
  }
  return out
 }
 async function calculate({build,targetId,averages,seconds,active}){
  const step=slices(active)
  const run=async(b,values)=>{
   if(!await step())return null
   const trial=await window.riftTrial(b,targetId,(sk,c,rate)=>
    huntMetrics.apply(huntMetrics.applicable(values,sk),c,rate),seconds)
   return active()?trial:null
  }
  let source=build
  const first=await run(source,averages)
  if(!first)return null
  const used=huntMetrics.applicable(averages,first.levels)
  if(!used.length)return {empty:true}
  // Even a warm calculator gets a cancellation point between establishing
  // the measured build and starting the independent comparison passes.
  if(!await step(true))return null
  // Hold the post-trial trajectory constant for the entire comparison.
  if(first.piercing&&first.build.pathMode===1){
   const preset=await run(source,[])
   if(!preset)return null
   source=preset.build
   source.pathMode=3;source.customPaths=first.routeIds
  }
  const base=source===build?first:await run(source,averages)
  if(!base)return null
  const impact=[]
  for(const row of used){
   const without=await run(source,averages.filter(x=>x!==row))
   if(!without)return null
   impact.push({...row,prior:base.preset[row.key],change:base.after-without.after})
  }
  impact.sort((a,b)=>Math.abs(b.change)-Math.abs(a.change))
  const candidates=await changes(base,averages,step),scored=[]
  if(!candidates)return null
  for(const change of candidates){
   const candidate=clone(source)
   candidate.config.gems[change.i][change.j]=change.id
   const result=await run(candidate,averages)
   if(!result)return null
   if(result.move!==base.move||result.sec!==base.sec||result.after.toFixed(1)===base.after.toFixed(1)||result.after-base.after<.05)continue
   const diff=[]
   for(const [i,level] of result.levels.entries()){
    if(level!==base.levels[i])diff.push({name:skills[i],from:base.levels[i],to:level})
   }
   scored.push({...change,result,diff,gain:result.after-base.after})
  }
  // Alternatives are independent one-jewel changes, never cumulative.
  scored.sort((a,b)=>b.gain-a.gain||a.old-b.old||catalog[a.id][2]-catalog[b.id][2])
  const options=[]
  for(const row of scored){
   if(options.some(x=>x.skill===row.skill))continue
   row.added=huntMetrics.applicable(averages,row.result.levels).filter(x=>!used.includes(x))
   // Keep the user's automatic selection and stored custom settings when
   // switching back to automatic reproduces both the score and the route.
   if(source!==build){
    const trial={...row.result.build,pathMode:first.build.pathMode,customPaths:first.build.customPaths}
    const auto=await run(trial,averages)
    if(!auto)return null
    if(Math.abs(auto.after-row.result.after)<1e-6&&JSON.stringify(auto.routeIds)===JSON.stringify(base.routeIds))row.result=auto
    else row.locked=true
   }
   options.push(row)
   if(options.length===3)break
  }
  return {base,impact,options,total:candidates.length}
 }
 return {pathLabel,recent,calculate,painted,slices}
})()

function renderHuntAdvice({s,r,entry,button,h,pct,number,label}){
 const a=s.advice,one=a.scope==='one'
 const [name,tier]=groups[+s.target][0].split(' / ')
 const art=plates.studioAsset(name)
 const toggle=(act,text,on)=>'<button type="button" data-do="'+act+'" data-arg="'+h(r.id)+'" aria-pressed="'+on+'">'+text+'</button>'
 const head=`<section class="jrAdvice" aria-labelledby="jrAdviceTitle">
  <div class="jaHeader">${button('adviceBack',a.busy?'‹　取消并返回':'‹　返回战报','textBtn',r.id)}
   <h2 tabindex="-1" id="jrAdviceTitle">配装建议</h2>
   ${a.canGroup?`<div class="jaScope" role="group" aria-label="参考战报">${toggle('adviceOne','本场',one)}${toggle('adviceRecent','近 10 场',!one)}</div>`:''}
  </div>
  ${a.canGroup?`<small class="jrSample">近 10 场仅取同个体、同武器的单武器成功战报，匹配 ${a.recentCount} 场。快捷试算也可包含多武器战报。</small>`:''}`
 if(a.busy||a.empty||a.error){
  if(a.busy)return head+'<div class="jrBlock jaPending"><progress aria-label="正在试算配装建议"></progress><span>正在按战报覆盖率比较配珠方案…</span></div></section>'
  const message=a.error||(!a.count?'暂无同个体、同武器的单武器战报，可切换到本场试算。':'没有可代入当前配装的技能或愤怒记录。换一场战报或另一套配装试试。')
  return head+'<p class="jrBlock" role="status">'+h(message)+'</p></section>'
 }
 const {base,options,impact}=a,choice=options[a.pick],unit=base.sec?'DPS':'单轮伤害'
 const names=['主武器','头部','胸部','手部','腰部','腿部','护石']
 const signed=v=>Math.abs(v)<.05?'0.0':(v>0?'+':'−')+number(Math.abs(v))
 const gain=x=>signed(x.gain)
 const old=x=>x.old>=0?catalog[x.old][0]:'空槽'
 const place=x=>names[x.i]+' · 第 '+(x.j+1)+' 孔'
 const changes=x=>x.diff.map(d=>'<span>'+h(d.name)+' '+d.from+' → '+d.to+'</span>').join('')
 const context=one?(a.mixed?'本场 · 多武器整场数据':'本场'):'最近 '+a.count+' 场 · 单武器'
 const current=choice?choice.result:base
 const latent=!!(base.levels[23]||current.levels[23])
 const swap=choice?`<span data-ja="old">${h(old(choice))}</span> <i aria-hidden="true">→</i> <span data-ja="new">${h(catalog[choice.id][0])}</span>`:a.total?'建议保留现有配珠':'没有可调整的孔位'
 const scope=[r.source==='demo'?'模拟战报':'狩猎记录',context,s.exact==null?'手选个体':''].filter(Boolean).join('　/　')
 const top=`<div class="jaHero">
  ${art?`<img alt="" src="${h(art)}">`:''}
  <div class="jaBody">
   <small>${h(name)} · ${h(tier)}　/　${h(label)}</small>
   <h3>${swap}</h3>
   <div class="jaLocation">${choice?'<span data-ja="place">'+h(place(choice))+'（'+choice.size+' 级孔）</span>'+changes(choice):a.total?'已试算的单珠调整中，没有更高的估算值。':'这套配装没有可用的空孔或可替换的单技能输出珠。'}</div>
   <div class="jaScores" role="status">
    <div><small>原配装 · ${unit}</small><b>${number(base.after)}</b></div>
    ${choice?`<div><small>换珠后 · ${unit}</small><b>${number(current.after)}</b></div>
    <div><small>预计变化</small><b data-ja="gain">${gain(choice)}</b></div>`:''}
   </div>
  </div>
 </div>`
 const plan=a.total?`<section class="jaPlan"><div class="jrLine"><h3>换一颗珠子</h3><small>试算了 ${a.total} 种改法</small></div>
   <div class="jrSuggestions" role="group" aria-label="选择一种配珠方案">${options.map((x,i)=>`<button type="button" data-do="advicePick" data-arg="${h(r.id)}" data-choice="${i}" aria-pressed="${a.pick===i}">
     <span class="jaSlot" aria-hidden="true">${svg(x.i)}</span>
     <span><strong>${h(catalog[x.id][0])}</strong><small>${h(place(x))} · ${x.old===-1?'空槽':h('替换'+old(x))}</small></span>
     <b>${gain(x)}</b>
   </button>`).join('')}</div>
   ${choice?`<div class="jaApply">${button('adviceTry','带入工坊试用','accent',r.id)}<small>带入战报条件和所选配珠。<br>再编辑前可回战报撤销，保留原存档。</small></div>`:'<p>可以切换战报范围，看看其他狩猎条件下的结果。</p>'}
  </section>`:''
 const evidence=impact.map(x=>`<div class="jaImpact">
   <div><strong>${archiveCore.labels[x.key]}</strong><small>${x.n} 场有读数</small></div>
   <div class="jaCompare"><div><span>${pct(x.prior)}</span> → <b>${pct(x.coverage)}</b></div>
    <div class="jaGauge" aria-hidden="true" style="--observed:${x.coverage}%;--preset:${x.prior}%"></div></div>
   <b>${signed(x.change)}</b>
  </div>`).join('')
 const exp=impact[0]
 const summary=Math.abs(exp.change)<.05?'各项读数对这套配装的估算影响都很小。':
  '影响最大的是'+archiveCore.labels[exp.key]+'。其余条件相同时，从预设 '+pct(exp.prior)+' 改成 '+pct(exp.coverage)+'，'+unit+(exp.change>0?' 增加 ':' 减少 ')+number(Math.abs(exp.change))+'。'
 const info=`<section class="jaEvidence">
  <div class="jrLine"><h3>覆盖率对输出的影响</h3></div>
  <div class="jaImpact jaTableHead"><span>原配装</span><span>预设 → 记录</span><span>Δ ${unit}</span></div>
  ${evidence}
  <p>${summary}</p>
  <small>各项独立复算，变化量不能直接相加。未记录的技能沿用配装设置。</small>
 </section>`
 const extra=choice?.added||[]
 const warnings=[a.mixed?'多武器任务使用整场覆盖率，无法拆分到单把武器。':'',
  ...extra.map(x=>'换珠后，'+archiveCore.labels[x.key]+'按 '+x.n+' 场记录的 '+pct(x.coverage)+' 覆盖率估算。'),
  [...impact,...extra].some(x=>x.n<3)?'部分读数少于 3 场，建议再参考同条件战报。':'',
  choice?.locked?'为复现试算值，试用时会将贯通路径切为逐跳自定。':'',
  entry.b.target!==+s.target?'已切换到战报目标的默认部位。':'',latent?'含力量解放覆盖率，工坊即时读数按当前发动状态显示。':''].filter(Boolean).join('')
 return head+`<div class="jaCaption"><span>${scope}</span><span>${h(base.move)} · ${base.sec?(base.hasTime?'':'示例 ')+base.sec+' 秒 / 轮':'未计时'}</span></div>`+top+
  (warnings?'<p class="jaNote">'+warnings+'</p>':'')+
  `<div class="jaGrid">${plan}${info}</div>
  <details class="jaMethod"><summary>查看试算条件与命中路径</summary>
   <p>${h(huntAdvice.pathLabel(base))}</p>
   <p>${one?'采用这一场的读数。':'筛选同来源、同怪物个体、同武器的最近 10 场单目标、单武器成功战报，每项按有读数的场次平均。'}换珠前后共用同一招式、计时和命中路径。怪物愤怒只用于怒态加权。</p>
   <p>只比较孔位允许的单技能输出珠，保留复合珠和辅助珠。按估算增量展示最多三种不同技能的改法，每次只换一颗。未核对珠子库存，也未计算操作、走位和生存收益。估算值不等于战报中的实战输出。</p>
  </details></section>`
}
