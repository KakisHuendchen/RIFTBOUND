function editArmor(i){
 const kind=gearType(i),options=ind(catalog,v=>v[1]===kind).map(([v,k])=>[k,v[0]])
 const jewels=ind(catalog,v=>v[1]==='防具珠'&&v[2]>0)
 const drafts=new Map()
 let id=config.gear[i],draft
 modal('选择'+kind+'部防具',
  field('搜索名称','<input id="find" type="search" placeholder="输入装备名称" autocomplete="off">')+
  field('装备','<select id="choice">'+opt(options,id)+'</select>')+'<div id="sub"></div>',()=>{
   if(!draft)return false
   armorUpgrade.replace(config,i,id,draft.on)
   config.gems[i]=[0,1,2].map(j=>$('gem'+j)?val('gem'+j):-1)
   loadGear()
  })
 dlg.querySelector('form').classList.add('armorEditor')
 function sockets(v){
  return v.slice(2,5).map(n=>'<span class="'+(n?'':'absent')+'">'+(n||'–')+'</span>').join('')
 }
 function warn(){
  const v=armorUpgrade.row(id,draft.on)
  const lost=draft.gems.filter((g,j)=>g>=0&&catalog[g][2]>v[j+2])
  $('armorNotice').textContent=lost.length?'应用后将卸下孔位不符的'+lost.map(g=>catalog[g][0]).join('、')+'。':''
 }
 function renderGems(){
  const v=armorUpgrade.row(id,draft.on)
  $('armorGems').innerHTML=v.slice(2,5).map((size,j)=>{
   if(!size)return ''
   const list=jewels.filter(([g])=>g[2]<=size).map(([g,k])=>[k,g[0]])
   return field('孔位 '+(j+1)+'　等级 '+size,'<select id="gem'+j+'">'+opt([[-1,'不镶嵌'],...list],draft.gems[j])+'</select>')
  }).join('')||'<small>无装饰品孔位</small>'
  for(let j=0;j<3;j++)if($('gem'+j))$('gem'+j).onchange=()=>{draft.gems[j]=val('gem'+j);warn()}
  warn()
 }
 function select(){
  id=val('choice')
  if(!drafts.has(id))drafts.set(id,{on:armorUpgrade.has(config,id),gems:config.gems[i].slice()})
  draft=drafts.get(id)
  const base=catalog[id],rank=rarity[id],next=armorUpgrade.row(id,true)
  const label=v=>v.slice(2,5).map(n=>n||'空').join('、')
  const control=armorUpgrade.can(id)?
   '<label class="armorToggle"><input type="checkbox" id="transcend" aria-describedby="armorHint"'+(draft.on?' checked':'')+'>'+
    '<strong>极限强化</strong><span class="armorFlow" aria-hidden="true"><span>'+sockets(base)+'</span> → <span>'+sockets(next)+'</span></span></label>'+
    '<span id="armorHint">基础孔位 '+label(base)+'，强化后 '+label(next)+'</span>':
   rank>=7?'<small>极限强化仅提高防御上限，孔位不变。</small>':''
  const effects=(base[11]||'无固定技能').split(' ').map(x=>'<span>'+esc(x)+'</span>').join(' ')
  $('sub').innerHTML='<p class="armorSkills"><b>RARE '+rank+'</b>'+effects+'</p>'+control+
   '<div id="armorGems"></div><div id="armorNotice" role="status"></div>'
  const toggle=$('transcend')
  if(toggle)toggle.onchange=()=>{draft.on=toggle.checked;renderGems()}
  renderGems()
 }
 $('find').oninput=e=>{
  const term=e.target.value.trim()
  const matches=options.filter(([key])=>armorUpgrade.matches(key,term))
  $('choice').innerHTML=opt(matches,id)
  dlg.querySelector('.primary').disabled=!matches.length
  if(matches.length)select()
  else{draft=null;$('sub').innerHTML='<p>没有匹配的装备</p>'}
 }
 $('choice').onchange=select
 select()
}
