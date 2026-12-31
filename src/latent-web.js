const latentUI=(()=>{
 const area=document.createElement('div')
 area.id='latentReport';area.className='section';area.hidden=true
 $('split').parentElement.after(area)
 function skill(){
  const el=$('latentWindow')
  if(!el)return
  const r=latentReport()
  el.textContent=r?r.window:''
 }
 function report(){
  const r=latentReport()
  area.hidden=!r
  if(!r)return
  area.innerHTML='<h2>力量解放 · 整场估算</h2><p>'+r.rule+'</p>'+
   '<div class="row"><label for="latentUptime">整场覆盖率 %</label><input id="latentUptime" type="number" inputmode="decimal" min="0" max="100" step="any" value="'+r.coverage+'"><button type="button" class="flat" id="latentAuto">自动</button></div>'+
   '<div class="row"><span>未发动 <b>'+fmt(r.off)+'</b></span><span>发动中 <b>'+fmt(r.on)+'</b></span></div>'+
   '<div class="row latentMean"><span>整场估算 '+r.unit+'</span><strong id="latentMean">'+fmt(r.mean)+'</strong></div>'+
   '<p id="latentNote">'+r.estimate+'</p>'
  const field=$('latentUptime')
  field.oninput=()=>{
   if(field.value===''||!field.validity.valid)return
   setLatentUptime(field.valueAsNumber);refresh();webActions.saveSoon()
  }
  field.onchange=()=>{field.value=latentReport().coverage}
  $('latentAuto').onclick=()=>{setLatentUptime(null);field.value=latentReport().coverage;refresh();webActions.saveSoon()}
 }
 function refresh(){
  if(area.hidden||$('reportTab0').hidden||!document.body.classList.contains('showReport'))return
  const r=latentReport()
  if(r)reportValues(r)
 }
 function reportValues(r){
  const values=area.querySelectorAll('b')
  values[0].textContent=fmt(r.off);values[1].textContent=fmt(r.on)
  $('latentMean').textContent=fmt(r.mean)
  $('latentNote').textContent=r.estimate
 }
 return {skill,report,refresh}
})()
