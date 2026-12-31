const statusUI=(()=>{
 const entry=document.createElement('button'),zoneLink=document.createElement('button')
 for(const b of [entry,zoneLink]){
  b.type='button';b.className='statusEntry';b.hidden=true
  b.onclick=()=>{
   reportUI.open(3)
   const scroller=$('reportScroll')
   scroller.scrollTop+=root.getBoundingClientRect().top-scroller.getBoundingClientRect().top-6
  }
 }
 entry.textContent='异常与眩晕　·　查看怪物信息'
 $('reportTab0').querySelector('.estimateDetail').after(entry)
 $('reportTab1').querySelector('.values').before(zoneLink)
 const root=document.createElement('div')
 root.id='abnormalReport'
 $('hpPanel').after(root)
 const htmlRows=items=>items.map(([name,v,note])=>'<div class="ailRow"><span>'+esc(name)+'</span><strong>'+esc(v)+'</strong>'+(note?'<small>'+esc(note)+'</small>':'')+'</div>').join('')
 const field=(k,title,v,max,min=0)=>'<label>'+title+'<input type="number" inputmode="'+(k==='blast'?'numeric':'decimal')+'" data-ail="'+k+'" min="'+min+'" max="'+max+'" step="'+(k==='blast'?'1':'any')+'" value="'+v+'"></label>'
 function draw(tab){
  entry.hidden=zoneLink.hidden=root.hidden=training()
  if(training())return
  if(tab===1)zoneLink.textContent='眩晕补正　'+zone.map((z,m)=>(m?'怒后 ':'怒前 ')+ailments.ratio(ailments.zoneKO(z,m))).join('　/　')
  if(tab!==3)return
  const trial=ailments.bonus()
  const table=ailments.defenses().map(d=>'<div class="ailLine"><b>'+esc(d.label)+'</b><strong>'+d.first+'</strong><span>'+d.gain+'</span><span>'+d.limit+'</span>'+(d.note?'<small>'+esc(d.note)+'</small>':'')+'</div>').join('')
  root.innerHTML='<div class="section"><h2>异常耐性</h2><p>'+ailments.desc+'</p><div class="ailLine ailHead"><span>状态</span><span>首次阈值</span><span>增量</span><span>上限</span></div>'+table+'</div>'+
   '<div class="section"><h2>当前招式 · '+(mode?'怒后':'怒前')+'</h2><p>'+esc(combo.name)+'。'+ailments.caveat+'</p>'+htmlRows(ailments.buildup())+'</div>'+
   (trial?'<div class="section"><h2>毒与爆破 · 单独试算</h2><p>填写实测或假设的中毒累计秒数和爆破次数。按基础伤害折算，结果仅在本次试算使用。</p><div class="ailFields">'+field('seconds','狩猎时长 / 秒',trial.seconds,36000,1)+(trial.allowPoison?field('poison','中毒时长 / 秒',trial.poison,trial.seconds):'')+(trial.allowBlast?field('blast','爆破次数',trial.blast,999):'')+'</div><output aria-live="polite"></output></div>':'')+
   '<div class="ailSources">资料　<a href="https://mhwilds.kiranico.com/data/monsters/'+encodeURIComponent(groups[target][7])+'" target="_blank" rel="noopener noreferrer">Kiranico 基础耐性</a>　<a href="https://kuroyonhon.com/mhwilds/monster/'+Number(groups[target][6])+'.php" target="_blank" rel="noopener noreferrer">部位肉质</a></div>'
  if(trial)update(trial)
 }
 function update(t){
  root.querySelector('output').textContent='异常伤害 '+t.damage+'　/　'+t.dps+' DPS'
  const poison=root.querySelector('[data-ail=poison]')
  if(poison)poison.max=t.seconds
 }
 root.addEventListener('input',e=>{
  const k=e.target.dataset.ail
  // Do not truncate previously recorded poison seconds on an intermediate
  // keystroke while replacing a multi-digit hunt length.
  if(!k||k==='seconds'||e.target.value==='')return
  ailments.set(k,Number(e.target.value))
  update(ailments.bonus())
 })
 root.addEventListener('change',e=>{
  const k=e.target.dataset.ail
  if(!k)return
  ailments.set(k,Number(e.target.value))
  const t=ailments.bonus()
  for(const input of root.querySelectorAll('input'))input.value=t[input.dataset.ail]
  update(t)
 })
 return {draw}
})()
