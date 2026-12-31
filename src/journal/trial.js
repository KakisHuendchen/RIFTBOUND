// SPDX-License-Identifier: GPL-3.0-or-later
const huntMetrics=(()=>{
 const tracks={
  counter:{name:'逆袭',skill:6,slot:4},
  evade:{name:'巧击',skill:7,slot:5},
  fury:{name:'海龙的涡雷',skill:14,slot:7,min:2},
  latent:{name:'力量解放',skill:23},
  burst:{name:'连击',skill:19},
  rage:{name:'怪物愤怒',skill:4}
 }
 function applicable(rows,sk){
  return rows.filter(({key})=>key==='rage'||(Object.hasOwn(tracks,key)&&key!=='burst'&&sk[tracks[key].skill]>=(tracks[key].min||1)))
 }
 function apply(rows,c,currentRate){
  let weight=currentRate
  for(const {key,coverage} of rows){
   const {skill,slot}=tracks[key]
   if(key==='rage')weight=Math.round(coverage*10)/10
   else if(key==='latent')c.latentUptime=coverage
   else if(slot!=null){
    c.boost[slot]=coverage
    if(c.triggers)delete c.triggers[skill]
   }
  }
  return weight
 }
 return {applicable,apply}
})()

// A trial owns a snapshot of the editor and local saves. Only an explicit load
// can change the editor. A late lazy-load must never apply to a different hunt.
function createJournalTrial({core,root,list,filters,button,select,h,pct,number,draw}){
 let builds=null,session=null,undo=null,readError=false
 const signature=()=>JSON.stringify(pack())
 const labelOf=({name,b})=>name.includes(types[b.w])?name:name+' · '+types[b.w]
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
   return `<div><small>${label}</small><div>${h(i?catalog[id][0]:forge.gearName(c,weapon))}${gems.length?'<small>'+h(gems.join(' · '))+'</small>':''}</div></div>`
  }).join('')
  return `<details class="jrGear"><summary>核对装备与装饰品</summary>${items}</details>`
 }
 function render(r){
  if(!session||session.id!==r.id)start(r)
  const s=session,entry=builds[s.choice],result=s.result
  const unavailable=r.targets.length!==1?'多目标战报无法拆分每头怪物的覆盖率。':!r.weapons.length?'这场没有识别到武器，无法匹配配装。':
    s.exact==null&&(!s.unknown||!s.variants.length)?'配装计算器暂不支持这个狩猎目标或个体。':''
  const head=`<div class="jrLine"><h3>代入配装试算</h3>${s.exact!=null&&r.weapons.length?select('scope','覆盖率取值',[['one','当前这场'],['ten','最近十场'],['all','全部历史']],filters.scope):''}</div>`
  if(unavailable)return `<section class="jrBlock jrTrial">${head}<p>${unavailable}</p></section>`
  const hint=entry?'':`<small>正在编辑的是${h(types[builds[0].b.w])}。${s.options.length?'请选':'请先导入或在配装工坊编辑'}这场使用的${h(r.weapons.join('或'))}配装。</small>`
  const changed=entry&&s.target!==''&&entry.b.target!==+s.target
  return `<section class="jrBlock jrTrial">${head}
   ${s.options.length?`<label>选择配装${select('loadout','选择配装',[['','请选择一套'+r.weapons.join(' / ')+'配装'],...s.options],s.choice)}</label>`:'<p>本机没有可选的同武器配装。</p>'}${hint}
   ${entry?gear(entry):''}
   ${readError?'<small>未能读取本机存档，仍可使用正在编辑的配装或配装码。</small>':''}
   <details class="jrCode" ${s.importError||!s.options.length?'open':''}><summary>用配装码或分享链接临时试算</summary>
    <small>官网与本机的「我的装备」分开保存。粘贴分享内容，只在本页使用。</small>
    <textarea rows="2" aria-label="配装码或分享链接" maxlength="150000" placeholder="粘贴配装码或分享链接"></textarea>
    ${button('trialImport','使用这套配装','',r.id)}${s.importError?'<small role="alert">'+h(s.importError)+'</small>':''}</details>
   ${s.unknown?`<label>试算个体${select('variant','试算个体',[['','请选择个体'],...s.variants],s.target)}</label><small>战报未识别个体。所选个体只用于这场试算，原记录仍为未知。</small>`:''}
   ${s.target!==''?`<p class="jrContext">${h(groups[+s.target][0])}${changed?' · 使用该目标的默认命中部位':''}${r.weapons.length>1?' · 多武器按整场覆盖率计算':''}</p>`:''}
   ${s.error?`<p class="jrTrialError" role="alert">${h(s.error)}</p>`:''}
   ${result?summary(result,entry,r.id):''}
   <div class="jrTools">
    ${result?button('loadTrial','载入配装工坊','accent',r.id):entry&&s.target!==''?button('apply',s.busy?'正在试算…':'代入并查看 DPS','accent',r.id):''}
    ${!result&&(!entry||s.choice==='0')?button('editGear','编辑当前'+h(types[builds[0].b.w])+'配装'):''}
   </div>
   <small>${result?'载入会替换当前编辑内容，可返回战报撤销。':'试算只在这里显示，不改当前编辑内容和已保存的配装。'}未测得的技能沿用配装设置。</small></section>`
 }
 function summary(result,entry,id){
  const {before,after,sec,move,parts,used,count}=result
  const unit=sec?'整场估算 DPS':'单轮伤害'
  return `<div class="jrResult" role="status">
   <strong>${h(labelOf(entry))}</strong>
   <div class="jrScores"><div><small>代入前 · ${unit}</small><b>${number(before)}</b></div>
   <span aria-hidden="true">→</span><div><small>代入后 · ${unit}</small><b>${number(after)}</b></div></div>
   <small>${h(move)} · ${sec?(result.hasTime?'':'示例 ')+sec+' 秒 / 轮':'未计时'} · 怒前 / 怒后　${h(parts.join(' / '))}</small>
   <details class="jrTime" ${sec?'':'open'}><summary>${sec?'调整每轮用时':'填写每轮用时，换算 DPS'}</summary>
    <small>填写上方招式完整打出一轮所需的秒数。</small>
    <div class="jrTools"><input type="number" inputmode="decimal" min="0.01" max="3600" step="any" required aria-label="每轮用时（秒）" placeholder="秒 / 轮" value="${sec||''}">
    ${button('trialTime','计算 DPS','',id)}</div></details>
   <p>${count===1?'本场代入':count+' 场按场平均'}　${used.map(x=>'<span>'+core.labels[x.key]+' '+pct(x.coverage)+(count>1?'（'+x.n+' 场）':'')+'</span>').join('　')}</p>
   <small>按怒前、怒后加权${result.latent?'，已计入力量解放覆盖率':''}。${used.every(x=>x.key==='rage')?'此次仅调整怪物愤怒占比。':''}上方个人 DPS 为实战记录。</small>
  </div>`
 }
 function change(k,value){
  if(!session||!['variant','loadout','scope'].includes(k))return false
  if(k==='scope')filters.scope=value
  session={...session,choice:k==='loadout'?value:session.choice,target:k==='variant'?value:session.target,result:null,error:'',busy:false,importError:''}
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
 async function action(act,id){
  if(act==='undo'){
   if(!undo||undo.after!==signature())throw Error('当前配装已修改，未覆盖你的编辑。')
   undo.rollback();undo=null;reset();draw();return
  }
  if(act==='editGear'){root.close();rift.open(0);return}
  const s=session,r=list().find(x=>x.id===id)
  if(!s||s.id!==id||!r||s.busy)return
  if(act==='loadTrial'){
   if(s.result)load(s.result,builds[s.choice].name)
   return
  }
  const timeInput=root.querySelector('.jrTime input')
  if(act==='trialTime'&&!timeInput?.reportValidity())return
  const seconds=act==='trialTime'?timeInput.valueAsNumber:undefined
  const raw=root.querySelector('.jrCode textarea')?.value
  const importing=act==='trialImport'
  s.busy=true;s.error='';s.importError='';s.result=null
  const active=root.querySelector('.jrTrial [data-do="'+act+'"]')
  if(active){active.disabled=true;active.textContent=importing?'正在导入…':'正在试算…'}
  try{
   if(importing){
    const b=await window.riftTrial.importBuild(raw)
    if(s!==session||!root.open)return
    if(!r.weapons.includes(types[b.w]))throw Error('这套是'+types[b.w]+'，请选择'+r.weapons.join('或')+'配装。')
    const name='临时导入 '+(++s.imports)
    const i=String(builds.push({name,b})-1)
    s.options.push([i,name+' · '+types[b.w]+' · '+forge.gearName(b.config,b.w)])
    s.choice=i;s.result=null
   }else{
    const entry=builds[s.choice]
    if(!entry||s.target===''||!s.variants.some(([i])=>i===s.target))return
    const weapon=types[entry.b.w],scope=s.exact==null?'one':filters.scope
    const matches=core.matching(list(),r,weapon,scope),averages=core.average(matches)
    let used=[],latent=false
    const result=await window.riftTrial(entry.b,+s.target,(sk,c,weight)=>{
     latent=!!sk[23]
     used=huntMetrics.applicable(averages,sk)
     return huntMetrics.apply(used,c,weight)
    },seconds)
    if(s!==session||!root.open)return
    if(used.length)s.result={...result,used,latent,count:matches.length}
    else s.error='没有能代入这套配装的实测值。仅支持怪物愤怒、逆袭、巧击、力量解放和海龙的涡雷。'
   }
  }catch(err){
   if(importing)s.importError=err.message||'无法识别这套配装。'
   else s.error='这套配装无法试算，请检查配装和招式设置，或刷新页面后重试。'
  }finally{s.busy=false}
  if(session!==s||!root.open)return
  draw()
  root.querySelector('.jrResult,.jrTrialError,.jrCode[open],.jrTrial .jrTools')?.scrollIntoView({block:'nearest'})
 }
 return {render,reset,change,action,undoButton}
}
