// SPDX-License-Identifier: GPL-3.0-or-later
// A trial owns a snapshot of the editor and local saves. Only an explicit load
// can change the editor. A late lazy-load must never apply to a different hunt.
function createJournalTrial({core,root,list,filters,button,select,h,pct,number,draw}){
 let builds=null,session=null,undo=null,readError=false
 // Undo may restore a different weapon and its saved targeting choices.
 const signature=()=>JSON.stringify([pack(),work,[...shotRoutes]])
 const labelOf=({name,b})=>name.includes(types[b.w])?name:name+' · '+types[b.w]
 function cancel(){
  if(!session)return
  session.busy=null
  if(session.advice?.busy)session.advice=null
 }
 function control(act,text,style,id){
  const busy=session?.busy
  if(!busy)return button(act,text,style,id)
  if(busy.act===act)return button('cancelTrial',busy.importing?'取消导入':'取消试算',style+' jrCancel',id)
  return button(act,text,style,id).replace('<button ','<button disabled title="请先等待处理完成或取消" ')
 }
 const waiting=s=>s.busy?.importing?'正在读取配装码…':'正在按战报试算…'
 function reset(){
  builds=null;session=null;filters.scope='one'
 }
 function snapshot(){
  const current=pack()
  builds=[{name:'正在编辑',b:current}]
  readError=!webActions.refreshLibrary()
  if(readError)return
  for(const row of libraryData){
   const b=row?.b||row?.data
   try{restore(b,true)}catch{continue}
   builds.push({name:String(row.name||'未命名配装').slice(0,54),b})
  }
 }
 function start(r){
  if(!builds)snapshot()
  const sameWeapon=entry=>r.weapons.includes(types[entry.b.w])
  const options=builds.flatMap((entry,i)=>sameWeapon(entry)?[[String(i),labelOf(entry)+' · '+forge.gearName(entry.b.config,entry.b.w)]]:[])
  const single=r.targets.length===1
  const variants=single?groups.slice(0,trainingStart).flatMap(([name],i)=>core.species(name)===core.species(r.targets[0])?[[String(i),name]]:[]):[]
  const exact=variants.find(([,name])=>name===r.targets[0])?.[0]
  const unknown=single&&r.targets[0].endsWith(' / 未知')
  filters.scope='one'
  session={id:r.id,imports:0,options,variants,exact,unknown,target:exact??'',choice:sameWeapon(builds[0])?'0':''}
 }
 function gear(entry){
  const {config:c,w:weapon}=entry.b
  const items=c.gear.map((id,i)=>{
   const gems=c.gems[i].filter(n=>n>=0).map(n=>catalog[n][0])
   const label=['主武器','头部','胸部','手部','腰部','腿部','护石'][i]
   return `<div><small>${label}</small><div>${h(i?armorUpgrade.name(c,id):forge.gearName(c,weapon))}${gems.length?'<small>'+h(gems.join(' · '))+'</small>':''}</div></div>`
  }).join('')
  return `<details class="jrGear"><summary>核对装备与装饰品</summary>${items}</details>`
 }
 // The shortcut is a view of the same trial as the full form. Only the
 // separate "loadTrial" action can replace the editor's current build.
 function shortcutFor(r,s,entry,changed){
  const scope=filters.scope==='one'?'本场':filters.scope==='ten'?'近十场':'全部历史'
  const context=entry?h(labelOf(entry)):h(r.weapons.join(' / '))+'配装'
  const {result}=s
  let heading=context,note=changed?'切换到战报目标，按默认部位试算。':
    r.weapons.length>1?'多武器按整场覆盖率试算，保留原配装。':'代入实测覆盖率，保留原配装。'
  let action=scope==='本场'?'用这场狩猎试算配装':'用'+scope+'试算配装'
  if(result){
   const {before,after,sec,count}=result
   heading='<span>代入前 '+number(before)+'</span> → <b>代入后 '+number(after)+'</b>'
   note=[sec?'整场估算 DPS':'单轮伤害',context,scope==='本场'?'本场':count+' 场平均',
    sec&&!result.hasTime?'示例用时':'',result.mixed?'含多武器整场数据':'',result.latent?'含力量解放覆盖率':''].filter(Boolean).join(' · ')
   action=sec?'查看试算明细':'填写用时，换算 DPS'
  }else if(!entry){
   note=s.options.length?'选择这场使用的武器配装。':'暂无同武器配装，可使用配装码或分享链接。'
   action=s.options.length?'选择配装试算':'导入配装试算'
  }else if(s.target===''){
   note='未识别怪物个体，请先确认。'
   action='选择个体试算'
  }else if(s.error||s.importError){
   note=h(s.error||s.importError)
   action='调整试算设置'
  }
  if(s.busy)note=waiting(s)+' 完成或取消后可查看建议。'
  return `<div class="jrQuick${result?' hasResult':''}"><div><strong>${heading}</strong><small>${note}</small></div>
   <div class="jrQuickActions">${control('quickTrial',action,'accent',r.id)}
    ${entry&&s.target!==''?control('advise','配装建议','jrAdviceLink',r.id):''}</div></div>`
 }
 function reveal(selector){
  const field=root.querySelector(selector)
  if(!field)return
  const details=field.closest('details')
  if(details)details.open=true
  if(field.matches('.jrResult'))field.tabIndex=-1
  field.focus({preventScroll:true})
  field.scrollIntoView({block:'center'})
 }
 function render(r){
  if(!session||session.id!==r.id)start(r)
  const s=session,entry=builds[s.choice],result=s.result
  if(s.advice&&entry)return {advice:renderHuntAdvice({s,r,entry,button,h,pct,number,label:labelOf(entry)})}
  const unavailable=r.targets.length!==1?'多目标战报无法拆分每头怪物的覆盖率。':!r.weapons.length?'这场没有识别到武器，无法匹配配装。':
    s.exact==null&&(!s.unknown||!s.variants.length)?'配装计算器暂不支持这个狩猎目标或个体。':''
  const grouped=s.exact!=null&&entry
  const sample=grouped&&filters.scope!=='one'?core.matching(list(),r,types[entry.b.w],filters.scope==='all'?'all':'ten'):[]
  const mixed=sample.filter(x=>x.weapons.length>1).length
  const basis=grouped&&filters.scope!=='one'
   ?`<small class="jrSample">同个体 · ${h(types[entry.b.w])} · 匹配 ${sample.length} 场${mixed?'，含 '+mixed+' 场多武器整场读数':'，均为单武器'}。每项按有读数的场次平均。</small>`:''
  const head=`<div class="jrLine"><h3>代入配装试算</h3>${s.exact!=null&&r.weapons.length?select('scope','覆盖率取值',[['one','当前这场'],['ten','近十场 · 含多武器'],['all','全部 · 含多武器']],filters.scope):''}</div>`
  if(unavailable)return {shortcut:'',panel:`<section class="jrBlock jrTrial">${head}<p>${unavailable}</p></section>`}
  const hint=entry?'':`<small>正在编辑的是${h(types[builds[0].b.w])}。${s.options.length?'请选':'请先导入或在配装工坊编辑'}这场使用的${h(r.weapons.join('或'))}配装。</small>`
  const changed=entry&&s.target!==''&&entry.b.target!==+s.target
  const panel=`<section class="jrBlock jrTrial">${head}${basis}
   ${s.options.length?`<label>选择配装${select('loadout','选择配装',[['','请选择一套'+r.weapons.join(' / ')+'配装'],...s.options],s.choice)}</label>`:'<p>本机没有可选的同武器配装。</p>'}${hint}
   ${entry?gear(entry):''}
   ${readError?'<small>未能读取本机存档，仍可使用正在编辑的配装或配装码。</small>':''}
   <details class="jrCode" ${s.busy?.importing||s.codeDraft||s.importError||!s.options.length?'open':''}><summary>用配装码或分享链接临时试算</summary>
    <small>官网与本机的「我的装备」分开保存。粘贴分享内容，只在本页使用。</small>
    <textarea rows="2" aria-label="配装码或分享链接" maxlength="150000" placeholder="粘贴配装码或分享链接" ${s.busy?'readonly':''}>${h(s.codeDraft||'')}</textarea>
    ${control('trialImport','使用这套配装','',r.id)}${s.importError?'<small role="alert">'+h(s.importError)+'</small>':''}</details>
   ${s.unknown?`<label>试算个体${select('variant','试算个体',[['','请选择个体'],...s.variants],s.target)}</label><small>战报未识别个体。所选个体只用于这场试算，原记录仍为未知。</small>`:''}
   ${s.target!==''?`<p class="jrContext">${h(groups[+s.target][0])}${changed?' · 使用该目标的默认命中部位':''}${r.weapons.length>1?' · 多武器按整场覆盖率计算':''}</p>`:''}
   ${s.error?`<p class="jrTrialError" role="alert">${h(s.error)}</p>`:''}
   ${s.busy?'<div class="jrTrialPending"><progress aria-label="'+waiting(s)+'"></progress><span>'+waiting(s)+' 完成或取消后可继续操作。</span></div>':''}
   ${result?summary(result,entry,r.id):''}
   <div class="jrTools">
    ${result?control('loadTrial','载入配装工坊','accent',r.id):entry&&s.target!==''?control('apply','代入并查看 DPS','accent',r.id):''}
    ${entry&&s.target!==''?control('adviceDetail','查看配装建议','',r.id):''}
    ${!result&&(!entry||s.choice==='0')?control('editGear','编辑当前'+h(types[builds[0].b.w])+'配装',''):''}
   </div>
   <small>${result?'载入会替换当前编辑内容，可返回战报撤销。':'试算只在这里显示，不改当前编辑内容和已保存的配装。'}未测得的技能沿用配装设置。</small></section>`
  return {shortcut:shortcutFor(r,s,entry,changed),panel}
 }
 function summary(result,entry,id){
  const {before,after,sec,move,used,count}=result
  const unit=sec?'整场估算 DPS':'单轮伤害'
  return `<div class="jrResult" role="status">
   <strong>${h(labelOf(entry))}</strong>
   <div class="jrScores"><div><small>代入前 · ${unit}</small><b>${number(before)}</b></div>
   <span aria-hidden="true">→</span><div><small>代入后 · ${unit}</small><b>${number(after)}</b></div></div>
   <small>${h(move)} · ${sec?(result.hasTime?'':'示例 ')+sec+' 秒 / 轮':'未计时'} · 命中路径　${h(huntAdvice.pathLabel(result))}</small>
   <details class="jrTime" ${sec&&session.busy?.act!=='trialTime'?'':'open'}><summary>${sec?'调整每轮用时':'填写每轮用时，换算 DPS'}</summary>
    <small>填写上方招式完整打出一轮所需的秒数。</small>
    <div class="jrTools"><input type="number" inputmode="decimal" min="0.01" max="3600" step="any" required aria-label="每轮用时（秒）" placeholder="秒 / 轮" ${session.busy?'readonly':''} value="${session.busy?.seconds||sec||''}">
    ${control('trialTime','计算 DPS','',id)}</div></details>
   <p>${filters.scope==='one'?'本场代入':count+' 场按场平均'}　${used.map(x=>'<span>'+core.labels[x.key]+' '+pct(x.coverage)+(count>1?'（'+x.n+' 场）':'')+'</span>').join('　')}</p>
   <small>按怒前、怒后加权。${result.latent?'整场估算包含力量解放覆盖率，首页综合值使用当前发动状态。':''}${used.every(x=>x.key==='rage')?'此次仅调整怪物愤怒占比。':''}${result.mixed?'多武器记录按整场计算。':''}上方个人 DPS 为实战记录。</small>
  </div>`
 }
 function change(k,value){
  if(!session||!['variant','loadout','scope'].includes(k))return false
  if(k==='scope')filters.scope=value
  session={...session,choice:k==='loadout'?value:session.choice,target:k==='variant'?value:session.target,result:null,error:'',busy:null,advice:null,importError:'',codeDraft:''}
  return true
 }
 function undoButton(){
  if(undo&&undo.after!==signature())undo=null
  return undo?`<div class="jrLine jrUndo"><span>已载入试算配装 · ${h(undo.name)}</span>${button('undo','撤销代入')}</div>`:''
 }
 function load(result,name){
  const b=result.build,prior=pack(),old=work[b.w],paths=[...shotRoutes],lastMode=lastBattleMode
  function rollback(){
   work[b.w]=old;restore(prior);lastBattleMode=lastMode
   shotRoutes.clear();for(const [key,value] of paths)shotRoutes.set(key,value)
  }
  try{restore(b,true);restore(b)}
  catch{rollback();throw Error('无法载入这套配装，已恢复原设置。')}
  undo={rollback,name,after:signature()}
  root.close();rift.open(0)
 }
 // Compare the displayed strings, including the rounded gain. A new option
 // may use the same slot or replace the same jewel as the previous one.
 function adviceValues(){
  return new Map([...root.querySelectorAll('.jaHero [data-ja]')].map(el=>[el.dataset.ja,el.textContent]))
 }
 function markChanged(previous){
  for(const el of root.querySelectorAll('.jaHero [data-ja]')){
   const key=el.dataset.ja
   if(previous.has(key)&&previous.get(key)!==el.textContent)el.classList.add('jaChanged')
  }
 }
 async function advise(s,r,entry,scope){
  const switching=!!scope
  const previous=switching?adviceValues():null
  const available=huntAdvice.recent(list(),r,types[entry.b.w])
  if(!scope)scope=available.length?'recent':'one'
  const records=scope==='one'?[r]:available
  const a={scope,count:records.length,recentCount:available.length,canGroup:s.exact!=null,mixed:scope==='one'&&r.weapons.length>1,busy:true,pick:0}
  s.advice=a
  const active=()=>s===session&&s.advice===a&&root.open
  draw();root.scrollTop=0
  const focus=()=>root.querySelector(switching?'.jaScope [aria-pressed="true"]':'.jrAdvice h2')?.focus({preventScroll:true})
  focus()
  try{
   await huntAdvice.painted()
   if(!active())return
   if(records.length){
    const averages=await averageRecords(records,active)
    if(!active())return
    const result=await huntAdvice.calculate({build:entry.b,targetId:+s.target,averages,
     seconds:s.result?.hasTime?s.result.sec:undefined,active})
    if(!active())return
    Object.assign(a,result)
   }else a.empty=true
  }catch{
   a.error='未能完成试算，请返回战报核对配装和招式。'
  }
  if(!active())return
  const focused=document.activeElement
  const action=focused?.dataset?.do
  a.busy=false;draw()
  if(previous)markChanged(previous)
  else root.querySelector('.jaBody')?.classList.add('jrResultIn')
  if(focused?.isConnected&&focused.closest('.jrNav,.jrTop'))return
  if(['adviceBack','adviceOne','adviceRecent'].includes(action)){
   root.querySelector('[data-do="'+action+'"]')?.focus({preventScroll:true})
  }else focus()
 }
 async function averageRecords(records,active){
  const step=huntAdvice.slices(active),sums=new Map()
  for(const r of records){
   if(!await step())return null
   core.sumCoverage(sums,r)
  }
  return core.finishCoverage(sums)
 }
 async function action(act,id,choiceIndex){
  if(act==='undo'){
   if(!undo||undo.after!==signature())throw Error('当前配装已修改，未覆盖你的编辑。')
   undo.rollback();undo=null;reset();draw();return
  }
  if(act==='editGear'){root.close();rift.open(0);return}
  const s=session
  if(!s||s.id!==id)return
  if(act==='cancelTrial'){
   const origin=s.busy?.act
   if(origin){cancel();draw();reveal('[data-do="'+origin+'"]')}
   return
  }
  if(s.busy)return
  if(act==='adviceBack'){
   s.advice=null;draw()
   root.querySelector('.jrScroll')?.scrollTo(s.historyX,s.historyY)
   reveal('[data-do="'+s.adviceOrigin+'"]');return
  }
  const r=list().find(x=>x.id===id)
  if(!r)return
  if(['advise','adviceDetail','adviceOne','adviceRecent'].includes(act)){
   if(!builds[s.choice]||s.target==='')return
   const scope={adviceOne:'one',adviceRecent:'recent'}[act]
   if(!scope){
    const history=root.querySelector('.jrScroll')
    s.historyX=history?.scrollLeft||0;s.historyY=history?.scrollTop||0
    s.adviceOrigin=act
   }
   return advise(s,r,builds[s.choice],scope)
  }
  if(act==='adviceTry'){
   const choice=s.advice?.options?.[s.advice.pick]
   if(choice)load(choice.result,builds[s.choice].name+' · '+catalog[choice.id][0])
   return
  }
  if(act==='advicePick'){
   const i=Number(choiceIndex)
   if(s.advice?.options?.[i]){
    const previous=adviceValues()
    s.advice.pick=i;draw()
    markChanged(previous)
    root.querySelector('.jrSuggestions [aria-pressed="true"]')?.focus({preventScroll:true})
   }
   return
  }
  const quick=act==='quickTrial'
  if(quick){
   if(s.result)return reveal(s.result.sec?'.jrResult':'.jrTime input')
   if(!builds[s.choice])return reveal(s.options.length?'[data-key="loadout"]':'.jrCode textarea')
   if(s.target==='')return reveal('[data-key="variant"]')
   if(s.importError)return reveal('.jrCode textarea')
   if(s.error)return reveal('[data-key="loadout"]')
  }
  if(act==='loadTrial'){
   if(s.result)load(s.result,builds[s.choice].name)
   return
  }
  const timeInput=root.querySelector('.jrTime input')
  if(act==='trialTime'&&!timeInput?.reportValidity())return
  const seconds=act==='trialTime'?timeInput.valueAsNumber:undefined
  const raw=root.querySelector('.jrCode textarea')?.value
  const importing=act==='trialImport'
  const job={act,seconds,importing}
  const active=()=>s===session&&s.busy===job&&root.open
  s.busy=job;s.error='';s.importError=''
  if(importing)s.codeDraft=raw
  draw()
  const stop=root.querySelector('[data-do="cancelTrial"]')
  stop?.focus({preventScroll:true})
  stop?.scrollIntoView({block:'nearest'})
  try{
   await huntAdvice.painted()
   if(!active())return
   if(importing){
    const b=await window.riftTrial.importBuild(raw)
    if(!active())return
    if(!r.weapons.includes(types[b.w]))throw Error('这套是'+types[b.w]+'，请选择'+r.weapons.join('或')+'配装。')
    const name='临时导入 '+(++s.imports)
    const i=String(builds.push({name,b})-1)
    s.options.push([i,name+' · '+types[b.w]+' · '+forge.gearName(b.config,b.w)])
    s.choice=i;s.result=null;s.codeDraft=''
   }else{
    const entry=builds[s.choice]
    if(!entry||s.target===''||!s.variants.some(([i])=>i===s.target))throw Error()
    const weapon=types[entry.b.w],scope=s.exact==null?'one':filters.scope
    const matches=core.matching(list(),r,weapon,scope),averages=await averageRecords(matches,active)
    if(!active())return
    let used=[],latent=false
    const result=await window.riftTrial(entry.b,+s.target,(sk,c,weight)=>{
     latent=!!sk[23]
     used=huntMetrics.applicable(averages,sk)
     return huntMetrics.apply(used,c,weight)
    },seconds)
    if(!active())return
    if(used.length)s.result={...result,used,latent,count:matches.length,mixed:matches.some(x=>x.weapons.length>1)}
    else s.error='没有能代入这套配装的实测值。仅支持怪物愤怒、逆袭、巧击、力量解放和海龙的涡雷。'
   }
  }catch(err){
   if(!active())return
   if(importing)s.importError=err.message||'无法识别这套配装。'
   else s.error='这套配装无法试算，请检查配装和招式设置，或刷新页面后重试。'
  }
  if(!active())return
  const focused=document.activeElement
  s.busy=null
  draw()
  if(!importing&&s.result&&!s.error){
   root.querySelector(quick?'.jrQuick.hasResult strong':'.jrScores')?.classList.add('jrResultIn')
  }
  if(focused?.isConnected&&focused.closest('.jrNav,.jrTop'))return
  if(quick){
   const trigger=root.querySelector('[data-do="quickTrial"]')
   if(trigger){
    trigger.focus({preventScroll:true})
    trigger.closest('.jrQuick').scrollIntoView({block:'nearest'})
   }
   return
  }
  const destination=importing?(s.importError?'.jrCode textarea':'[data-key="loadout"]'):s.error?'[data-key="loadout"]':s.result?'.jrResult':'.jrTrialError'
  const field=root.querySelector(destination)
  if(field){
   if(field.matches('.jrResult,.jrTrialError'))field.tabIndex=-1
   field.focus({preventScroll:true})
   field.scrollIntoView({block:'nearest'})
  }
 }
 return {render,reset,cancel,change,action,undoButton}
}
