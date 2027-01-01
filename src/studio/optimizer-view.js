// Keep the live calculator and the saved equipment library read-only until
// the user explicitly applies a result from the matching snapshot.
const theory=(()=>{
 let job=null,accepted=null
 const labels=['不开火','猫火 ×1.35','火场怪力 5 ×1.30']
 const same=key=>JSON.stringify(pack())===key
 const active=j=>job===j&&dlg.open&&j.panel.isConnected
 function stop(j=job){
  if(!j||j!==job)return
  job=null;j.control.abort()
 }
 const restart=()=>'<button class="primary full" type="button" onclick="recommend()">重新计算</button>'
 function stale(){
  accepted=null;savedResults=[]
  modal('条件已变化','<p>已停止使用之前的结果。请按当前配装重新计算。</p>'+restart())
 }
 function results({list,regular,mechanical,armorCount},key){
  if(!same(key))return stale()
  const total=list.reduce((s,x)=>s+x.count,0)
  const intro='<div class="rbOptSummary"><span>'+esc(groups[target][0])+' · 愤怒 '+rate+'%</span><b>'+total.toLocaleString()+' 组</b></div>'+
   '<p>'+esc(combo.name)+' · '+regular+' 把常规武器、'+mechanical+' 套机械参数、'+armorCount+' 组防具骨架'+(config.transcend?.length?'（含当前极限强化组合）':'')+'。按综合单次伤害比较，沿用当前动作计时和弹种、瓶种。</p>'
  const cards=list.map((b,i)=>{
   const gear=b.c.gear.map((v,j)=>esc(j?armorUpgrade.name(b.c,v):forge.gearName(b.c)))
   const line=b.c.gear.map((v,k)=>'<p>'+gear[k]+'<br><small>'+b.c.gems[k].filter(x=>x>=0).map(x=>esc(catalog[x][0])).join('　')+'</small></p>').join('')
   return '<section class="section rbOptCard"><div class="row"><h2>'+labels[b.f]+'</h2><em>'+fmt(b.mean)+' / 轮</em></div>'+
    '<small>比较 '+b.count.toLocaleString()+' 组　怒前 '+fmt(b.value[0])+'　怒后 '+fmt(b.value[1])+(b.sec?'　DPS '+fmt(b.mean/b.sec):'')+'</small>'+
    '<p>'+gear.join(' · ')+(forge.current(b.c)?'<br><small>'+esc(forge.describe(w,b.c.art))+'</small>':'')+'</p>'+
    '<details><summary>孔位与技能</summary>'+line+'<p>'+b.sk.map((x,k)=>x?skills[k]+x:'').filter(Boolean).join(' · ')+'</p></details>'+
    '<button type="button" class="primary full" onclick="takeBest('+i+')">应用这套配装</button></section>'
  }).join('')
  modal('理论优选 · '+types[w],intro+cards+'<p>仅比较所列候选与当前配装。机械候选默认三攻、三同属性，沿用工坊已选的巨戟技能。未穷举随机护石、复原词条和防具排列，未计特殊追加伤害。开火禁用无伤，猫火与火场怪力不叠加。</p>')
  dlg.scrollTop=0
  accepted=key;savedResults=list
  dlg.querySelector('button')?.focus({preventScroll:true})
 }
 function apply(i){
  const b=savedResults[i]
  if(!b||!accepted||!dlg.querySelector('.rbOptCard')||!dlg.open)return
  if(!same(accepted))return stale()
  accepted=null
  work[w]=clone(b.c);fireMode=b.f;dlg.close();loadGear();toast('已应用 · 可在配装方案中保存')
 }
 async function start(){
  stop();accepted=null;savedResults=[]
  const build=pack(),key=JSON.stringify(build)
  modal('理论优选 · '+types[w],'<section class="rbOptBusy"><small>'+esc(groups[target][0])+' · 愤怒 '+rate+'%</small>'+
   '<h3 role="status">正在准备候选配装…</h3><progress aria-label="搜索进度" max="100"></progress>'+
   '<div class="row"><span>当前配装保持不变</span><b></b></div><button type="button" class="full">取消计算</button></section>')
  dlg.scrollTop=0
  const panel=dlg.querySelector('.rbOptBusy'),control=new AbortController()
  const j=job={panel,control}
  const options={signal:control.signal}
  const cancel=()=>{if(active(j)){stop(j);dlg.close()}}
  const close=()=>{if(!dlg.open)stop(j)}
  dlg.addEventListener('close',close,options)
  dlg.addEventListener('cancel',()=>stop(j),options)
  window.addEventListener('pagehide',cancel,options)
  panel.querySelector('button').onclick=cancel
  panel.querySelector('button').focus({preventScroll:true})
  function update({done,total,f,count}){
   if(!active(j)){stop(j);return}
   const title='正在计算 · '+labels[f]
   const heading=panel.querySelector('h3')
   if(heading.textContent!==title)heading.textContent=title
   const pct=Math.min(99,Math.floor(100*done/total))
   panel.querySelector('progress').value=pct
   panel.querySelector('span').textContent='已比较 '+count.toLocaleString()+' 组'
   panel.querySelector('b').textContent=pct+'%'
  }
  try{
   const engine=await loadStudio()
   if(!active(j))return
   const data=await engine.optimize(build,control.signal,update)
   if(active(j))results(data,key)
  }catch(e){
   if(active(j))modal('未完成优选','<p role="alert">本次计算未完成，当前配装没有改变。请检查配装后重试。</p>'+restart())
  }finally{stop(j)}
 }
 return {start,apply}
})()
