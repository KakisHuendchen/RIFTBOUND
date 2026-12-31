const portraits=(()=>{
 const ids=ICON_MAP
 const english=Object.fromEntries([...modelList.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)/g)].map(m=>m.slice(1)))
 english['训练木桩']='Training Dummy Barrel Puncher 木桩'
 const button=$('selectHunt')
 function logo(name,tier=''){
  if(name==='训练木桩')return '<i class="huntLogo trainingIcon" aria-hidden="true"><svg viewBox="0 0 48 48"><g fill="none" stroke="currentColor" stroke-width="3"><circle cx="24" cy="23" r="17"/><circle cx="24" cy="23" r="10"/><circle cx="24" cy="23" r="3" fill="currentColor"/><path d="M16 39l-4 6m20-6 4 6M9 13L5 3l12 4m14 0 12-4-4 10"/></g></svg></i>'
  let n=ids[name],rim=tier==='历战王'?' king':tier==='历战'?' tempered':''
  return n?'<i class="huntLogo'+rim+'" aria-hidden="true">'+esc(name.slice(0,1))+'</i>':''
 }
 function show(name){
  button.innerHTML=logo(name,groups[target][0].split(' / ')[1])+'<b>'+esc(name)+'</b>'
 }
 function table(){
  for(let cell of dlg.querySelectorAll('tbody td:first-child'))cell.insertAdjacentHTML('afterbegin',logo(cell.textContent.trim()))
 }
 button.onclick=()=>{
  plates.loadPreviews()
  const cards=names.map((n,i)=>'<button type="button" data-hunt="'+i+'" aria-pressed="'+(n===base(target))+'" title="'+esc(english[n]||n)+'">'+logo(n)+'<b>'+esc(n)+'</b></button>')
  cards.unshift(cards.pop())
  modal('选择狩猎目标','<div class="hunts"><input id="huntQuery" type="search" placeholder="输入中文名或英文名" aria-label="搜索怪物" autocomplete="off"><div class="huntGrid">'+cards.join('')+'</div><div class="row"><small role="status" id="huntCount"></small></div></div>')
  const input=$('huntQuery'),items=Array.from(dlg.querySelectorAll('[data-hunt]'))
  function normalize(str){return str.toLowerCase().replace(/[\s-]+/g,'')}
  function choose(i){
   dlg.close()
   if(names[i]===base(target))return
   $('monster').value=i
   $('monster').dispatchEvent(new Event('change',{bubbles:true}))
  }
  items.forEach((el,i)=>el.onclick=()=>choose(+el.dataset.hunt))
  input.oninput=()=>{
   let term=normalize(input.value),count=0
   items.forEach((el,i)=>{
    el.hidden=!normalize(names[+el.dataset.hunt]+' '+(english[names[+el.dataset.hunt]]||'')).includes(term)
    if(!el.hidden)count++
   })
   $('huntCount').textContent=count?count+' 个目标':'未找到匹配的怪物'
  }
  input.oninput()
  input.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing){
    e.preventDefault()
    const found=items.filter(el=>!el.hidden)
    if(found.length)choose(+found[0].dataset.hunt)
   }
  }
  if(matchMedia('(pointer:fine)').matches)input.focus()
 }
 return {logo,show,table}
})()
