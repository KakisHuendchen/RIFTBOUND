// SPDX-License-Identifier: GPL-3.0-or-later
const huntUI=(()=>{
 const core=archiveCore,link=archiveLink
 const root=document.createElement('dialog');root.id='rbJournal';root.setAttribute('aria-label','狩猎档案');document.body.append(root)
 const h=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
 const button=(id,text,c='',arg='')=>`<button type="button" data-do="${id}" data-arg="${h(arg)}" class="${c}">${text}</button>`
 const pct=v=>v==null?'—':+v.toFixed(1)+'%'
 const number=n=>n==null?'—':n.toFixed(1)
 const time=ms=>Math.floor(ms/60000)+'′'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'″'
 const date=at=>new Date(at).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
 const select=(key,title,items,v)=>`<select data-key="${key}" aria-label="${title}">${items.map(([id,name])=>`<option value="${h(id)}" ${v===id?'selected':''}>${h(name)}</option>`).join('')}</select>`
 const filters={species:'',tier:'',weapon:'',metric:'dps',scope:'one'}

 const preview=!!document.querySelector('meta[name="rb-preview"]')
 const beta=link.host?'':'<span class="jrBeta">Beta</span>'
 let tab='book',selected='',demo=preview?core.examples():null,note='',invite=null,limit=16,expanded=false,arm=''
 const title={book:'单场战报',counts:'狩猎统计',trend:'成长曲线',manage:'数据与设备'}
 const list=()=>demo||link.list
 const outcome={success:'任务完成',failed:'任务失败',abandoned:'中途退出'}
 let lastEnd='',showHistory=false

 const viewTarget=()=>groups[target][0],viewWeapon=()=>types[w]
 function entry(){
  const nav=document.querySelector('header nav')
  nav.querySelector('#reportEntry').insertAdjacentHTML('afterend','<button type="button" id="rbArchive">狩猎档案'+beta+'</button>')
  $('rbArchive').onclick=open
  if($('handNav')&&!$('mJournal')){
   $('mMenu').insertAdjacentHTML('beforebegin','<button id="mJournal" type="button" aria-label="狩猎档案'+(beta?' Beta':'')+'">档案'+beta+'</button>')
   $('mJournal').onclick=open
  }
 }
 const trial=createJournalTrial({core,root,list,filters,button,select,h,pct,number,draw})
 function open(){link.focus?.(true);reportUI.close();rift.close();trial.reset();draw();if(!root.open){root.showModal();root.querySelector('button')?.blur()};root.scrollTop=0}
 function clearFilters(){trial.reset();Object.assign(filters,{species:'',tier:'',weapon:''});limit=16}
 function options(values,all){return [['',all],...[...new Set(values)].map(v=>[v,v])]}
 function filtered(data){return data.filter(r=>(!filters.weapon||r.weapons.includes(filters.weapon))&&r.targets.some(t=>(!filters.species||core.species(t)===filters.species)&&(!filters.tier||t.split(' / ')[1]===filters.tier)))}
 function filterBar(data){
  return `<div class="jrTools">${select('species','怪物',options(data.flatMap(r=>r.targets.map(core.species)),'全部怪物'),filters.species)}
   ${select('tier','个体',options(data.flatMap(r=>r.targets.map(t=>t.split(' / ')[1])),'全部个体'),filters.tier)}
   ${select('weapon','武器',options(data.flatMap(r=>r.weapons),'全部武器'),filters.weapon)}
   ${button('reset','重置','textBtn')}<small>${filtered(data).length} 场</small></div>`
 }
 function overview(r){
  const [name,tier]=(r.targets[0]||'目标未识别 / 个体未知').split(' / '),art=r.targets.length?plates.studioAsset(name):null
  return `<section class="jrHero">${art?`<img alt="" src="${h(art)}">`:''}
  <div><small>${date(r.at)}　 /　${outcome[r.result]}</small>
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
  const row=x=>`<div class="jrSkill"><strong>${core.labels[x.key]}</strong><div class="jrTrack">${expanded?x.spans.map(([a,b])=>`<i title="${time(a)} – ${time(b)}" style="left:${a/r.duration*100}%;width:${(b-a)/r.duration*100}%"></i>`).join(''):`<i style="width:${x.coverage}%"></i>`}</div><b>${pct(x.coverage)}</b><small>${time(x.active)}</small></div>`
  const names=Object.entries(core.labels).filter(([key])=>key!=='rage').map(([,name])=>name)
  return `<section class="jrBlock"><div class="jrLine"><h3>技能覆盖率</h3>${rows.length?button('timeline',expanded?'收起时间轴 ↑':'查看时间轴 ↓','textBtn'):''}</div>
   ${effects.map(row).join('')||'<p>本场没有记录到个人技能的生效时段。'+(r.result==='success'?'旧版战报缺少的时段无法补算。':'')+'</p>'}
   ${rage?'<div class="jrMonsterState"><small>怪物状态 · 不代表挑战者已生效</small>'+row(rage)+'</div>':''}
   ${expanded&&rows.length?`<div class="jrAxis"><span>0′00″</span><span>${time(r.duration/2)}</span><span>${time(r.duration)}</span></div>`:''}
   <small>按任务时长计算，每项重叠时段只算一次。未测得的技能不按 0% 处理。</small>
   <details class="jrSupported"><summary>可识别的 ${names.length} 个技能状态</summary><p>${names.join('、')}</p>
   <small>只显示 HunterPie 记录到生效时段的项目。装备了某项技能，不一定会产生计时事件。</small></details></section>`
 }
 function book(data){
  const subset=filtered(data),r=subset.find(x=>x.id===selected)||subset[0]
  if(!r)return filterBar(data)+'<p class="jrEmpty">没有符合条件的记录，请调整筛选。</p>'
  return filterBar(data)+`<div class="jrGrid"><aside><div class="jrLine"><h3>任务记录</h3>${button('latest','最新 ↓','textBtn')}</div><div class="jrScroll">
  ${subset.slice(0,limit).map(x=>{
   const [m,t]=x.targets[0].split(' / ')
   return button('select',`${portraits.logo(m,t)}<span><strong>${h(m)} <small>${h(t)}</small></strong><small>${date(x.at)} · ${h(x.weapons.join(' / ')||'未知')}</small></span><b>${number(x.dps)}<small>DPS</small></b>`,'jrEntry'+(x===r?' chosen':''),x.id)
  }).join('')}${subset.length>limit?button('more','更多记录 ↓','textBtn'):''}</div></aside>
  <article>${overview(r)}${timeline(r)}${trial.render(r)}
  ${link.admin||link.cloud||demo?button('delete',demo?'从预览移除':'删除这场记录','textBtn',r.id):''}</article></div>`
 }
 function counts(data){
  const {arms,monsters}=core.stats(data)
  const render=(name,values,k)=>`<section class="jrBlock"><h3>${name}</h3>${values.map(([n,count])=>button('focus',`${k==='species'?portraits.logo(n):''}<strong>${h(n)}</strong><div class="jrTrack"><i style="width:${count*100/(values[0][1]||1)}%"></i></div><b>${count}</b>`,'jrRank',k+'|'+n)).join('')}</section>`
  return `<div class="jrSummary">${[['成功任务',data.length],['已记录武器种类',arms.filter(a=>a[1]).length],['狩猎总数',monsters.reduce((n,a)=>n+a[1],0)]].map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
   <p>每场每种已识别的武器计一次。未切换出的副武器可能无法识别。怪物按头数统计，合并同种个体。</p>
   <div class="jrCols">${render('武器场次',arms,'weapon')}${render('怪物狩猎数量',monsters,'species')}</div>`
 }
 function trend(data){
  const subset=filtered(data).slice().reverse()
  const k=filters.metric,metrics=[['dps','个人 DPS'],['duration','任务用时'],...Object.entries(core.labels).filter(([key])=>data.some(r=>Object.hasOwn(r.states,key))).map(([key,name])=>[key,name+'覆盖率'])]
  const values=subset.map(r=>({r,v:['dps','duration'].includes(k)?r[k]:core.rows(r).find(x=>x.key===k)?.coverage})).filter(a=>a.v!=null)
  const show=v=>k==='dps'?number(v):k==='duration'?time(v):pct(v)
  const top=filterBar(data)+`<section class="jrBlock"><div class="jrLine"><h3>成长曲线</h3>${select('metric','查看指标',metrics,k)}</div>`
  if(!values.length)return top+'<p>没有符合条件的实测值。</p></section>'
  const nums=values.map(a=>a.v),min=nums.reduce((a,b)=>Math.min(a,b)),max=nums.reduce((a,b)=>Math.max(a,b))
  const pts=values.map(({v},i)=>[values.length===1?360:20+i*680/(values.length-1),max===min?110:195-170*(v-min)/(max-min)])
  const recent=nums.slice(-10),avg=recent.reduce((s,v)=>s+v,0)/recent.length
  return top+`<div class="jrSummary">${[['最新',nums.at(-1)],['最佳',k==='duration'?min:max],['近 '+recent.length+' 场平均',avg]].map(([label,v])=>`<div><small>${label}</small><b>${show(v)}</b></div>`).join('')}</div>
  <div class="jrChart"><svg viewBox="0 0 720 220" role="img" aria-label="由左至右，按任务完成时间排序">
  ${[25,110,195].map(y=>`<path d="M20 ${y}H700" stroke="#d9d6cc" stroke-dasharray="5 5"/>`).join('')}
  <polyline points="${pts.join(' ')}" stroke="#bf361d" stroke-width="3.5" fill="none" stroke-linejoin="round"/>
  ${pts.map(([x,y],i)=>`<circle data-do="point" data-arg="${values[i].r.id}" cx="${x}" cy="${y}" r="${pts.length>60?3:6}" stroke="#fff" stroke-width="2" fill="#bb381c"><title>${date(values[i].r.at)} · ${show(values[i].v)}</title></circle>`).join('')}</svg>
  <div class="jrLine"><small>${date(values[0].r.at)}</small><small>${date(values.at(-1).r.at)}</small></div></div>
  <p>只统计有读数的场次。多武器、多目标任务展示整场数值，不拆分到单把武器或单只怪物。</p>
  ${values.slice(-limit).reverse().map(({r,v})=>button('point',`<small>${date(r.at)}</small> <span>${h(r.targets[0])} · ${h(r.weapons.join(' / '))}</span><b>${show(v)} ↗</b>`,'jrPoint',r.id)).join('')}${values.length>limit?button('more','更多记录'):''}</section>`
 }
 const privacy='每场结束时向本机发送一次本人战报，包括武器、目标、用时、伤害、DPS 和技能生效区间。成功才存档。失败或中途退出只在内存中临时显示，已配对的在线设备也可查看。下一场结算或停止接收后清除。不会传送队友信息、角色名、账号或游戏存档。成功记录保存在本机及已授权设备，备份文件为明文。HunterPie 自带的线上上传由其独立设置控制。'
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
 const cloudPrivacy=`<p>输入配对码即同意在每场结算后发送本人的武器、目标、用时、伤害、DPS 和技能生效区间。不会发送队友数据、角色名、账号或游戏存档。HunterPie 本身的联网选项独立管理。</p>
  <p>成功战报由中转服务暂存，最多 7 天。此浏览器保存成功后，服务器删除战报，短期保留去重摘要。失败和退出仅在内存临时保留最新一场，最长 24 小时，不计入历史。解除配对会删除待收战报。</p>
  <p>请使用自己的常用浏览器。更换浏览器或清除网站数据可能丢失记录和配对信息。可从「数据与设备」导出明文备份，请妥善保管。</p>`
 function syncGuide(){
  const file=document.querySelector('meta[name="rb-component"]')?.content
  const download=file==='./downloads/07/RIFTBOUND-07-HunterPie-win-x64.zip'?`<div><a class="jrGet" href="${file}" download>下载 07 同步版 ↓</a><small><a href="${file}.sha256" download>校验 SHA-256</a></small></div>`:'<a class="jrGet" href="https://jolly-oasis-9ppt.here.now/?hunts" target="_blank" rel="noopener noreferrer">到官网获取 07 ↗</a>'
  return `<section class="jrBlock jrSetup">
   <div class="jrPackage"><div><h3>用 HunterPie 自动记录</h3><p>Windows 10 / 11 x64　·　.NET 10 桌面运行时 x64</p></div>${download}</div>
   <p class="jrWarning">07 是集成同步组件的独立 HunterPie 副本，非官方、未签名，尚待 Windows 游戏内验证。遇到安全拦截请停止运行，保留系统防护。</p>
   <ol>
   <li><strong>解压到新文件夹</strong><p>完全退出旧版和原版 HunterPie，包括托盘。解压 07，打开新文件夹里的 HunterPie.exe。请勿覆盖原版目录。</p></li>
   <li><strong>首次输入一次配对码</strong><p>官网会自动打开。在 HunterPie 输入官网显示的六位码，确认授权。以后直接开这份 HunterPie，打猎时网页可以关闭。</p></li>
   <li><strong>回到官网看战报</strong><p>结算后用配对时的浏览器打开官网，战报会自动保存到该浏览器。打开「狩猎档案」，选择自己的配装试算。</p></li>
   </ol>
   <p>06 只在游戏电脑记录。旧战报可导出后在本页预览。配装和示例无需下载。</p>
  </section><details class="jrBlock jrPrivacy"><summary>上传哪些内容？什么时候删除？</summary>${cloudPrivacy}</details>`
 }
 function syncSettings(data){
  return `<section class="jrBlock"><h3>HunterPie 07　·　${link.state.info.paired?'已配对':'已解除'}</h3>
   <p>保存在此浏览器的成功战报共 ${data.length} 场。导出备份供换机或留存。解除配对后仍可在本机查看。</p>
   <div class="jrTools">${button('export','导出备份')}${button('import','预览备份')}${button('clear','清空本地记录','danger')}${link.state.info.paired?button('unlink','解除配对','danger'):''}</div></section>
   <section class="jrBlock"><h3>数据与隐私</h3>${cloudPrivacy}</section>${link.state.info.paired?'':syncGuide()}`
 }
 function welcome(){
  return `<section class="jrHero jrWelcome">
   <img alt="" src="${plates.studioAsset('锁刃龙')}">
   <div><small>个人战报　 /　《怪物猎人：荒野》</small>
   <h2>复盘每一次狩猎</h2>
   <p>查看个人 DPS 和技能覆盖率，选一套自己的配装试算。<br>按武器和怪物统计场次，追踪输出变化。</p>
   <div class="jrStart">${button('preview','体验示例战报 →','accent')}${button('import','导入战报备份')}</div>
   <small>支持 RIFTBOUND 导出的 JSON 文件。只在当前页面预览，刷新后清除。</small></div>
  </section>
  ${link.cloud?'':'<p class="jrNotice">此页面可体验示例、预览备份。使用 07 自动收取战报，请回到配对时打开的官网。</p>'}
  ${syncGuide()}`
 }
 function intro(){
  if(link.cloud&&!demo)return `<section class="jrHero jrReady"><img alt="" src="${plates.studioAsset('锁刃龙')}"><div><small>RIFTBOUND　 /　 HUNTERPIE 07</small><h2>配对成功</h2><p>现在可以关闭网页，打开这份 HunterPie 去狩猎。<br>下一次打开官网，最新战报会自动收取。</p>${button('preview','体验示例战报 →','accent')}</div></section><section class="jrBlock"><h3>收刀后，回来看看这一局</h3><p>个人 DPS、技能生效时间和配装试算都在「单场战报」。成功战报请在 7 天内打开此浏览器领取。</p></section>`
  if(link.portable&&link.admin)return connection()+'<section class="jrBlock"><h3>数据与隐私</h3><p>'+privacy+'</p></section>'
  return `<div class="jrHero jrIntro"><img alt="" src="${plates.studioAsset('锁刃龙')}"><div><small>RIFTBOUND　 /　 FIELD NOTES</small><h2>狩猎档案</h2><p>查看自己的 DPS、技能覆盖率和成长曲线。</p>${button('preview','体验示例战报 →','accent')}</div></div>
   ${connection()}
   <section class="jrBlock"><h3>数据与隐私</h3><p>${privacy}</p></section>`
 }
 function manage(data){
  if(link.cloud&&!demo)return syncSettings(data)
  if(!link.host)return `<section class="jrBlock"><h3>${data[0]?.source==='hunterpie'?'备份预览':'示例数据'} · ${data.length} 场</h3>
   <p>记录只在当前页面保留。退出预览或刷新页面即可清除，不影响原文件和电脑上的战报。导入时会按编号去重，示例与真实战报分开预览。</p>
   <div class="jrTools">${button('export','导出备份')}${button('import','导入备份')}</div></section>`
  const {info,offline}=link.state
  const receive=link.portable?(info.enabled?button('enable','停止接收并解除本机配对','danger'):info.localCode?'':'<small>已停止接收。重新启动 RIFTBOUND 可再次配对。</small>'):button('enable',info.enabled?'停止接收结算':'同意并开启本机接收','accent')
  let html=`<section class="jrBlock"><h3>数据与隐私</h3><p>${privacy}</p>
   ${link.admin&&!demo&&info.mode&&!info.syncIssue?receive:''}${link.mobile?'<p>'+(offline?'已缓存离线页面。':'离线页面尚未就绪，需要受信任的 HTTPS 连接。')+' 清除浏览器数据可能移除副本。</p>':''}</section>
   <section class="jrBlock"><h3>狩猎记录 · ${data.length} 场</h3><div class="jrTools">${button('export','导出备份')}${!link.mobile?button('import','导入备份'):''}${button('clear',link.mobile?'清除手机副本':'清空记录','danger')}</div><p>导入会按编号去重。模拟与真实记录分开保存。手机副本在再次连接电脑后可重新同步。</p></section>`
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
  const data=list(),{info,status,online,code}=link.state
  const label=demo?(demo[0]?.source==='hunterpie'?'备份预览':'示例数据'):link.cloud?info.paired?(online?'已配对 · 自动同步':'已配对 · 本地记录'):'本地记录':!link.host?'未连接':(info.mode==='demo'||link.host==='mobile-demo'||data[0]?.source==='demo'?'模拟库 · ':'')+(online?(link.mobile?'已配对':info.syncIssue?'仅网页模式':info.enabled?'本机接收已开启':'本机服务'):'离线')
  const y=root.querySelector('.jrScroll')?.scrollTop||0,x=root.querySelector('.jrScroll')?.scrollLeft||0
  const temp=!demo&&!code&&link.state.temporary
  const endId=temp?.id||''
  if(lastEnd!==endId){
   lastEnd=endId;showHistory=false
   if(tab==='book'&&!demo){root.scrollTop=0;expanded=false;note=''}
  }
  const viewing=temp&&tab==='book'&&(!showHistory||!data.length)
  const banner=temp?`<div class="jrLine jrEnd" role="status"><div><strong>${outcome[temp.result]} · 临时战报</strong><small>不计入历史和统计。下场结算或停止接收后清除。</small></div>
   ${viewing?(data.length?button('history','查看成功记录','textBtn'):''):button('temporary','查看临时战报','textBtn')}</div>`:''
  const body=code?`<section class="jrBlock"><h3>核对配对码　${code}</h3><p>请在电脑确认配对，仅授权自己的设备。</p></section>`:tab==='manage'?manage(data):viewing?temporaryView(temp):!data.length?(temp?'<p>还没有成功记录。</p>':intro()):tab==='counts'?counts(data):tab==='trend'?trend(data):book(data)
  if(link.portable&&link.admin&&online&&info.localCode){
   root.innerHTML=`<div class="jrWrap jrFirst"><div class="jrTop"><div><small>RIFTBOUND　 /　 HUNT LOG 06 · 便携版</small><h1>狩猎档案</h1></div></div>
    ${localPair()}
    <section class="jrBlock"><h3>配对后会发生什么？</h3>
     <p>输入配对码，即同意在这台电脑上记录自己的战报。每场结束后接收一次，记录你的武器、目标、用时、伤害、DPS 和技能生效时段。不会上传到公网。</p>
     <p>只保存成功战报，失败和退出仅临时显示。以后双击 RIFTBOUND.exe 就会自动接收。可在「数据与设备」中解除配对。</p></section></div>`
   return
  }
  if(link.cloud&&code){
   root.innerHTML=`<div class="jrWrap jrFirst"><div class="jrTop"><div><small>RIFTBOUND　 /　 HUNTERPIE 07</small><h1>狩猎档案${beta}</h1></div></div>
   <section class="jrHero jrLocalPair"><img alt="" src="${plates.studioAsset('锁刃龙')}"><small>首次配对　 /　 5 分钟内有效</small><h2>在 HunterPie 输入配对码</h2><strong class="jrLocalCode">${h(code)}</strong><p>只在你刚打开的同步版里输入，请勿转发。<br>配对完成后，官网会自动收取你的战报。</p></section>
   ${status?`<p class="jrNotice" role="alert">${h(status)} ${button('reconnect','重新连接')}</p>`:''}
   <section class="jrBlock"><h3>确认后会发生什么？</h3>${cloudPrivacy}${button('unlink','取消配对','textBtn')}</section></div>`
   return
  }
  const version=!link.host?'HUNT LOG 07':link.portable?'HUNT LOG 06 · 便携版':'HUNT LOG 06 · 本机服务'
  const landing=!link.host&&!demo&&!(link.cloud&&(info.paired||data.length))
  const top=`<div class="jrLine jrTop"><div><small>RIFTBOUND　 /　 ${version}</small><h1>狩猎档案${beta}</h1></div><div class="jrTools">${landing?'':'<small>'+label+'</small>'}${button('back',link.host?'返回主界面 ↗':'返回配装 ↗')}</div></div>`
  if(landing&&info.starting&&!status){root.innerHTML=`<div class="jrWrap">${top}<p role="status">正在准备配对码…</p></div>`;return}
  if(landing){
   root.innerHTML=`<div class="jrWrap jrHome">${top}${note||status?`<p role="alert" class="jrNotice">${h(note||status)}</p>`:''}${welcome()}</div>`
   return
  }
  root.innerHTML=`<div class="jrWrap">${top}
  <div class="jrNav">${Object.entries(title).map(([id,t])=>button('tab',t,tab===id?'on':'',id)).join('')}</div>
  ${(link.host||link.cloud&&info.paired&&status)&&!online&&!code?button('reconnect','重新连接','textBtn'):''}
  ${demo||info.mode==='demo'?`<div class="jrLine jrDemo"><small>${demo?.[0]?.source==='hunterpie'?'备份预览 · 刷新后清除':'模拟数据 · 不计入真实战绩'}</small><div>${demo?button('exit',demo[0]?.source==='hunterpie'?'退出预览':'退出示例','textBtn'):''}${demo?.[0]?.source==='hunterpie'?'':button('demo','模拟当前配装结算 ＋','textBtn')}</div></div>`:''}
  ${info.pending?`<section class="jrBlock"><h3>新设备请求配对　${info.pending}</h3><p>仅当手机显示的数字相同才允许。</p>${button('accept','确认配对','accent',info.pending)} ${button('deny','拒绝','',info.pending)}</section>`:''}
  ${info.syncIssue&&online&&!demo?`<p role="status" class="jrNotice">${h(info.syncIssue)}</p>`:''}${note||status?`<p role="status" class="jrNotice">${h([note,status].filter(Boolean).join('　'))}</p>`:''}${banner}${tab==='book'?trial.undoButton():''}${body}</div>`
  if(root.querySelector('.jrScroll'))root.querySelector('.jrScroll').scrollTo(x,y)
 }
 function download(data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'riftbound-2',records:data})],{type:'application/json'}))
  a.download='RIFTBOUND-'+new Date().toISOString().slice(0,10)+'.json';a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 async function restoreData(file){
  if(!file)return
  try{
   if(file.size>64000000)throw Error('文件超过 64 MB')
   let obj
   try{obj=JSON.parse(await file.text())}catch{throw Error('无法读取备份，请选择 RIFTBOUND 导出的 JSON 文件。')}
   if(obj?.format!=='riftbound-2'||!Array.isArray(obj.records))throw Error('无法识别的备份')
   if(!obj.records.length)throw Error('这份备份里还没有战报。')
   const records=obj.records.map(core.validate)
   if(link.admin&&!demo){const result=await link.post('import',{format:obj.format,records});note='已新增 '+result.added+' 场'}
   else{
    const all=[...list(),...records]
    if(new Set(all.map(r=>r.source)).size>1)throw Error('示例和真实战报不能混合，请分开预览。')
    demo=[...new Map(all.map(r=>[r.id,r])).values()].sort((a,b)=>b.at-a.at)
    clearFilters();tab='book';selected='';expanded=false
    note='已在当前页面载入备份，刷新后清除。'
   }
  }catch(e){note=e.message}draw();root.scrollTop=0
 }
 root.onchange=e=>{
  const k=e.target.dataset.key
  if(k==='ip'){arm=e.target.value;return}
  if(trial.change(k,e.target.value)){draw();return}
  if(!Object.hasOwn(filters,k))return
  filters[k]=e.target.value
  if(k!=='metric'){trial.reset();selected='';limit=16}
  note='';draw()
 }
 root.onclick=async e=>{
  const el=e.target.closest('[data-do]');if(!el)return
  const {do:act,arg}=el.dataset
  const {info}=link.state
  note=''
  try{
   switch(act){
    case 'back':root.close();return
    case 'tab':tab=arg;if(tab==='book')showHistory=false;limit=16;root.scrollTop=0;break
    case 'temporary':case 'history':showHistory=act==='history';tab='book';expanded=false;root.scrollTop=0;break
    case 'preview':
     if(link.admin&&info.mode==='demo'){await link.post('samples',{});demo=null}
     else demo=core.examples()
     clearFilters();tab='book';break
    case 'exit':demo=null;clearFilters();selected='';expanded=false;tab='book';break
    case 'settings':tab='manage';break
    case 'reset':clearFilters();selected='';break
    case 'select':case 'point':trial.reset();selected=arg;tab='book';showHistory=true;break
    case 'latest':trial.reset();selected='';break
    case 'more':limit+=40;break
    case 'focus':clearFilters();{const [k,n]=arg.split('|');filters[k]=n}tab='book';selected='';showHistory=true;break
    case 'timeline':expanded=!expanded;break
    case 'apply':case 'trialTime':case 'loadTrial':case 'trialImport':case 'editGear':case 'undo':
     if(arg)selected=arg
     await trial.action(act,arg);return
    case 'demo':
     if(training())throw Error('请先选择一个狩猎目标')
     if(demo)demo.unshift(core.example(demo.length,viewTarget(),viewWeapon()))
     else await link.post('demo',{target:viewTarget(),weapon:viewWeapon()})
     tab='book';selected='';clearFilters();break
    case 'import':{const f=document.createElement('input');f.type='file';f.accept='.json';f.onchange=()=>restoreData(f.files[0]);f.click();return}
    case 'export':download(list());return
    case 'delete':case 'clear':
     if(!confirm(demo?'从当前预览移除？原始备份文件不会改变。':act==='delete'?'删除这场记录？':'确认清空当前记录？此操作不可撤销。'))return
     if(demo){demo=arg?demo.filter(x=>x.id!==arg):[];if(!demo.length)demo=null}
     else if(link.cloud)await link.remove(arg)
     else if(link.mobile)link.erase()
     else if(link.admin)await link.post('delete',{id:arg,all:!arg})
     selected='';clearFilters();break
    case 'enable':
     if(link.portable&&!confirm('停止自动接收并解除本机配对？已保存的战报会保留，下次启动需要重新配对。'))return
     await link.post('enable',{accept:!info.enabled});break
    case 'unlink':
     if(!confirm('解除这台电脑的配对并删除服务器上尚未领取的战报？已保存在此浏览器的记录会保留。'))return
     await link.revoke();tab='book';break
    case 'reconnect':link.connect();break
    case 'lan':await link.post('lan',{start:true,ip:arm||info.addresses[0]});break
    case 'stop':invite=null;await link.post('lan',{start:false});break
    case 'invite':invite=await link.post('invite',{});break
    case 'copy':await navigator.clipboard.writeText(invite.url);note='已复制，请勿转发给他人';break
    case 'accept':case 'deny':invite=null;await link.post('approve',{allow:act==='accept',code:arg});break
    case 'revoke':if(confirm('解除该设备的读取权限？'))await link.post('revoke',{id:arg});break
   }
  }catch(err){note=err.message}
  draw()
  if(['select','latest','point','focus','settings','demo','exit','preview'].includes(act)){
   root.scrollTop=0
   if(act==='latest'||act==='demo')root.querySelector('.jrScroll')?.scrollTo(0,0)
  }
 }
 window.addEventListener('load',()=>{
  entry()
  root.addEventListener('close',()=>link.focus?.(false))
  link.init(()=>{if(root.open)draw()})
  if(preview||link.mobile||link.pairing||location.search==='?hunts'&&location.hash.length<=5)open()
 },{once:true})
 return {open,draw,watch(){}}
})()
