// SPDX-License-Identifier: GPL-3.0-or-later
const huntUI=(()=>{
 const core=archiveCore,backup=journalBackup
 const link=archiveLink.host||archiveLink.cloud?archiveLink:backup.localJournal()
 const root=document.createElement('dialog');root.id='rbJournal';root.setAttribute('aria-label','狩猎档案');document.body.append(root)
 const ownerPanel=link.cloud&&typeof createDownloadOwner==='function'?createDownloadOwner({root,confirmAction}):null
 const h=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const button=(id,text,c='',arg='')=>`<button type="button" data-do="${id}" data-arg="${h(arg)}" class="${c}">${text}</button>`
 const pct=v=>v==null?'—':+v.toFixed(1)+'%'
 const number=n=>n==null?'—':n.toFixed(1)
 const time=ms=>Math.floor(ms/60000)+'′'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'″'
 const dateFormat=new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
 const date=at=>dateFormat.format(at)
 const select=(key,title,items,v)=>`<select data-key="${key}" aria-label="${title}">${items.map(([id,name])=>`<option value="${h(id)}" ${v===id?'selected':''}>${h(name)}</option>`).join('')}</select>`
 const filters={species:'',tier:'',weapon:'',metric:'dps',scope:'one'}

 const preview=!!document.querySelector('meta[name="rb-preview"]')
 const beta=link.host?'':'<span class="jrBeta">Beta</span>'
 let tab='book',selected='',demo=preview?core.examples():null,note='',invite=null,limit=16,expanded=false,arm=''
 let incoming=null,volumes=[],fileCount=0,downloads=[],operation=0,busy=false
 const localTitle=link.local?'离线试用库':link.cloud?'本机战报':link.mobile?'手机副本':'电脑档案'
 const backupScope=()=>link.local?'offline':link.cloud?'07':link.mobile?'phone':'06-'+link.state.info.mode
 const title={book:'单场战报',counts:'狩猎统计',trend:'成长曲线',manage:'数据与设备'}
 const list=()=>demo||link.list
 const outcome={success:'任务完成',failed:'任务失败',abandoned:'中途退出'}
 let lastEnd='',showHistory=false,index=null,moreRows=null,chart=null,cursor=''
 let dpsWindow=10,overlayKey='',inspection=null,fromTrend=false

 const viewTarget=()=>groups[target][0],viewWeapon=()=>types[w]
 function entry(){
  const nav=document.querySelector('header nav')
  nav.querySelector('#reportEntry,[data-open="0"]').insertAdjacentHTML('afterend','<button type="button" id="rbArchive">狩猎档案'+beta+'</button>')
  $('rbArchive').onclick=open
  mobileEntry()
  phoneSize.addEventListener('change',mobileEntry)
 }
 function mobileEntry(){
  if($('handNav')&&!$('mJournal')){
   $('mMenu').insertAdjacentHTML('beforebegin','<button id="mJournal" type="button" aria-label="狩猎档案'+(beta?' Beta':'')+'">档案'+beta+'</button>')
   $('mJournal').onclick=open
  }
 }
 const trial=createJournalTrial({core,root,list,filters,button,select,h,pct,number,draw})
 function open(){
  link.focus?.(true);reportUI.close();rift.close();trial.reset();draw()
  if(!root.open){root.showModal();root.querySelector('.jrNav .on')?.focus({preventScroll:true});chart?.mount();ownerPanel?.mount()}
  root.scrollTop=0
 }
 function clearFilters(){trial.reset();Object.assign(filters,{species:'',tier:'',weapon:''});limit=16;cursor=''}
 function options(values,all){return [['',all],...Array.from(values,v=>[v,v])]}
 // The stores return newly sorted arrays of immutable reports. Compare identities
 // so replacing a report or changing source never reuses an old series.
 function filterView(data){
  if(!index||index.data.length!==data.length||data.some((r,i)=>index.data[i]!==r)){
   const names=new Set(),tiers=new Set(),weapons=new Set(),states=new Set()
   for(const r of data){
    for(const target of r.targets){
     const [name,tier]=target.split(' / ')
     names.add(name);tiers.add(tier)
    }
    for(const name of r.weapons)weapons.add(name)
    for(const key of Object.keys(r.states))states.add(key)
   }
   const metrics=[['dps','个人 DPS'],['duration','任务用时'],...Object.entries(core.labels).filter(([key])=>states.has(key)).map(([key,name])=>[key,name+'覆盖率'])]
   index={data:data.slice(),names:options(names,'全部怪物'),tiers:options(tiers,'全部个体'),weapons:options(weapons,'全部武器'),metrics}
   if(!metrics.some(([key])=>key===filters.metric))filters.metric='dps'
  }
  const {species,tier,weapon}=filters
  if(!index.subset||index.species!==species||index.tier!==tier||index.weapon!==weapon){
   const subset=!species&&!tier&&!weapon?index.data:data.filter(r=>(!weapon||r.weapons.includes(weapon))&&r.targets.some(t=>
    (!species||t.startsWith(species+' / '))&&(!tier||t.endsWith(' / '+tier))))
   Object.assign(index,{species,tier,weapon,subset,series:null})
  }
  return index
 }
 function filterBar(view){
  return `<div class="jrTools">${select('species','怪物',view.names,filters.species)}
   ${select('tier','个体',view.tiers,filters.tier)}
   ${select('weapon','武器',view.weapons,filters.weapon)}
   ${button('reset','重置','textBtn')}<small>${view.subset.length} 场</small></div>`
 }
 function firstRows(count,row){
  if(count>limit)moreRows=el=>{
   const start=limit
   limit=Math.min(limit+40,count)
   el.insertAdjacentHTML('beforebegin',rows(start,limit))
   el.parentNode.children[start].focus({preventScroll:true})
   if(limit===count){el.remove();moreRows=null}
  }
  function rows(start,end){
   let markup=''
   for(let i=start;i<end;i++)markup+=row(i)
   return markup
  }
  return rows(0,Math.min(limit,count))+(count>limit?button('more','更多记录 ↓','textBtn'):'')
 }
 function overview(r){
  const [name,tier]=(r.targets[0]||'目标未识别 / 个体未知').split(' / '),art=r.targets.length?plates.studioAsset(name):null
  return `<section class="jrHero">${art?`<img alt="" src="${h(art)}">`:''}
  <div><div class="jrHuntStamp"><small>${date(r.at)}　 /　${outcome[r.result]}</small>${r.v===3?button('jumpDps','<svg width="18" height="13" viewBox="0 0 18 13" aria-hidden="true"><path d="M1 11 6 5 10 8 17 1" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>DPS 曲线 ↓','jrJumpDps'):''}</div>
  <h2>${h(name)}${r.targets.length>1?' 等 '+r.targets.length+' 头':''}</h2>
  <p>${h(r.targets.length>1?r.targets.join('、'):tier)}　·　${h(r.weapons.join(' + ')||'武器未知')}</p>
  <div class="jrKPI">${[['个人 DPS',number(r.dps)],['个人伤害',r.total?.toLocaleString('en-US')??'—'],['任务用时',r.duration==null?'—':time(r.duration)]].map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
  </div></section>`
 }
 function temporaryView(r){
  if(!r.v)return '<section class="jrBlock"><h3>已收到结束通知</h3><p>本场没有收到详细数据，请确认测试包已更新至 03 版。</p></section>'
  const coverage=r.duration==null?'<section class="jrBlock"><h3>技能覆盖率</h3><p>未读到任务用时，无法计算本场覆盖率。</p></section>':timeline(r)
  return `<article class="jrTemporary">${overview(r)}${coverage}</article>`
 }
 function timeline(r){
  const rows=core.rows(r)
  const effects=rows.filter(x=>x.key!=='rage').sort((a,b)=>b.active-a.active)
  const rage=rows.find(x=>x.key==='rage')
  const skillName=x=>r.v===3&&x.active&&(x.key!=='rage'||r.targets.length===1)?
   `<button type="button" data-do="overlay" data-arg="${x.key}" aria-label="在 DPS 曲线中查看${core.labels[x.key]}时段">${core.labels[x.key]} <span aria-hidden="true">↗</span></button>`:core.labels[x.key]
  const row=x=>`<div class="jrSkill"><strong>${skillName(x)}</strong><div class="jrTrack">${expanded?x.spans.map(([a,b])=>`<i title="${time(a)} – ${time(b)}" style="left:${a/r.duration*100}%;width:${(b-a)/r.duration*100}%"></i>`).join(''):`<i style="width:${x.coverage}%"></i>`}</div><b>${pct(x.coverage)}</b><small>${time(x.active)}</small></div>`
  const names=Object.entries(core.labels).filter(([key])=>key!=='rage').map(([,name])=>name)
  return `<section class="jrBlock"><div class="jrLine"><h3>技能覆盖率</h3>${rows.length?`<button type="button" data-do="timeline" aria-expanded="${expanded}" class="textBtn">${expanded?'收起时间轴 ↑':'查看时间轴 ↓'}</button>`:''}</div>
   ${effects.map(row).join('')||'<p>本场没有记录到个人技能的生效时段。'+(r.result==='success'?'旧版战报缺少的时段无法补算。':'')+'</p>'}
   ${rage?'<div class="jrMonsterState"><small>怪物状态 · 不代表挑战者已生效</small>'+row(rage)+'</div>':''}
   ${expanded&&rows.length?`<div class="jrAxis"><span>0′00″</span><span>${time(r.duration/2)}</span><span>${time(r.duration)}</span></div>`:''}
   <small>${r.v===3&&rows.length?'点名称可在 DPS 曲线上对照生效时段。':''}按任务时长计算，每项重叠时段只算一次。未测得的技能不按 0% 处理。</small>
   <details class="jrSupported"><summary>可识别的 ${names.length} 个技能状态</summary><p>${names.join('、')}</p>
   <small>只显示 HunterPie 记录到生效时段的项目。装备了某项技能，不一定会产生计时事件。</small></details></section>`
 }
 function book(data){
  const view=filterView(data),{subset}=view,position=selected?subset.findIndex(x=>x.id===selected):-1,r=subset[position]||subset[0]
  if(!r)return filterBar(view)+'<p class="jrEmpty">没有符合条件的记录，请调整筛选。</p>'
  const {shortcut,panel,advice}=trial.render(r)
  if(advice)return advice
  // A point may link to the oldest hunt. Pin it instead of inserting thousands
  // of newer reports just to reach that item.
  const pin=position>=limit
  return filterBar(view)+`<div class="jrGrid"><aside><div class="jrLine"><h3>任务记录</h3>${button('latest','最新 ↓','textBtn')}</div><div class="jrScroll">
  ${firstRows(subset.length,i=>{
   const x=pin&&i<=position?(i?subset[i-1]:r):subset[i]
   const [m,t]=x.targets[0].split(' / ')
   return button('select',`${portraits.logo(m,t)}<span><strong>${h(m)} <small>${h(t)}</small></strong><small>${date(x.at)} · ${h(x.weapons.join(' / ')||'未知')}</small></span><b>${number(x.dps)}<small>DPS</small></b>`,'jrEntry'+(x===r?' chosen':''),x.id)
  })}</div></aside>
  <article><div class="jrRecap">${overview(r)}${shortcut}</div>${singleDps(r)}${timeline(r)}${panel}
  ${link.admin||link.cloud||link.local||demo?button('delete',demo?'从预览移除':'删除这场记录','textBtn',r.id):''}</article></div>`
 }
 function focusDps(){
  const block=root.querySelector('.jrDps')
  if(!block)return
  block.querySelector('h3').focus({preventScroll:true})
  block.scrollIntoView({block:'start'})
 }
 // A single chart is mounted in the archive at a time. Keep inspection local
 // to the report, independently of the cross-hunt trend cursor.
 function singleDps(r){
  if(r.v!==3)return '<div class="jrDpsMissing"><strong>DPS 曲线</strong>本场缺少逐秒伤害。新版同步组件从开场完整记录后，新战报会在这里显示曲线。</div>'
  const rows=core.rows(r).filter(s=>s.active&&(s.key!=='rage'||r.targets.length===1))
  const spans=new Map(rows.map(s=>[s.key,s.spans]))
  const clock=ms=>{
   const sec=Math.floor(ms/1000)
   return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+(ms%1000?'.'+String(ms%1000).padStart(3,'0').replace(/0+$/,''):'')
  }
  const span=(a,b)=>clock(a)+' – '+clock(b)
  const chosen=spans.has(overlayKey)?overlayKey:''
  const html=`<section class="jrBlock jrDps" aria-labelledby="jrDpsTitle">
   <div class="jrLine jrDpsTop">
    <div><h3 id="jrDpsTitle" tabindex="-1">DPS 曲线</h3><small>${h(core.species(r.targets[0]))}${r.targets.length>1?' 等 '+r.targets.length+' 头':''} · ${date(r.at)}${r.source==='demo'?' · 示例':''}</small></div>
    <div class="jrDpsWindows" role="group" aria-label="滚动平均时长">${[5,10,30].map(n=>`<button type="button" value="${n}" aria-pressed="${n===dpsWindow}">${n} 秒</button>`).join('')}</div>
   </div>
   <div class="jrDpsStats" aria-live="polite" aria-atomic="true"></div>
   <figure>
    <div class="jrDpsKey">
     <span class="jrDpsNow"></span><span>开场至今平均</span>
     ${rows.length?`<label>对照<select aria-label="对照技能或怪物状态"><option value="">不叠加</option>${rows.map(s=>`<option value="${s.key}" ${s.key===chosen?'selected':''}>${core.labels[s.key]}</option>`).join('')}</select></label>`:''}
    </div>
    <svg role="img" aria-labelledby="jrDpsTitle" aria-describedby="jrDpsExplanation"></svg>
    <div class="jrDpsValues">
     <label for="jrDpsSeek">时刻 <b></b></label>
     <span class="jrDpsNow"></span><span class="jrDpsMean"></span><span class="jrDpsDelta"></span><span class="jrDpsEffect"></span>
    </div>
    <input id="jrDpsSeek" type="range" min="1" max="${r.damage1s.length}" value="1" step="1" ${r.damage1s.length===1?'disabled':''}>
    <figcaption id="jrDpsExplanation"></figcaption>
   </figure>
   ${fromTrend?button('returnTrend','← 返回成长曲线','textBtn'):''}
  </section>`
  let host,svg,seek,overlay,observer,series,width=0,left,right,yMax
  let index=inspection?.id===r.id?inspection.index:null
  const axisY=174,top=12
  const x=ms=>left+(right-left)*ms/r.duration
  const y=v=>axisY-(axisY-top)*v/yMax
  const ink='#b9361b',slate='#345567'
  const compact=n=>n<10000?String(+n.toPrecision(4)):(n/10000).toLocaleString('zh-CN',{maximumFractionDigits:1})+'万'
  function prepare(){
   series=core.dpsCurve(r,dpsWindow)
   const {peak,gap,points}=series
   const stat=(label,value,hint)=>`<div><small>${label}</small><b>${value}</b><small>${hint}</small></div>`
   host.querySelector('.jrDpsStats').innerHTML=
    stat('最高 '+dpsWindow+' 秒 DPS',number(peak?.rolling),peak?span(peak.end-1000*dpsWindow,peak.end):'时长不足')+
    stat('最长无伤害时段',gap?(gap.end-gap.start)/1000+' 秒':'0 秒',gap?span(gap.start,gap.end):'每秒均有伤害')+
    stat('全程平均 DPS',number(points.at(-1).mean),'按任务用时')
   host.querySelector('.jrDpsKey .jrDpsNow').textContent='近 '+dpsWindow+' 秒平均'
   for(const btn of host.querySelectorAll('.jrDpsWindows button'))btn.setAttribute('aria-pressed',String(+btn.value===dpsWindow))
   host.querySelector('figcaption').textContent='点图或拖动滑块逐秒查看。'+
    (overlay?.value?'浅绿色标出'+core.labels[overlay.value]+'时段。':'')+
    '满 '+dpsWindow+' 秒后显示滚动均值。'+
    (r.dps!=null&&number(r.dps)!==number(points.at(-1).mean)?'全程按任务用时计算，与面板结算值有差异。':'')
   if(index==null)index=peak?peak.end/1000-1:points.length-1
  }
  function plot(){
   width=svg.clientWidth
   if(!width)return
   const {max,points,peak}=series
   const base=10**Math.floor(Math.log10(max/4||1))
   const step=([1,1.5,2,2.5,3,4,5,6,8,10].find(v=>v*base*4>=max)??10)*base
   yMax=4*step
   left=10+Math.max(...[0,1,2,3,4].map(i=>compact(i*step).length))*7
   right=width-7
   const inset=Math.max(0,left-8+(right-left)*Math.min(1000/r.duration,.1))
   seek.style.marginLeft=inset+'px'
   seek.style.width='calc(100% - '+inset+'px)'
   svg.setAttribute('viewBox','0 0 '+width+' 204')
   const area=(spans.get(overlay?.value)||[]).map(([a,b])=>`<rect x="${x(a)}" width="${x(b)-x(a)}" y="${top}" height="${axisY-top}" fill="#dcebe1"/>`).join('')
   const grid=[0,1,2,3,4].map(i=>`<path d="M${left} ${y(i*step)}H${right}" stroke="#ded9ce" stroke-dasharray="${i?'3 4':'none'}"/><text x="${left-7}" y="${y(i*step)+4}" text-anchor="end">${compact(i*step)}</text>`).join('')
   const ticks=Math.max(2,Math.min(8,Math.floor((right-left)/72),Math.floor(r.duration/1000)))
   const times=Array.from({length:ticks+1},(_,i)=>{
    const ms=i===ticks?r.duration:Math.floor(i*r.duration/ticks/1000)*1000
    if(i&&i<ticks&&(!ms||r.duration<3000))return ''
    return `<text x="${x(ms)}" y="195" text-anchor="${!i?'start':i===ticks?'end':'middle'}">${clock(ms)}</text>`
   }).join('')
   function line(key,color,dashed){
    const data=points.filter(p=>p[key]!=null).map(p=>({end:p.end,v:p[key]}))
    if(!data.length)return ''
    const first=data[0],last=data.at(-1)
    if(data.length===1)return `<circle cx="${x(first.end)}" cy="${y(first.v)}" r="3" fill="${color}"/>`
    // Keep both extrema per horizontal pixel on long hunts. The slider always
    // addresses the complete series, even at a very narrow drawing width.
    const path=core.trendIndices(data,(right-left)*14).map(i=>x(data[i].end).toFixed(2)+','+y(data[i].v).toFixed(2)).join(' ')
    const fill=dashed?'':`<polygon points="${x(first.end)},${axisY} ${path} ${x(last.end)},${axisY}" fill="url(#jrDpsTint)"/>`
    return fill+`<polyline points="${path}" fill="none" stroke="${color}" stroke-dasharray="${dashed?'5 4':'none'}" stroke-width="${dashed?1.8:2.1}" stroke-linejoin="round"/>`
   }
   svg.innerHTML=`<defs><linearGradient id="jrDpsTint" x2="0" y2="1"><stop stop-color="${ink}" stop-opacity=".18"/><stop offset="1" stop-color="${ink}" stop-opacity=".025"/></linearGradient></defs>
    ${area}${grid}${times}${line('rolling',ink,false)}${line('mean',slate,true)}
    ${peak?`<circle cx="${x(peak.end)}" cy="${y(peak.rolling)}" r="3.5" fill="${ink}"/>`:''}
    <g><path d="M0 ${top}V${axisY}" stroke="#716654" stroke-dasharray="2 3"/><circle r="4.5" fill="${ink}" stroke="#fff" stroke-width="1.5"/><circle r="3.8" fill="${slate}" stroke="#fff" stroke-width="1.5"/></g>`
   show(index)
  }
  function show(next){
   if(!width)return
   index=Math.min(series.points.length-1,Math.max(0,next))
   inspection={id:r.id,index}
   const {end,mean,rolling}=series.points[index],key=overlay?.value
   const marker=svg.querySelector('g')
   marker.setAttribute('transform','translate('+x(end)+' 0)')
   const [a,b]=marker.querySelectorAll('circle')
   a.setAttribute('visibility',rolling==null?'hidden':'visible')
   a.setAttribute('cy',y(rolling??0));b.setAttribute('cy',y(mean))
   const effect=key?core.labels[key]+(spans.get(key).some(([a,b])=>a<=end&&end<b)?' · 时段内':' · 时段外'):''
   const current='近 '+dpsWindow+' 秒 '+number(rolling),average='累计均值 '+number(mean)
   const delta=(end%1000?'末段 '+(end%1000)/1000+' 秒伤害 ':'当秒伤害 ')+r.damage1s[index]
   const values=host.querySelector('.jrDpsValues')
   values.querySelector('b').textContent=clock(end)
   values.querySelector('.jrDpsNow').textContent=current
   values.querySelector('.jrDpsMean').textContent=average
   values.querySelector('.jrDpsDelta').textContent=delta
   values.querySelector('.jrDpsEffect').textContent=effect
   seek.value=index+1
   seek.setAttribute('aria-valuetext',[clock(end),current,average,delta,effect].filter(Boolean).join('，'))
  }
  function resize(){if(svg.clientWidth!==width)plot()}
  function mount(){
   if(host)return
   host=root.querySelector('.jrDps')
   svg=host.querySelector('svg');seek=host.querySelector('input');overlay=host.querySelector('select')
   for(const btn of host.querySelectorAll('.jrDpsWindows button'))btn.onclick=()=>{
    if(+btn.value===dpsWindow)return
    dpsWindow=+btn.value
    prepare();plot()
   }
   if(overlay)overlay.onchange=()=>{overlayKey=overlay.value;prepare();plot()}
   seek.oninput=()=>show(seek.valueAsNumber-1)
   const inspect=e=>{
    const box=svg.getBoundingClientRect()
    const ms=(Math.max(0,(e.clientX-box.left)*width/box.width-left)/(right-left))*r.duration
    const last=series.points.length-1
    show(ms>(last*1000+r.duration)/2?last:Math.round(ms/1000)-1)
   }
   svg.onclick=inspect
   svg.onpointermove=e=>{if(e.pointerType==='mouse')inspect(e)}
   prepare();plot()
   if(typeof ResizeObserver!=='undefined'){
    observer=new ResizeObserver(resize);observer.observe(svg)
   }else window.addEventListener('resize',resize)
  }
  function stop(){observer?.disconnect();window.removeEventListener('resize',resize)}
  function compare(key){
   if(!spans.has(key))return
   overlay.value=key
   overlay.onchange()
  }
  chart={mount,stop,compare}
  return html
 }
 function counts(data){
  const {arms,monsters}=core.stats(data)
  const render=(name,values,k)=>`<section class="jrBlock"><h3>${name}</h3>${values.map(([n,count])=>button('focus',`${k==='species'?portraits.logo(n):''}<strong>${h(n)}</strong><div class="jrTrack"><i style="width:${count*100/(values[0][1]||1)}%"></i></div><b>${count}</b>`,'jrRank',k+'|'+n)).join('')}</section>`
  return `<div class="jrSummary">${[['成功任务',data.length],['已记录武器种类',arms.filter(a=>a[1]).length],['狩猎总数',monsters.reduce((n,a)=>n+a[1],0)]].map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
   <p>每场每种已识别的武器计一次。未切换出的副武器可能无法识别。怪物按头数统计，合并同种个体。</p>
   <div class="jrCols">${render('武器场次',arms,'weapon')}${render('怪物狩猎数量',monsters,'species')}</div>`
 }
 function trend(data){
  const view=filterView(data),k=filters.metric
  if(!view.series||k!==view.metric){
   view.series=core.trendSeries(view.subset,k)
   view.metric=k
  }
  const {values,min,max,avg}=view.series,n=values.length
  const show=k==='dps'?number:k==='duration'?time:pct
  const top=filterBar(view)+`<section class="jrBlock jrTrend"><div class="jrLine"><h3>成长曲线</h3>${select('metric','查看指标',view.metrics,k)}</div>`
  if(!n)return top+'<p>没有符合条件的实测值。</p></section>'
  const metric=view.metrics.find(([key])=>key===k)[1]
  chart=trendChart(view.series,show,metric)
  const stats=[['最新',values.at(-1).v],['最佳',k==='duration'?min:max],['近 '+Math.min(10,n)+' 场平均',avg]]
  return top+`<div class="jrSummary">${stats.map(([label,v])=>`<div><small>${label}</small><b>${show(v)}</b></div>`).join('')}</div>
   ${chart.html}
   <p>只统计有读数的场次。多武器、多目标任务展示整场数值，不拆分到单把武器或单只怪物。</p>
   <div class="jrPoints">${firstRows(n,i=>{
    const {r,v}=values[n-1-i]
    return button('point',`<small>${date(r.at)}</small> <span>${h(r.targets[0])} · ${h(r.weapons.join(' / '))}</span><b>${show(v)} ↗</b>`,'jrPoint',r.id)
   })}</div></section>`
 }
 function trendChart({values,min,max},show,metric){
  const n=values.length,chosen=cursor||selected
  let at=chosen?values.findIndex(x=>x.r.id===chosen):-1
  if(at<0)at=n-1
  let host,svg,range,openPoint,zoom,observer,frame=0,width=0,zoomed=false
  let start,end,indices,vertices,circles,highlight,extra
  const html=`<figure class="jrChart">
   <svg role="img" aria-label="${metric}，按完成时间从早到晚" aria-describedby="jrTrendHint"></svg>
   <div class="jrLine jrDates"><small></small><small></small></div>
   <figcaption id="jrTrendHint"></figcaption>
   <div class="jrSeek" ${n===1?'hidden':''}>
    <button type="button" aria-label="上一场">←</button>
    <input type="range" min="1" max="${n}" step="1" value="${at+1}" aria-label="按完成时间选择战报">
    <button type="button" aria-label="下一场">→</button>
   </div>
   <div class="jrReadout"><div><strong></strong><small></small></div>
    <div><button type="button" class="textBtn jrZoom" hidden>局部放大</button>${button('point','查看战报 ↗','jrOpenPoint')}</div></div>
  </figure>`
  const x=i=>start===end?width/2:14+(width-28)*(i-start)/(end-start)
  const y=i=>max===min?100:184-168*(values[i].v-min)/(max-min)
  const vertex=i=>x(i).toFixed(2)+','+y(i).toFixed(2)
  const windowSize=()=>Math.max(3,Math.floor((width-28)/26)+1)
  const windowStart=()=>zoomed?Math.max(0,Math.min(at-Math.floor(windowSize()/2),n-windowSize())):0
  function plot(){
   start=windowStart()
   end=zoomed?Math.min(n-1,start+windowSize()-1):n-1
   indices=zoomed?Array.from({length:end-start+1},(_,i)=>start+i):core.trendIndices(values,width-28)
   vertices=indices.map(vertex)
   svg.setAttribute('viewBox','0 0 '+width+' 200')
   const sparse=indices.length<=windowSize()
   svg.innerHTML=`${[16,100,184].map(v=>`<path d="M14 ${v}H${width-14}" stroke="#d9d6cc" stroke-dasharray="5 5"/>`).join('')}
    <polyline stroke="#bf361d" stroke-width="2.5" fill="none" stroke-linejoin="round"/>
    ${indices.map(i=>`<circle data-do="point" data-arg="${h(values[i].r.id)}" cx="${x(i)}" cy="${y(i)}" r="${sparse?5:3}" stroke="#fff" stroke-width="1.5" fill="#bb381c"><title>${date(values[i].r.at)} · ${show(values[i].v)}</title></circle>`).join('')}`
   circles=svg.querySelectorAll('circle')
   extra=circles[0].cloneNode(true)
   highlight=null
   const dates=host.querySelector('.jrDates')
   dates.firstElementChild.textContent=date(values[start].r.at)
   dates.lastElementChild.textContent=end===start?'':date(values[end].r.at)
   zoom.hidden=n<=windowSize()
   zoom.textContent=zoomed?'查看全程':'局部放大'
   const scope=zoomed?'第 '+(start+1)+'–'+(end+1)+' 场':indices.length<n?'全程保留首尾、峰谷和所选场次':'全程逐场显示'
   host.querySelector('figcaption').textContent=scope+'。点圆点查看战报'+(n>1?'，拖动滑条或按左右键逐场查看。':'。')
  }
  function highlightPoint(){
   const {r,v}=values[at],label='第 '+(at+1)+' / '+n+' 场 · '+metric+' '+show(v)
   const detail=date(r.at)+' · '+r.targets[0]+' · '+(r.weapons.join(' / ')||'武器未知')
   const readout=host.querySelector('.jrReadout')
   readout.querySelector('strong').textContent=label
   readout.querySelector('small').textContent=detail
   openPoint.dataset.arg=r.id
   openPoint.textContent=r.v===3?'本场 DPS 曲线 ↗':'查看战报 ↗'
   range.value=at+1
   range.setAttribute('aria-valuetext',label+'，'+detail)
   range.previousElementSibling.setAttribute('aria-disabled',String(at===0))
   range.nextElementSibling.setAttribute('aria-disabled',String(at===n-1))
   // Move a single marker. Splice a missing vertex into the *display* path only.
   const points=vertices.slice(),pos=indices.findIndex(i=>i>=at)
   highlight?.classList.remove('jrPick','jrMarked')
   if(indices[pos]!==at){
    points.splice(pos,0,vertex(at))
    extra.setAttribute('cx',x(at));extra.setAttribute('cy',y(at))
    extra.dataset.arg=r.id
    extra.firstElementChild.textContent=label+' · '+detail
    highlight=extra
   }else{
    extra.remove()
    highlight=circles[pos]
   }
   svg.querySelector('polyline').setAttribute('points',points.join(' '))
   highlight.classList.add('jrPick')
   svg.append(highlight)
  }
  function choose(i,mark=false){
   const next=Math.max(0,Math.min(n-1,i))
   if(at===next)return
   at=next;cursor=values[at].r.id
   if(windowStart()!==start)plot()
   highlightPoint()
   if(mark)highlight.classList.add('jrMarked')
  }
  function resize(){
   const actual=svg.clientWidth
   if(!actual||width===actual)return
   width=actual
   if(n<=windowSize())zoomed=false
   plot();highlightPoint()
  }
  function mount(){
   if(host)return
   host=root.querySelector('.jrChart')
   svg=host.querySelector('svg')
   openPoint=host.querySelector('.jrOpenPoint')
   range=host.querySelector('input')
   zoom=host.querySelector('.jrZoom')
   // The marker follows dragging immediately. Only discrete selections get
   // a short accent; holding down an arrow key does not repeat it.
   let keyStep=false
   range.onkeydown=e=>{keyStep=!e.repeat&&/^(Arrow(Left|Right|Up|Down)|Home|End|PageUp|PageDown)$/.test(e.key)}
   range.onkeyup=range.onblur=()=>{keyStep=false}
   range.onpointerdown=()=>{keyStep=false;highlight?.classList.remove('jrMarked')}
   range.oninput=()=>{
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;choose(range.valueAsNumber-1)})
   }
   range.onchange=()=>choose(range.valueAsNumber-1,keyStep)
   range.previousElementSibling.onclick=()=>choose(at-1,true)
   range.nextElementSibling.onclick=()=>choose(at+1,true)
   zoom.onclick=()=>{zoomed=!zoomed;plot();highlightPoint()}
   svg.onclick=e=>{
    if(e.target.closest('[data-do]'))return
    const rect=svg.getBoundingClientRect()
    choose(start+Math.round(((e.clientX-rect.left)*width/rect.width-14)*(end-start)/(width-28)),true)
   }
   resize()
   if(typeof ResizeObserver!=='undefined'){
    observer=new ResizeObserver(resize);observer.observe(svg)
   }else window.addEventListener('resize',resize)
  }
  function stop(){
   if(frame)cancelAnimationFrame(frame)
   observer?.disconnect();window.removeEventListener('resize',resize)
  }
  return {html,mount,stop}
 }
 const privacy='每场结束时向本机发送一次本人战报，包括武器、目标、用时、伤害、DPS 和技能生效区间。完整的成功战报还包含本人逐秒伤害。成功才存档。失败或中途退出只在内存中临时显示，已配对的在线设备也可查看。下一场结算或停止接收后清除。不会传送队友信息、角色名、账号或游戏存档。成功记录保存在本机及已授权设备，备份文件为明文。HunterPie 自带的线上上传由其独立设置控制。'
 function localPair(){
  const {online,info}=link.state
  if(!link.portable||!link.admin||!online||!info.localCode)return ''
  return `<section class="jrHero jrLocalPair" role="status" aria-label="本机首次配对">
   <img alt="" src="${plates.studioAsset('锁刃龙')}">
   <div><small>首次连接　 /　本机配对</small><h2>在启动器里输入配对码</h2>
   <strong class="jrLocalCode">${h(info.localCode)}</strong>
   <p>切回 RIFTBOUND 窗口，输入这 6 位数字即可启动 HunterPie。<br>配对码仅限本次使用，请勿转发。</p></div></section>`
 }
 function connection(){
  if(link.portable&&link.admin){
   const {online,info}=link.state
   if(!online||!info.mode)return '<p>正在连接本机档案…</p>'
   if(info.localCode)return ''
   const title=info.enabled?'可以开始狩猎了':'已停止接收'
   const detail=info.enabled?'现在可以关闭网页。结算后，双击系统托盘里的 RIFTBOUND 图标查看战报。':'若要重新配对，请退出便携版 HunterPie，再启动 RIFTBOUND。已保存的战报会保留。'
   return `<section class="jrHero jrIntro jrReady" role="status"><img alt="" src="${plates.studioAsset('锁刃龙')}"><div><small>${info.enabled?'已配对 · 本机接收已开启':'RIFTBOUND　/　本机档案'}</small><h2>${title}</h2><p>${detail}</p></div></section>`
  }
  if(link.portable&&link.mobile)return '<section class="jrBlock"><h3>等待电脑同步</h3><p>请在电脑上启动 RIFTBOUND 并完成首次配对。</p></section>'
  if(link.admin)return `<section class="jrBlock"><h3>记录下一场狩猎</h3><p>先在「数据与设备」开启本机接收，再接任务。HunterPie 可以显示全队，这里只显示你自己的战报。请保持启动窗口开启。</p>${button('settings','数据与设备 →')}</section>`
  if(link.mobile)return '<section class="jrBlock"><h3>等待电脑同步</h3><p>配对后可以查看自己的战报。请在电脑上开启本机接收，再开始狩猎。</p></section>'
  return ''
 }
 const cloudPrivacy=`<p>输入配对码即同意在每场结算后发送本人的武器、目标、用时、伤害、DPS 和技能生效区间。完整的成功战报还包含本人逐秒伤害。不会发送队友数据、角色名、账号或游戏存档。HunterPie 本身的联网选项独立管理。</p>
  <p>成功战报由中转服务暂存，最多 7 天。此浏览器保存成功后，服务器删除战报，短期保留去重摘要。失败和退出仅在内存临时保留最新一场，最长 24 小时，不计入历史。解除配对会删除待收战报。</p>
  <p>为避免删除的战报被重新收取，本机在配对期间保留已删除的编号，解除配对时清除。主动从备份恢复不受影响。</p>
  <p>请使用自己的常用浏览器。更换浏览器或清除网站数据可能丢失记录和配对信息。可从「数据与设备」导出明文备份，请妥善保管。</p>`
 function syncGuide(upgrade=false){
  const file=document.querySelector('meta[name="rb-component"]')?.content
  const local='./downloads/07/RIFTBOUND-07-HunterPie-win-x64.zip'
  const download=file===local||file==='https://api.mykaki.com.cn/riftbound/downloads/07/RIFTBOUND-07-HunterPie-win-x64.zip'?`<div><a class="jrGet" rel="noreferrer" href="${file}" download>下载 07 曲线版 ↓</a><small><a href="${local}.sha256" download>校验 SHA-256</a></small></div>`:'<small>此测试站未提供下载。</small>'
  const warning='<p class="jrWarning">07 是集成同步组件的独立 HunterPie 副本，非官方、未签名，尚待 Windows 游戏内验证。遇到安全拦截请停止运行，保留系统防护。</p>'
  if(upgrade)return `<section class="jrBlock jrSetup">
   <div class="jrPackage"><div><h3>单场 DPS 曲线</h3><p>新版 07 在结算时同步本人逐秒伤害。旧战报保留原有数据。</p></div>${download}</div>
   <p>升级时先刷新官网，退出旧版 HunterPie（包括托盘），将新包解压到新文件夹，运行其中的 HunterPie.exe。同一 Windows 账户可沿用有效配对，无需解除或清空记录。</p>${warning}</section>`
  return `<section class="jrBlock jrSetup">
   <div class="jrPackage"><div><h3>用 HunterPie 自动记录</h3><p>Windows 10 / 11 x64　·　.NET 10 桌面运行时 x64</p></div>${download}</div>
   ${warning}
   <ol>
   <li><strong>解压到新文件夹</strong><p>完全退出旧版和原版 HunterPie，包括托盘。解压 07，打开新文件夹里的 HunterPie.exe。请勿覆盖原版目录。</p></li>
   <li><strong>首次输入一次配对码</strong><p>官网会自动打开。在 HunterPie 输入这里显示的六位码，确认授权。以后直接开这份 HunterPie，打猎时网页可以关闭。</p></li>
   <li><strong>回到官网看战报</strong><p>成功结算后用同一浏览器打开「狩猎档案 → 单场战报」。完整记录的场次可看 DPS 曲线和技能时段。</p></li>
   </ol>
   <p>06 只在游戏电脑记录。旧战报可导出后在本页预览，确认后合并到这个浏览器。配装和示例无需下载。</p>
  </section><details class="jrBlock jrPrivacy"><summary>上传哪些内容？什么时候删除？</summary>${cloudPrivacy}</details>`
 }
 function syncSettings(data){
  const copies=link.conflicts
  const conflict=copies.length?`<section class="jrBlock"><h3>同步冲突 · ${copies.length} 份</h3>
   <p>这些战报与本机已有记录编号相同，内容不同。原记录已保留。以下副本单独保存，不计入统计，也不随常规备份导出或清空。请按需逐份导出。</p>
   ${copies.map((r,i)=>`<div class="jrTools"><span>${date(r.at)} · ${h(r.targets.join('、'))} · 伤害 ${r.total}</span>
    ${button('exportCopy','导出副本','',''+i)}${button('discardCopy','移除副本','danger',''+i)}</div>`).join('')}</section>`:''
  return conflict+`<section class="jrBlock"><h3>HunterPie 07　·　${link.state.info.paired?'已配对':'已解除'}</h3>
   <p>保存在此浏览器的成功战报共 ${data.length} 场。导出备份供换机或留存。解除配对后仍可在本机查看。</p>
   <div class="jrTools">${data.length?button('clear','清空本地记录','danger'):''}${link.state.info.paired?button('unlink','解除配对','danger'):''}</div></section>
   ${link.state.info.paired?syncGuide(true):syncGuide()}
   ${link.state.info.paired?`<section class="jrBlock"><h3>数据与隐私</h3>${cloudPrivacy}</section>`:''}`
 }
 function welcome(){
  return `<section class="jrHero jrWelcome">
   <img alt="" src="${plates.studioAsset('锁刃龙')}">
   <div><small>个人战报　 /　《怪物猎人：荒野》</small>
   <h2>复盘每一次狩猎</h2>
   <p>在单场战报里看 DPS 曲线，对照技能生效时段。<br>按武器和怪物统计场次，追踪输出变化。</p>
   <div class="jrStart">${button('preview','体验示例战报 →','accent')}${button('import','导入战报备份')}${button('settings','数据与设备')}</div>
   <small>支持 RIFTBOUND 战报 JSON。请一次选齐所有分卷，确认合并后才会保存到本机。</small></div>
  </section>
  ${link.cloud?syncGuide():`<section class="jrBlock jrSetup">
    <h3>使用 HunterPie 07 自动收取战报</h3>
    <p>本页的离线试用库只保存在当前浏览器。可以体验示例或导入备份，不会连接官网中转。请在配对时使用的浏览器中打开官网收取新战报。</p>
    <a class="jrGet" href="https://jolly-oasis-9ppt.here.now/?hunts" target="_blank" rel="noopener noreferrer">打开官网与 07 下载页 ↗</a>
   </section>`}`
 }
 function intro(){
  if(link.local&&!demo)return `<section class="jrBlock"><h3>离线试用库 · 0 场</h3><p>可先体验示例，也可以导入自己的成功战报。离线库只保存在当前浏览器，不连接同步服务。</p><div class="jrTools">${button('preview','体验示例战报','accent')}${button('import','导入战报备份')}${button('settings','数据与设备')}</div></section>`
  if(link.cloud&&!demo)return `<section class="jrHero jrReady"><img alt="" src="${plates.studioAsset('锁刃龙')}"><div><small>RIFTBOUND　 /　 HUNTERPIE 07</small><h2>配对成功</h2><p>现在可以关闭网页，打开这份 HunterPie 去狩猎。<br>下一次打开官网，最新战报会自动收取。</p>${button('preview','体验示例战报 →','accent')}</div></section><section class="jrBlock"><h3>收刀后，回来看看这一局</h3><p>个人 DPS、技能生效时间和配装试算都在「单场战报」。成功战报请在 7 天内打开此浏览器领取。</p></section>`
  if(link.portable&&link.admin)return connection()+'<section class="jrBlock"><h3>数据与隐私</h3><p>'+privacy+'</p></section>'
  return `<div class="jrHero jrIntro"><img alt="" src="${plates.studioAsset('锁刃龙')}"><div><small>RIFTBOUND　 /　 FIELD NOTES</small><h2>狩猎档案</h2><p>查看单场 DPS 曲线、技能覆盖率和成长曲线。</p>${button('preview','体验示例战报 →','accent')}</div></div>
   ${connection()}
   <section class="jrBlock"><h3>数据与隐私</h3><p>${privacy}</p></section>`
 }
 function countsText(p){return '新增 '+p.added+' 场 · 重复 '+p.duplicates+' 场 · 冲突 '+p.conflicts+' 场'}
 function restorePanel(){
  if(!incoming)return ''
  const p=backup.plan(incoming,link.list)
  const allowed=link.admin?incoming[0].source===link.state.info.mode:incoming[0].source==='hunterpie'
  const permitted=allowed&&(link.admin?link.state.online:link.state.info.ready)
  const pieces=volumes.length>1
  const ids=new Set(p.additions)
  const todo=pieces?volumes.flatMap((part,i)=>part.some(r=>ids.has(r))?[i+1]:[]):[]
  const notice=!allowed?'示例与真实战报分开保存，这份备份只能预览。':!permitted?'本机档案尚不可用，暂时只能预览。':!p.added?'没有可新增的战报。':'仅合并新增战报。相同编号且内容有差异的战报会跳过，原有记录不变。'
  return `<section class="jrBlock jrRestore" aria-labelledby="jrCheckTitle">
    <h3 id="jrCheckTitle" tabindex="-1">核对备份 · ${incoming.length} 场</h3>
    <p>${fileCount>1?fileCount+' 卷齐全，校验通过。':'备份格式已核对。'}${permitted?'确认后才写入'+localTitle+'。':''}</p>
    <div class="jrCounts" aria-label="${countsText(p)}">${[['可新增',p.added],['重复',p.duplicates],['冲突',p.conflicts]].map(([label,n])=>`<div><small>${label}</small><b>${n}</b> 场</div>`).join('')}</div>
    <p>${notice}</p>
    ${permitted&&todo.length?`<p>06 本机服务需要逐卷确认。还需导入第 ${todo.join('、')} 卷，共 ${volumes.length} 卷。中途退出会保留已完成的卷，再次选齐文件即可继续。</p>`:''}
    <div class="jrTools">${p.preview.length?button('tab','查看备份战报','','book'):''}
    ${permitted&&p.added&&!busy?button('merge',pieces?'合并第 '+todo[0]+' 卷':'合并到'+localTitle,'accent',todo[0]||''):''}
    ${button('exit','退出预览','textBtn')}</div></section>`
 }
 function manage(data){
  const previewName=incoming?'备份预览':'示例数据'
  const scope=demo?previewName:localTitle
  const stamp=!demo&&webActions.lastBackup(backupScope())
  const summary=demo?'只导出正在预览的记录，未包含本机档案。退出预览或刷新会清除当前预览。':'备份为明文 JSON，仅包含成功战报。请妥善保管。'
  const files=downloads.length?`<div class="jrVolumes"><p>共 ${downloads.length} 卷，请逐一下载。恢复时一次选齐所有分卷。</p><div class="jrTools">${downloads.map((x,i)=>button('volume','下载第 '+(i+1)+' 卷','',i)).join('')}</div></div>`:''
  return restorePanel()+`<section class="jrBlock"><h3>${scope} · ${data.length} 场</h3>
   <p>${summary} 超过 64 MB 自动分卷。恢复时先在此页核对，再确认合并。</p>
   ${stamp?'<p>上次生成于 '+h(stamp)+'，请在下载中确认文件齐全。</p>':''}
   ${link.local?'<p>离线试用库保存在当前浏览器，与官网档案分开，不会上传。更换浏览器、文件位置或清除网站数据可能导致记录无法读取。</p>':''}
   <div class="jrTools">${data.length?button('export',demo?'导出当前预览':'导出战报备份'):''}${!link.mobile?button('import','选择战报备份'):''}
   ${demo?button('local','查看'+localTitle+'（'+link.list.length+' 场）'):''}
   ${link.local&&!demo?button('preview','体验示例战报')+(data.length?button('clear','清空试用库','danger'):''):''}</div>${files}</section>
   <section class="jrBlock"><h3>配装与装备备份</h3><p>本浏览器的配装、装备与战报分别备份。</p>${button('gearBackup','配装与装备备份 ↗')}</section>`+
   (demo||link.local?'':link.cloud?syncSettings(data):deviceSettings(data))
 }
 function deviceSettings(data){
  const {info,offline}=link.state
  const receive=link.portable?(info.enabled?button('enable','停止接收并解除本机配对','danger'):info.localCode?'':'<small>已停止接收。重新启动 RIFTBOUND 可再次配对。</small>'):button('enable',info.enabled?'停止接收结算':'同意并开启本机接收','accent')
  let html=`<section class="jrBlock"><h3>数据与隐私</h3><p>${privacy}</p>
   ${link.admin&&!demo&&info.mode&&!info.syncIssue?receive:''}${link.mobile?'<p>'+(offline?'已缓存离线页面。':'离线页面尚未就绪，需要受信任的 HTTPS 连接。')+' 清除浏览器数据可能移除副本。</p>':''}</section>
   <section class="jrBlock"><h3>狩猎记录 · ${data.length} 场</h3><div class="jrTools">${button('clear',link.mobile?'清除手机副本':'清空记录','danger')}</div><p>导入会按编号去重。模拟与真实记录分开保存。手机副本在再次连接电脑后可重新同步。</p></section>`
  if(link.admin&&!demo){
   const lan=info.lan
   html+=`<section class="jrBlock"><h3>同一局域网配对</h3><p>开启后，本机在所选地址提供 HTTPS 服务。请使用可信网络并核对证书。授权后，该设备可以读取全部个人战报。</p>
   <div class="jrTools">${lan?button('invite','生成配对二维码','accent')+button('stop','关闭局域网'):info.addresses?.length?select('ip','电脑地址',info.addresses.map(a=>[a,a]),arm)+button('lan','开启局域网'):'没有可用的局域网地址'}</div>
   ${lan?`<p>${h(lan.url)}<br>证书 SHA-256　${h(lan.fp)}</p>`:''}
   ${invite&&lan&&!info.pending?`<div class="jrQR">${invite.qr}<p>手机扫码，用浏览器打开。二维码两分钟内单次有效。<br>${button('copy','复制配对链接')}</p></div>`:''}
   <h3>已授权设备</h3>${info.devices?.map(x=>`<p>设备 ${x.id.slice(-6)}　·　${date(x.at)}　${button('revoke','解除授权','',x.id)}</p>`).join('')||'<p>暂无设备</p>'}<small>撤销会阻止后续同步，无法远程删除已经保存的副本。</small></section>`
  }
  return html
 }
 function draw(){
  renderArchive()
  if(ownerPanel){
   const top=root.querySelector('.jrTop')
   if(top&&!root.querySelector('#jrOwner'))top.insertAdjacentHTML('afterend','<div id="jrOwner"></div>')
   if(root.open)ownerPanel.mount()
  }
 }
 function renderArchive(){
  const data=list(),{info,status,online,code}=link.state
  const focus=document.activeElement,scroll=root.querySelector('.jrScroll')
  const focusKey=root.contains(focus)&&focus.matches('select[data-key]')?focus.dataset.key:''
  const focusRange=root.contains(focus)&&focus.matches('.jrSeek input')
  const focusTimeline=root.contains(focus)&&focus.dataset.do==='timeline'
  chart?.stop();chart=null;moreRows=null
  const label=demo?(incoming?'备份预览':'示例数据'):link.cloud?info.paired?(online?'已配对 · 自动同步':'已配对 · 本地记录'):'本地记录':link.local?'离线试用库':!link.host?'未连接':(info.mode==='demo'||link.host==='mobile-demo'||data[0]?.source==='demo'?'模拟库 · ':'')+(online?(link.mobile?'已配对':info.syncIssue?'仅网页模式':info.enabled?'本机接收已开启':'本机服务'):'离线')
  const y=scroll?.scrollTop||0,x=scroll?.scrollLeft||0
  const temp=!demo&&!code&&link.state.temporary
  const endId=temp?.id||''
  if(lastEnd!==endId){
   lastEnd=endId;showHistory=false
   if(tab==='book'&&!demo){root.scrollTop=0;expanded=false;note=''}
  }
  const viewing=temp&&tab==='book'&&(!showHistory||!data.length)
  const banner=temp?`<div class="jrLine jrEnd" role="status"><div><strong>${outcome[temp.result]} · 临时战报</strong><small>不计入历史和统计。下场结算或停止接收后清除。</small></div>
   ${viewing?(data.length?button('history','查看成功记录','textBtn'):''):button('temporary','查看临时战报','textBtn')}</div>`:''
  if(tab!=='book'||viewing||!data.length||code||info.localCode)trial.cancel()
  if(link.portable&&link.admin&&online&&info.localCode){
   root.innerHTML=`<div class="jrWrap jrFirst"><div class="jrTop"><div><small>RIFTBOUND　 /　 HUNT LOG 06 · 便携版</small><h1>狩猎档案</h1></div></div>
    ${localPair()}
    <section class="jrBlock"><h3>配对后会发生什么？</h3>
     <p>输入配对码，即同意在这台电脑上记录自己的战报。每场结束后接收一次，记录你的武器、目标、用时、伤害、DPS 和技能生效时段。完整的成功战报还包含本人逐秒伤害。不会上传到公网。</p>
     <p>只保存成功战报，失败和退出仅临时显示。以后双击 RIFTBOUND.exe 就会自动接收。可在「数据与设备」中解除配对。</p></section></div>`
   return
  }
  if(link.cloud&&code){
   root.innerHTML=`<div class="jrWrap jrFirst"><div class="jrTop"><div><small>RIFTBOUND　 /　 HUNTERPIE 07</small><h1>狩猎档案${beta}</h1></div></div>
   <section class="jrHero jrLocalPair"><img alt="" src="${plates.studioAsset('锁刃龙')}"><small>首次配对　 /　 5 分钟内有效</small><h2>在 HunterPie 输入配对码</h2><strong class="jrLocalCode">${h(code)}</strong><p>只在你刚打开的同步版里输入，请勿转发。<br>配对完成后，官网会自动收取你的战报。</p></section>
   ${status?`<p class="jrNotice" role="alert">${h(status)} ${button('reconnect','重新连接')}</p>`:''}
   <section class="jrBlock"><h3>确认后会发生什么？</h3>${cloudPrivacy}${button('unlink','取消配对','textBtn','pending')}</section></div>`
   return
  }
  const version=link.cloud?'HUNT LOG 07':link.local?'HUNT LOG　/　离线试用':link.portable?'HUNT LOG 06 · 便携版':'HUNT LOG 06 · 本机服务'
  const landing=tab!=='manage'&&!link.host&&!demo&&!(link.cloud&&(info.paired||data.length)||link.local&&(preview||data.length))
  const top=`<div class="jrLine jrTop"><div><small>RIFTBOUND　 /　 ${version}</small><h1>狩猎档案${beta}</h1></div><div class="jrTools">${landing?'':'<small>'+label+'</small>'}${button('back',link.host?'返回主界面 ↗':'返回配装 ↗')}</div></div>`
  if(landing&&info.starting&&!status){root.innerHTML=`<div class="jrWrap">${top}<p role="status">正在准备配对码…</p></div>`;return}
  if(landing){
   root.innerHTML=`<div class="jrWrap jrHome">${top}${note||status?`<p role="alert" class="jrNotice">${h(note||status)}</p>`:''}${welcome()}</div>`
   return
  }
  const body=code?`<section class="jrBlock"><h3>核对配对码　${code}</h3><p>请在电脑确认配对，仅授权自己的设备。</p></section>`:tab==='manage'?manage(data):viewing?temporaryView(temp):!data.length?(temp?'<p>还没有成功记录。</p>':intro()):tab==='counts'?counts(data):tab==='trend'?trend(data):book(data)
  // Preserve the navigation controls when changing sections or refreshing.
  let panel=root.querySelector('.jrPanel')
  if(!panel){
   root.innerHTML=`<div class="jrWrap">${top}
    <div class="jrNav" role="group" aria-label="档案页面">${Object.entries(title).map(([id,t])=>button('tab',t,'',id)).join('')}</div>
    <div class="jrPanel"></div></div>`
   panel=root.querySelector('.jrPanel')
  }else root.querySelector('.jrTop .jrTools small').textContent=label
  for(const control of root.querySelectorAll('.jrNav button')){
   control.classList.toggle('on',control.dataset.arg===tab)
   if(control.dataset.arg===tab)control.setAttribute('aria-current','page')
   else control.removeAttribute('aria-current')
  }
  panel.innerHTML=`
  ${!demo&&link.conflicts?.length&&tab!=='manage'?`<div class="jrLine" role="status">有 ${link.conflicts.length} 份同步冲突副本。${button('settings','查看副本','textBtn')}</div>`:''}
  ${(link.host||link.cloud&&info.paired&&status)&&!online&&!code?button('reconnect','重新连接','textBtn'):''}
  ${demo||info.mode==='demo'?`<div class="jrLine jrDemo"><small>${incoming?'备份预览 · 刷新后清除':'模拟数据 · 不计入真实战绩'}</small><div>${demo?button('exit',incoming?'退出预览':link.local?'查看试用库':'退出示例','textBtn'):''}${incoming?(tab==='manage'?'':button('settings','核对备份','textBtn')):button('demo','模拟当前配装结算 ＋','textBtn')}</div></div>`:''}
  ${info.pending?`<section class="jrBlock"><h3>新设备请求配对　${info.pending}</h3><p>仅当手机显示的数字相同才允许。</p>${button('accept','确认配对','accent',info.pending)} ${button('deny','拒绝','',info.pending)}</section>`:''}
  ${info.syncIssue&&online&&!demo?`<p role="status" class="jrNotice">${h(info.syncIssue)}</p>`:''}${note||status?`<p role="status" class="jrNotice">${h([note,status].filter(Boolean).join('　'))}</p>`:''}${banner}${tab==='book'?trial.undoButton():''}${body}`
  if(root.open)chart?.mount()
  if(x||y)panel.querySelector('.jrScroll')?.scrollTo(x,y)
  if(focusTimeline)panel.querySelector('[data-do="timeline"]')?.focus({preventScroll:true})
  if(focusKey||focusRange)panel.querySelector(focusRange?'.jrSeek input':'select[data-key="'+focusKey+'"]')?.focus({preventScroll:true})
 }
 function download(file){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(file.blob)
  a.download=file.name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function resetBackup(){
  incoming=null;fileCount=0;downloads=[];volumes=[];operation++
 }
 function leavePreview(){
  resetBackup();demo=null;index=null;clearFilters();selected='';expanded=false
 }
 async function restoreData(files){
  if(!files.length)return
  if(incoming)leavePreview()
  const id=++operation
  note='正在核对备份…';draw()
  try{
   const rows=await backup.decode(files)
   if(id!==operation||!root.open)return
   const group=link.admin?backup.split(rows):[]
   const p=backup.plan(rows)
   leavePreview()
   incoming=rows;fileCount=files.length;volumes=group;demo=p.preview.sort((a,b)=>b.at-a.at)
   tab='manage';note=''
  }catch(e){if(id!==operation)return;note=e.message||'无法读取战报备份。'}
  draw();root.scrollTop=0
  root.querySelector('#jrCheckTitle,[data-do="import"]')?.focus({preventScroll:true})
 }
 function confirmAction(message,action){
  const dialog=document.createElement('dialog')
  dialog.className='jrConfirm';dialog.setAttribute('aria-labelledby','jrConfirmTitle')
  dialog.innerHTML=`<h3 id="jrConfirmTitle">请确认操作</h3><p></p><form method="dialog"><button autofocus value="cancel">取消</button><button value="accept">${h(action)}</button></form>`
  dialog.querySelector('p').textContent=message
  document.body.append(dialog)
  return new Promise(resolve=>{
   dialog.addEventListener('close',()=>{dialog.remove();resolve(dialog.returnValue==='accept')},{once:true})
   dialog.showModal()
  })
 }
 async function restoreLocal(volume){
  if(!incoming||busy)return
  const rows=incoming,all=backup.plan(rows,link.list),revision=link.revision
  const allowed=volume?new Set(all.additions):null
  const data=volume?volumes[volume-1].filter(r=>allowed.has(r)):rows
  const p=volume?backup.plan(data,link.list):all
  if(!p.added){note='没有可新增的战报。'+countsText(p);return}
  if(link.admin?rows[0].source!==link.state.info.mode:rows[0].source!=='hunterpie')throw Error('记录来源不符，未写入。')
  const target=volume?'第 '+volume+' 卷':localTitle
  const detail=volume?'只处理本卷，其他分卷需另行确认。':''
  if(!await confirmAction('将新增战报保存到'+localTitle+'？'+countsText(p)+'。重复和冲突记录会跳过，已有记录不会被覆盖。'+detail,'确认合并'+(volume?target:'')))return
  if(rows!==incoming||!root.open)return
  busy=true
  try{
   let result
   if(link.admin){
    const {added}=await link.post('import',{format:'riftbound-2',records:p.additions,revision})
    result={...p,added,duplicates:p.duplicates+p.added-added}
   }else result=await link.merge(rows,p)
   note=target+'已处理。'+countsText(result)+'。'
   if(!volume)leavePreview()
   else downloads=[]
   tab='manage'
  }finally{busy=false}
  root.scrollTop=0
 }
 root.onchange=e=>{
  const k=e.target.dataset.key
  if(k==='ip'){arm=e.target.value;return}
  if(trial.change(k,e.target.value)){draw();return}
  if(!Object.hasOwn(filters,k))return
  filters[k]=e.target.value
  limit=16
  if(k!=='metric'){trial.reset();selected='';cursor='';fromTrend=false}
  note='';draw()
 }
 root.onclick=async e=>{
  const el=e.target.closest('[data-do]');if(!el)return
  const {do:act,arg}=el.dataset
  if(busy)return
  const priorTab=tab
  const {info}=link.state
  note=''
  try{
   switch(act){
    case 'jumpDps':focusDps();return
    case 'overlay':chart?.compare(arg);focusDps();return
    case 'returnTrend':{
     tab='trend';fromTrend=false;draw()
     const trigger=root.querySelector('.jrOpenPoint')
     trigger?.focus({preventScroll:true});trigger?.scrollIntoView({block:'center'})
     return
    }
    case 'back':root.close();return
    case 'tab':tab=arg;if(tab==='book')showHistory=false;limit=16;root.scrollTop=0;break
    case 'temporary':case 'history':showHistory=act==='history';tab='book';expanded=false;root.scrollTop=0;break
    case 'preview':
     resetBackup()
     if(link.admin&&info.mode==='demo'){await link.post('samples',{});demo=null}
     else demo=core.examples()
     clearFilters();tab='book';break
    case 'exit':case 'local':leavePreview();tab='book';root.scrollTop=0;break
    case 'settings':tab='manage';break
    case 'reset':clearFilters();selected='';break
    case 'select':case 'point':trial.reset();selected=arg;cursor='';tab='book';showHistory=true;if(act==='point')limit=16;break
    case 'latest':trial.reset();selected='';cursor='';break
    case 'more':moreRows?.(el);return
    case 'focus':clearFilters();{const [k,n]=arg.split('|');filters[k]=n}tab='book';selected='';showHistory=true;break
    case 'timeline':expanded=!expanded;break
    case 'advise':case 'adviceDetail':case 'adviceOne':case 'adviceRecent':case 'adviceTry':case 'advicePick':case 'adviceBack':
    case 'cancelTrial':case 'quickTrial':case 'apply':case 'trialTime':case 'loadTrial':case 'trialImport':case 'editGear':case 'undo':
     if(arg)selected=arg
     await trial.action(act,arg,el.dataset.choice);return
    case 'demo':
     if(incoming)return
     downloads=[]
     if(training())throw Error('请先选择一个狩猎目标')
     if(demo)demo.unshift(core.curveExample(demo.length,viewTarget(),viewWeapon()))
     else await link.post('demo',{target:viewTarget(),weapon:viewWeapon()})
     tab='book';selected='';clearFilters();break
    case 'import':{
     const f=document.createElement('input')
     f.type='file';f.accept='.json,application/json';f.multiple=true
     f.setAttribute('aria-label','选择战报 JSON 备份或同组全部分卷')
     f.onchange=()=>restoreData([...f.files]);f.click();return
    }
    case 'export':{
     const id=++operation
     const rows=list(),scope=demo
     const files=await backup.encode(rows)
     if(!scope)await link.checkSnapshot?.(rows)
     if(id!==operation||!root.open||demo!==scope)return
     if(!scope)webActions.lastBackup(backupScope(),true)
     if(files.length===1){download(files[0]);break}
     downloads=files;tab='manage';root.scrollTop=0;break
    }
    case 'volume':if(downloads[+arg])download(downloads[+arg]);return
    case 'merge':await restoreLocal(Number(arg));break
    case 'gearBackup':root.close();openStudio('backup');return
    case 'exportCopy':case 'discardCopy':{
     const row=link.conflicts[Number(arg)]
     if(!row)throw Error('副本已变化，请重新核对。')
     if(act==='exportCopy'){
      const [file]=await backup.encode([row])
      download({...file,name:'冲突副本-'+(Number(arg)+1)+'-'+file.name})
     }else if(confirm('移除这份同步冲突副本？本机原记录会保留。此操作不可撤销。'))await link.discardCopy(row)
     break
    }
    case 'delete':case 'clear':{
     const prior=list(),revision=link.revision
     if(act==='delete'&&!arg)throw Error('找不到这场记录，请重新核对。')
     const warning=link.conflicts?.length?'同步冲突副本会保留。':''
     if(!confirm(demo?'从当前预览移除？原始备份文件不会改变。':act==='delete'?'删除这场记录？':'确认清空'+localTitle+'中的 '+prior.length+' 场记录？'+warning+'此操作不可撤销。'))return
     downloads=[]
     if(demo){
      demo=arg?demo.filter(x=>x.id!==arg):[]
      if(incoming)incoming=incoming.filter(x=>x.id!==arg)
      if(!demo.length)leavePreview()
     }
     else if(link.cloud||link.local)await link.remove(arg,prior)
     else if(link.mobile)await link.erase(prior)
     else if(link.admin)await link.post('delete',{id:arg,all:!arg,revision})
     selected='';clearFilters();break
    }
    case 'enable':
     if(link.portable&&!confirm('停止自动接收并解除本机配对？已保存的战报会保留，下次启动需要重新配对。'))return
     await link.post('enable',{accept:!info.enabled});break
    case 'unlink':{
     const pending=arg==='pending',revoke=link.beginRevoke(pending)
     if(!await confirmAction(pending?'取消这次待确认的配对码？若电脑已完成配对，战报将保留。':'解除后，中转上尚未领取的战报将被删除。电脑上的待发记录会停止自动上传，待发和隔离记录无法转入新配对。此浏览器已保存的战报会保留。请先核对战报并导出备份。',pending?'取消配对码':'确认解除'))return
     await revoke();tab='book';break
    }
    case 'reconnect':link.connect();break
    case 'lan':await link.post('lan',{start:true,ip:arm||info.addresses[0]});break
    case 'stop':invite=null;await link.post('lan',{start:false});break
    case 'invite':invite=await link.post('invite',{});break
    case 'copy':await navigator.clipboard.writeText(invite.url);note='已复制，请勿转发给他人';break
    case 'accept':case 'deny':invite=null;await link.post('approve',{allow:act==='accept',code:arg});break
    case 'revoke':if(confirm('解除该设备的读取权限？'))await link.post('revoke',{id:arg});break
   }
  }catch(err){note=err.message}
  if(['point','select','latest','preview','demo','exit','tab','focus','delete','reset'].includes(act))fromTrend=act==='point'
  draw()
  if(act==='tab'&&priorTab!==tab){
   for(const section of root.querySelectorAll('.jrPanel > :is(.jrGrid,.jrSummary,.jrCols,.jrBlock,.jrTemporary,.jrAdvice)')){
    section.classList.add('jrSectionIn')
   }
  }
  if(['tab','settings','exit','preview','temporary','history','local','focus'].includes(act))
   root.querySelector('.jrNav .on,.jrHome button')?.focus({preventScroll:true})
  if(act==='point'||act==='select'||act==='latest'){
   const heading=root.querySelector('.jrRecap h2')
   if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
  }
  if(['select','latest','point','focus','settings','demo','exit','preview'].includes(act)){
   root.scrollTop=0
   if(act==='latest'||act==='demo')root.querySelector('.jrScroll')?.scrollTo(0,0)
  }
  if(act==='point')focusDps()
 }
 window.addEventListener('load',()=>{
  entry()
  root.addEventListener('close',()=>{
   if(root.open)return
   operation++;downloads=[];trial.cancel();chart?.stop();chart=null;index=null;moreRows=null;ownerPanel?.stop();link.focus?.(false)
  })
  link.init(()=>{if(root.open)draw()})
  if(preview||link.mobile||link.pairing||ownerPanel?.binding||location.search==='?hunts'&&location.hash.length<=5)open()
 },{once:true})
 return {open,draw,watch(){},manage(){
  if(demo&&!incoming)leavePreview()
  tab='manage';open()
 }}
})()
