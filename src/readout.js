// One set of path controls moves between the desktop and touch layouts.
// Read the computed path directly. The report tables may still be deferred.
const readoutUI=(()=>{
 const path=document.createElement('div')
 path.id='quickPath'
 path.innerHTML='<select id="quickMode" name="quickMode" aria-label="贯通路径方案"><option value="1">贯通择优</option><option value="0">固定命中</option><option value="2">锁翼穿头</option><option value="3">逐跳自定</option></select><button type="button" id="pathDetail" aria-controls="battle"><span class="longPath"></span><span class="shortPath"></span></button>'
 const picker=path.firstElementChild,detail=path.lastElementChild
 const label=document.querySelector('.heroLine>span')
 let affinityText=''
 function place(){
  const next=phoneSize.matches?$('mHZ'):$('strikeBtn')
  if(next&&path.nextElementSibling!==next)next.before(path)
 }
 function piercing(){return !!combo.k&&combo.k!=='spread'&&!combo.seq}
 function pathText(){
  const runs=[]
  for(const row of cur[mode].path){
   const last=runs.at(-1)
   if(last?.row===row)last.count++
   else runs.push({row,count:1})
  }
  return runs.map(({row,count})=>row[1]+(count>1?' ×'+count:'')).join(' → ')
 }
 function average(){
  return '综合 DPS '+fmt(webActions.mean())+' · 愤怒占比 '+rate+'%'
 }
 function refreshAverage(){
  if(!combo.sec)return
  const text=average()
  document.querySelector('#nowDps .estimateTag').textContent=text
  $('kitEstimate').textContent=$('battleEstimate').textContent=text+' · 仅供参考'
  const mobile=document.querySelector('#mReadout .mAverage')
  if(mobile)mobile.textContent=text
 }
 function sync(affinity){
  affinityText=affinity
  path.hidden=!piercing()
  const single=combo.num===1
  label.textContent=path.hidden||single||pathMode===0?'命中部位':'查看肉质'
  if(path.hidden)return
  const preset=picker.querySelector('[value="2"]')
  preset.textContent=combo.num===2?'双跳锁翼':'锁翼穿头'
  preset.hidden=preset.disabled=!keys.includes('锁翼刃')||single
  picker.value=String(single?0:pathMode===2&&preset.disabled?1:pathMode)
  picker.disabled=single
  const text=pathText()
  detail.firstElementChild.textContent=text
  detail.lastElementChild.textContent=text.replace(/锁翼刃 (双刃|单刃)(?= ×| →|$)/g,'锁翼刃')
  detail.title='贯通路径 · '+text
  detail.setAttribute('aria-label','查看贯通路径　'+text)
 }
 function syncDetails(){
  if(!piercing())return
  const routePicker=$('pathMode')
  if(!routePicker)return
  const single=combo.num===1
  routePicker.disabled=single
  routePicker.value=picker.value
  if(single){
   // A one-hit shot follows the selected part. Keep the multi-hit settings
   // intact for when the hunter increases the number of hits again.
   const hit=$('route').querySelector('tbody select')
   if(hit)hit.onchange=()=>{
    changeState(mode,+hit.value)
    $('route').querySelector('tbody select')?.focus({preventScroll:true})
   }
  }
  const preset=routePicker.querySelector('option[value="2"]')
  if(preset)preset.textContent=combo.num===2?'锁翼刃 ×2':'锁翼刃 → 头 → 锁翼刃'
 }
 picker.onchange=()=>{
  const chosen=Number(picker.value)
  routeMode(chosen)
  if(chosen===3)reportUI.open(2)
 }
 detail.onclick=()=>reportUI.open(2)
 // Let all controls keep their intrinsic width. If they cannot share a row,
 // place the navigation below the brand and actions without clipping labels.
 const header=document.querySelector('body>header'),nav=header.querySelector('nav')
 function fit(){
  if(phoneSize.matches)return
  const gap=parseFloat(getComputedStyle(header).columnGap)
  const needed=header.querySelector('.brand').offsetWidth+header.querySelector('.actions').offsetWidth+
   [...nav.children].reduce((sum,button)=>sum+button.offsetWidth,0)+
   Math.max(0,nav.childElementCount-1)*parseFloat(getComputedStyle(nav).columnGap)+gap*2
  header.classList.toggle('navBelow',needed>header.clientWidth-2)
 }
 const observer=new ResizeObserver(fit)
 for(const node of [header,nav,header.querySelector('.brand'),header.querySelector('.actions')])observer.observe(node)
 document.fonts?.addEventListener('loadingdone',fit)
 return {sync,syncDetails,place,piercing,pathText,average,refreshAverage,affinity:()=>affinityText}
})()
