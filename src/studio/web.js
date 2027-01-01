const {backupLimits}=require('./model')
const session=require('./session'),ic=require('./icons'),poster=require('./poster'),pako=require('./pako')
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const css=RB_CSS,logo=RB_LOGO
const b=(label,key,v='',cl='',glyph='',attrs='')=>`<button type="button" class="btn ${cl}" data-k="${key}" data-v="${v}"${attrs}>${glyph?ic(glyph,16):''}${label}</button>`
const tag=t=>`<span class="tag">${escape(t)}</span>`
const row=(x,c='')=>`<div class="row ${c}">${x}</div>`
const split=(a,t,cl='')=>`<div class="split ${cl}">${a}${t}</div>`
const letter=k=>`<i class="letter l${'ABC'.indexOf(k)}">${k}</i>`
const tabs=(list,idx,k)=>row(list.map((s,i)=>b(escape(s),k,i,i===idx?'active':'','',' aria-pressed="'+(i===idx)+'"')).join(''),'tabs')
const tip=t=>`<div class="empty">${escape(t)}</div>`
const search=(name,value,placeholder)=>`<label class="search">${ic('search',18)}<input data-field="${name}" type="search" placeholder="${placeholder}" value="${escape(value)}"></label>`
const brand=`<div class="brandline"><img class="logo" src="${logo}"><i class="brand">RIFTBOUND</i></div>`
function dl(src,name){const a=document.createElement('a');a.href=src;a.download=name;document.body.appendChild(a);a.click();a.remove()}
function downloadBackup(text,name){
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain'}))
 try{dl(url,name)}finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
}
function selectFile(accept,multiple=false){return new Promise(resolve=>{
 const f=document.createElement('input');f.type='file';f.accept=accept;f.multiple=multiple;f.onchange=()=>resolve(multiple?[...f.files]:f.files[0]);f.oncancel=()=>resolve(null);f.click()
})}
let pendingReader
function readDecoder(){
 if(window.RBDecodeQR)return Promise.resolve(window.RBDecodeQR)
 if(!pendingReader)pendingReader=new Promise((ok,fail)=>{
  const script=document.createElement('script')
  const retry=()=>{script.remove();pendingReader=null;fail(Error('识码组件载入失败，请重试或粘贴配装码'))}
  script.src='RB_READER_URL'
  script.onerror=retry
  script.onload=()=>typeof window.RBDecodeQR==='function'?ok(window.RBDecodeQR):retry()
  document.head.append(script)
 })
 return pendingReader
}
async function scan(){
 const f=await selectFile('image/*');if(!f)return ''
 if(f.size>18000000)throw Error('请选择小于 18MB 的分享图片')
 const url=URL.createObjectURL(f)
 try{
  const [img,qrRead]=await Promise.all([loadImage(url),readDecoder()])
  const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
  const r=Math.min(1,3000/Math.max(img.width,img.height));c.width=img.width*r;c.height=img.height*r;ctx.drawImage(img,0,0,c.width,c.height)
  for(const corner of [true,false]){
   const w=corner?Math.floor(c.width*.5):c.width,h=corner?Math.min(w,c.height):c.height
   const im=ctx.getImageData(c.width-w,c.height-h,w,h)
   const code=qrRead(im.data,w,h,{inversionAttempts:'dontInvert'})
   if(code)return code.data
  }
  throw Error('未识别二维码，请用清晰原图或粘贴配装码')
 }finally{URL.revokeObjectURL(url)}
}
const loadImage=src=>new Promise((ok,fail)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>fail(Error('无法读取图片'));i.src=src})
const art=(img,title='')=>`<div class="dragon"><div class="stripe"></div><i>${escape(title)}</i>${img?'<img src="'+img+'">':''}</div>`
const toggle=(label,note,on,key)=>split(`<div><b>${escape(label)}</b><small>${escape(note)}</small></div>`,b(`<span class="sw ${on?'on':''}"></span>`,key,'','plain','',` aria-label="${escape(label)}" aria-pressed="${!!on}"`),'setting')
const fill=(t,k,v='',glyph='')=>b(t,k,v,'solid grow',glyph)
const strip=(s)=>row(s,'tools')
const star=(x,key='star')=>b(ic('star',18,x.star),key,x.id,'plain '+(x.star?'orange':''),'',' aria-label="收藏 '+escape(x.name)+'" aria-pressed="'+!!x.star+'"')
const slots=x=>`<div class="slots">${x.slots.map(n=>'<span>'+escape(n)+'</span>').join('')}</div>`
const back=b('返回','back','','plain','left')
const extra=()=>b('录入装备','choose',1,'solid','plus')
const newBuild=b('保存当前配装','save','','solid','plus')
function details(x,mob){
 if(!x)return ''
 return `<aside class="detail">${x.cat===1?art(mob,'EQUIP'):''}${split('<div class="eyebrow">'+escape(x.slot)+'　/　'+escape(x.weapon||x.base)+'</div>',star(x))}
 <h2>${escape(x.name)}</h2>${split('<span>'+escape(x.base)+'</span>',slots(x))}
 ${x.cat===1?`<div class="numbers">${[['攻击力',x.raw],['会心率',x.af],[x.el+'属性',x.elem]].map(a=>'<div><small>'+escape(a[0])+'</small><i>'+escape(a[1])+'</i></div>').join('')}</div>`:''}
 <p>${escape(x.desc)}</p><small>${escape(x.gems)}</small>${strip(b('改名','rename',x.id)+(x.cat===4?b('数量 ×'+x.count,'count',x.id):b('用当前部位更新','overwrite',x.id))+b('删除','delete',x.id))}${fill(x.cat===4?'选择镶嵌槽':'用于当前配装','useItem',x.id,'plus')}</aside>`
}
function lists(v,isChoose){
 return v.items.map(x=>`<button class="item ${x.id===v.item?.id?'sel':''}" data-k="${isChoose?'collect':'item'}" data-v="${x.id}"><div class="weaponicon">${ic(['','bow','shirt','charm','gem'][x.cat],24)}</div><div><b>${escape(x.name)} ${x.star?'★':''}</b><small>${escape(x.base)} · ${escape(x.slot)}</small></div><div class="raw">${x.cat===1?escape(x.raw)+'<small>会心 '+escape(x.af)+'</small>':x.cat===4?'× '+escape(x.count):escape(x.slot)}</div><b class="el">${x.cat===1?escape(x.el)+' '+escape(x.elem):''}</b>${slots(x)}<small class="erase">${escape(x.desc)}</small>${ic(isChoose?'plus':'arr',15)}</button>`).join('')+(v.total>v.items.length?b('加载更多','more','','full'):'')
}
function vault(v,img){
 const t=tabs((v.narrow?v.tabNames:v.tabs).map((t,i)=>t+' '+v.counts[i]),v.tab,'tab')
 const filters=row(search('query',v.query,'搜索装备、技能或名称')+b(escape(v.filter||'全部'),'filter','','','filter'),'filters')
 const tools=strip(b('备份与恢复','backup','','','download')+(v.tab?b('从配装录入','choose',0,'','plus')+extra():newBuild))
 const toolbar=split('<small>仅保存在此浏览器，清除数据前请导出备份。</small>',tools,'vaultactions')
 if(v.tab)return toolbar+`<section class="storage"><div>${t}${filters}${v.items.length?lists(v):tip(v.query?'没有匹配的装备':'先从当前配装录入，或从装备目录选一件。')}</div>${details(v.item,img)}</section>`
 const cards=v.items.map(x=>`<article class="kcard c${'ABC'.indexOf(x.letter)} ${x.selected?'chosen':''}">${row(b(x.letter?letter(x.letter):'<span class="unchecked"></span>','pick',x.id,'plain')+b(x.letter==='A'?'对比基准':x.selected?'取消选择':'加入对比','pick',x.id,'plain')+star(x))}
 <div class="shelfart"><div class="stripe"></div>${x.art?'<img src="'+x.art+'">':''}</div>
 <h2>${escape(x.name)}</h2>${row(escape(x.weapon)+'　/　'+escape(x.monster))}<div class="ktags">${tag(x.gun)}</div>
 ${split('<span>'+escape(x.charm)+'</span>',x.broken?b('删除','delete',x.id):b('查看配装','build',x.id,'plain','arr'),'ktail')}</article>`).join('')
 return toolbar+`<section class="shelf">${split(t,filters)}<div class="buildgrid">${cards}</div>${!cards?tip(v.query?'无匹配配装':'保存一套配装后，可与当前试算或其他存档对比。'):''}${v.total>v.items.length?b('加载更多','more','','full'):''}<div class="comparebar">${ic('compare',21)}<b>已选 ${v.selected} / 3</b><small>${v.selected===1?'与当前试算比较':v.selected?'第一套为基准':'最多选择三套配装'}</small>${fill('开始对比','compare','','right')}</div></section>`
}
function chartScale(c){
 const p=c.points,max=Math.max(...p.flat()),min=Math.min(...p.flat()),d=Math.max(1,max-min)
 const y=n=>104-86*(n-min)/d
 return {p,min,max,y,x:40+3.53*c.rate}
}
function chart(c){
 const {p,min,max,y,x}=chartScale(c)
 const col=['#22221f','#c8351b','#998974']
 return `<div class="chart">${split('<b>愤怒占比与'+c.unit+'</b>',row(p.map((_,i)=>'<span class="key l'+c.cols[i].id+'">'+c.cols[i].letter+'</span>').join('')))}
 <svg viewBox="0 0 425 136" width="100%"><g fill="#777469" font-size="11"><text x="0" y="20">${max.toFixed(0)}</text><text x="0" y="107">${min.toFixed(0)}</text><text x="38" y="127">0%</text><text x="370" y="127">100%</text></g>
 <path d="M40 18H393M40 105H393" stroke="#bbb4a6" stroke-dasharray="4 3"/><path class="marker" d="M0 6V112" transform="translate(${x})" stroke="#bbb4a6" stroke-dasharray="4 3"/>${p.map(([a,b],i)=>`<path d="M40 ${y(a)} L393 ${y(b)}" stroke="${col[c.cols[i].id]}" stroke-width="2.4"/><circle cx="${x}" cy="${y(a+(b-a)*c.rate/100)}" r="4" fill="${col[c.cols[i].id]}"/>`).join('')}</svg></div>`
}
const draftBar=v=>v.draft?split(row(letter('B')+'<b>'+(v.unsaved?'B 尚未保存':v.identical?'B 与 A 相同':'B 已另存')+'</b><small>原配装 A 已保留</small>'),row(b('返回 A','close','','','left')+b('继续修改 B','editB','','','edit')+(v.unsaved?b('另存 B','saveB','','solid','save'):'')),'draftBar'):''
function compare(v){
 const c=v.cmp,n=c.cols.length
 const choose=v.draft&&!v.hasSaved?'':b('添加方案','row',c.total,'','plus')
 if(v.single){
  const a=c.cols[0]
  return `<section class="duoStart">
   <article>${row(letter('A')+'<b>当前配装</b>'+tag(c.base.tier))}
    ${art(c.monsterImg,c.base.english)}
    ${split('<div><h2>'+escape(a.monster)+' · '+escape(a.weapon)+'</h2><small>'+escape(a.gun+' · '+c.base.move)+'</small></div>','<div><small>理论综合 '+c.unit+'</small><i>'+a.mean+'</i></div>','duoScore')}
   </article>
   <article>${row(letter('B')+'<b>对比方案</b>','orange')}
    <h2>换件装备，伤害差多少？</h2>
    <p>复制 A 到配装工坊，试换武器、防具、护石或珠子。沿用相同的战斗条件，保留原配装和存档。</p>
    ${b('复制 A 并修改 B','copyB','','solid full','copy')}
    ${row((v.hasSaved?b('从存档选择','chooseB','','grow','box'):'')+b('导入配装','import','','grow','download'))}
   </article>
  </section>`
 }
 const head=c.base,ref=`<aside>${art(c.monsterImg,head.english)}<div class="meta">${split('<h2>'+escape(head.monster)+'</h2>',tag(head.tier))}<div class="props">${[['武器',head.weapon],['招式',head.move],['计时',head.sec?head.sec+' 秒':'未计时'],['怒后目标',c.route||head.selected],['增益',c.fire]].map(([t,u])=>split('<small>'+t+'</small>','<b>'+escape(u)+'</b>')).join('')}</div>${toggle('锁定战斗条件','以 A 为基准',v.lock,'lock')}</div>
 <label class="ratio">${split('<b>愤怒时间占比</b>','<strong>'+c.rate+'%</strong>')}<input type="range" data-range="true" min="0" max="100" step="0.1" value="${c.rate}" aria-label="愤怒时间占比" aria-valuetext="${c.rate}%">${split('<small>全程怒前</small>','<small>全程怒后</small>')}</label></aside>`
 const r=(t,cells,k='')=>`<div class="ctrow ${k}"><div>${t}</div>${cells.map((x,i)=>'<div class="c'+c.cols[i].id+' '+(c.cols[i].top?'winner':'')+'">'+x+'</div>').join('')}</div>`
 const variant=split(tabs([c.total===3?'三套总览':'对比总览','逐套对比'],v.sub,'duo'),row((v.sub?b('对比 B','pickOther',1,v.pick===1?'red':'')+(c.total===3?b('对比 C','pickOther',2,v.pick===2?'red':''):''):c.total<3?choose:'')+b('装备库','vault')),'variant')
 const titles=r('切换方案',c.cols.map(x=>{
  const label=letter(x.letter)+'<span>'+escape(x.name)+'</span>'
  const picker=v.draft&&!x.id?row(label,'picker'):`<button class="plain picker" data-k="row" data-v="${x.id}">${label}${ic('down',13)}</button>`
  return picker+'<small>'+escape(x.monster+' · '+x.weapon+' · '+x.desc)+'</small>'
 }),'cname')
 const values=r('理论综合<br>'+c.unit,c.cols.map(x=>`<div class="dscore"><i>${x.mean}</i>${x.top&&c.lead.length===1?tag('最高'):''}</div><div class="scorebar"><span style="width:${x.bar}%"></span></div><small>${escape(v.narrow?x.short:x.delta)}</small>`),'cscores')
 const rows=c.lines.slice(0,v.more?undefined:v.narrow&&!v.sub?3:6).map(x=>r(escape(x.name),x.vals.map(t=>'<b>'+escape(t)+'</b>'))).join('')
 const buttons=r(b(v.more?'收起':'查看明细','expand','','plain orange'),c.cols.map(x=>row(b('载入','equip',x.id,x.top?'solid':'')+b('分享','share',x.id,'plain'))),'use')
 return draftBar(v)+`<section class="compare" style="--count:${n}">${ref}<article>${variant}${titles}${values}${rows}${buttons}<div class="overview">${chart(c)}<div class="takeaway"><div class="eyebrow">${ic('compare',16)}对比结论</div><h2>${escape(c.note)}</h2><p>${escape(c.warning||'理论输出仅供参考，实战受走位、命中与技能覆盖率影响。')}</p></div></div></article></section>`
}
const portrait=f=>'<div class="portrait" style="display:grid;place-items:center;background:#f2ece2;color:#aa371e;aspect-ratio:2.45;font-weight:700">'+escape(f.style)+'</div>'
function favorite(f,compact=false){
 const title='收藏捏脸方案 '+escape(f.name)
 return b(compact?ic('save',17,f.fav):f.fav?'已收藏':'收藏','fav',f.id,compact?'fave plain':'',compact?'':'save',' aria-label="'+title+'" aria-pressed="'+f.fav+'"')
}
function faceDetail(f){
 return `<aside class="facepreview">${portrait(f)}${split('<h2>'+f.name+'</h2>',favorite(f))}${row([f.type,...f.style.split(' ')].map(tag).join(''))}<div class="codebox">${split('<small>游戏捏脸码</small>',tag(f.flag?'本机标记失效':'待验证'))}${split('<b>'+f.code+'</b>',b(ic('copy'),'facecode',f.id,'plain','',' aria-label="复制 '+escape(f.name)+' 的捏脸码"'))}</div>${split(b('来源　'+f.site+' '+ic('up',15),'source',f.id,'plain'),b(f.flag?'撤销标记':'标记失效','bad',f.id,'plain','flag'),'source')}${row(b('使用说明','how')+fill('复制捏脸码','facecode',f.id,'copy'))}</aside>`
}
function facesUI(v){
 return `<section class="faces"><div>${split(tabs(v.ftabs,v.ftab,'faceTab'),search('faceQuery',v.faceQuery,'搜索名称、风格、来源或代码'),'lookfilter')}<div class="looks">${v.faces.map(f=>`<div class="look ${f.id===v.face.id?'hotlook':''}"><button class="plain" data-k="look" data-v="${f.id}">${portrait(f)}${split('<b>'+f.name+'</b>','<small>'+(f.flag?'标记失效':f.type)+'</small>')}</button>${favorite(f,true)}</div>`).join('')}</div>${!v.face?tip('暂无结果，换个关键词或分类试试。'):''}${split('<small>各配方详情附原始来源，尚未在游戏内核验</small>',b('使用说明','how','','plain'),'pageline')}</div>${v.face?faceDetail(v.face):''}</section>`
}
function shareUI(v){
 const p=v.poster
 return `<section class="exchange"><div class="posterarea"><i class="ghostword">LOADOUT</i><canvas id="artwork"></canvas></div><div class="exright"><div class="eyebrow">${ic('share',17)} 分享内容</div><h2>${escape(p.name)}</h2>${row([p.weapon,p.attackLabel,p.coating].filter(Boolean).map(tag).join(''))}
 <div class="scope">${split('<div><b>装备和技能</b><small>包含护石技能、机械词条与镶嵌</small></div>',ic('lock',17))}
 ${toggle('附带外部增益与触发设置',p.target+' · '+p.move,v.conditions,'conditions')}${v.conditions?toggle('海报显示理论输出','愤怒占比 '+p.rate+'%',v.withDps,'withDps'):''}</div>
 ${split('<div><b>海报主图 · '+escape(p.monster)+'</b><small>'+(p.statusName?'按异常首次触发阈值匹配':'按武器弱点匹配')+'，不改变计算目标</small></div>',b('换一只','roll','','','swap'),'paint')}
 ${strip(b('复制链接','link','','grow','link')+b('复制配装码','copy','','grow','copy')+fill('存长图','image','','download'))}<small>只分享这套配装，不包含本地装备库。跨端建议用配装码。</small></div></section>`
}
function importUI(v){
 const p=v.inc,c=v.cmp,changes=c?.lines.filter(x=>x.diff)||[]
 return `<section class="exchange"><div class="importbox"><div class="eyebrow">${ic('download')} 从朋友的分享导入</div><h2>粘贴配装码或链接</h2><textarea data-field="raw" aria-label="配装码或分享链接" spellcheck="false" placeholder="支持旧配装码、新版 RB2 配装码和网页链接">${escape(v.raw)}</textarea>${strip(b('粘贴配装码','paste','','','copy')+b('读取分享图','scan','','','image'))}<p class="orange">${escape(v.err)}</p>
 ${p?`<div class="impPreview"><div>${letter('B')}<h2>${escape(p.weapon+' · '+p.monster)}</h2><small>${escape(p.name)}</small></div>${art(p.art,p.english)}</div>`:''}</div><div class="exright"><div class="eyebrow">${ic('compare')} 导入预览</div>
 ${p?`<h2>与当前配装比较</h2>${toggle('锁定当前战斗条件','比较配装差异，不影响原始存档',v.lock,'lock')}<div class="difftable" tabindex="0" role="region" aria-label="配装差异明细">${[{name:'差异 '+changes.length+' 项',vals:['当前 A','收到 B']},...changes,{name:'综合'+c.unit,vals:c.cols.map(x=>x.mean)}].map(r=>`<div class="diffrow"><small>${escape(r.name)}</small><b>${escape(r.vals[0])}</b>${ic('right',14)}<b>${escape(r.vals[1])}</b></div>`).join('')}</div><small>${escape(c.warning)} 另存会保留原记录。</small>${strip(b('直接载入','apply')+b('加入对比','compareImported')+fill('保存为新配装','saveImported'))}`:tip('识别后会先展示差异。当前试算和已保存装备都会保留。')}</div></section>`
}
function backupUI(v){
 const counts=v.local
 const values=counts?[['已存配装',counts.builds],['装备与珠子',counts.items],['自存方案',counts.slots],['捏脸收藏',counts.favs],['失效标记',counts.bad]]:[]
 const used=values.some(([,n])=>n),stamp=webActions.lastBackup('gear')
 if(v.narrow)values.forEach((pair,i)=>pair[0]=['配装','装备','方案','收藏','失效'][i])
 const locked=v.backupError?'disabled':''
 const large=counts&&(counts.builds>backupLimits.builds||counts.items>backupLimits.items)
 const volumes=v.parts?`<div class="bkParts" role="group" aria-label="单独下载分卷">
  <strong>完整备份已包含全部 ${v.parts} 卷</strong>
  <small>保存整包即可。需要分别传输时，逐卷下载并保管全部文件。</small>
  <div>${Array.from({length:v.parts},(_,i)=>b('第 '+(i+1)+' 卷','volume',i,'','download')).join('')}</div></div>`:''
 return `<section class="rbBackup">
  <div class="bkSummary">
   <div class="bkIntro"><div class="eyebrow">LOCAL　 /　 RBK2</div><h2>本机配装库</h2><small>当前浏览器 · 仅含已保存内容</small></div>
   ${v.backupError?'<p role="alert">'+escape(v.backupError)+'</p>':'<dl>'+values.map(([n,k])=>'<div><dt>'+n+'</dt><dd>'+k+'</dd></div>').join('')+'</dl>'}
  </div>
  <div class="bkColumns">
   <article><h2>备份到文件</h2>
    <p>备份配装、装备、方案槽与捏脸标记。${large?'已超过单卷数量，导出时会自动分卷并打包为一个文件。':'数量或体积超出单卷时自动分卷。'}</p>
    <button type="button" class="btn solid" data-k="export" ${!used?'disabled':''}>${ic('download',16)}导出备份</button>
    ${volumes}
    <small>${stamp?'上次生成于 '+escape(stamp)+'，请在下载中确认文件。':used?'导出后请妥善保管文件，备份码也可复制到另一台设备。':'请先保存配装或录入装备，再导出备份。'}</small>
   </article>
   <article><h2>从备份恢复</h2>
    <p>选择整包，或一次选齐同一批次的全部分卷。也可粘贴备份码，每卷一行。</p>
    ${b('读取备份文件','file')}
    <textarea aria-label="RBK2 备份码" spellcheck="false" data-field="backups" placeholder="在这里粘贴 RBK2 备份码">${escape(v.backups)}</textarea>
    <button type="button" class="btn solid" data-k="recover" ${locked}>核对并恢复</button>
    <small>兼容旧备份。相同方案只保留一次，冲突位置保留本机内容。</small>
   </article>
   <div class="bkNote"><b>狩猎战报单独备份</b><small>配装和战报分别保存，两种备份都不包含配对凭据。</small>
    ${typeof huntUI!=='undefined'&&huntUI.manage?b('前往战报备份 ↗','journalBackup'):'<small>在「狩猎档案 → 数据与设备」导出战报。</small>'}
   </div>
  </div>
 </section>`
}
function body(v,api){
 switch(v.page){
 case 'vault':return vault(v,api.image(api.currentMonster))
 case 'compare':return compare(v)
 case 'item':return details(v.item,'')
 case 'faces':return facesUI(v)
 case 'look':return faceDetail(v.face)
 case 'share':return shareUI(v)
 case 'import':return importUI(v)
 case 'choose':return `<div class="choose">${tabs(v.tabNames.slice(1),v.tab-1,'category')}${strip(tabs(['当前装备','装备目录'],+v.fromCatalog,'from')+(v.fromCatalog&&v.tab===1?'<select data-field="w">'+v.weapons.map((t,i)=>'<option value="'+i+'" '+(i===v.w?'selected':'')+'>'+escape(t)+'</option>').join('')+'</select>':'')+search('query',v.query,'搜索名称'))}<p>从当前装备录入可保留自定义词条和镶嵌。目录中的机械武器使用示例词条。</p>${lists(v,true)||tip('没有对应装备')}</div>`
 case 'build':{const p=v.build;return `<section class="exchange"><div class="importbox">${art(p.art,p.english)}<h2>${escape(p.name)}</h2><p>${escape([p.tier,p.monster,p.weapon,p.move].join(' · '))}</p><p>${p.sec?'理论综合 DPS　'+p.average:'单轮伤害　'+p.all+'（尚未计时）'}</p>${strip(b('改名','rename',p.id)+b('删除','delete',p.id)+b('分享','share','','','share'))}</div><div class="exright">${p.detail.map(x=>'<div class="gearline">'+split('<small>'+x.slot+'</small>','<b>'+escape(x.name)+'</b>')+'<small>'+escape([x.sockets&&'孔位 '+x.sockets,x.note,x.gems].filter(Boolean).join(' / '))+'</small></div>').join('')}<p>${p.act.map(tag).join(' ')}</p>${strip(b(p.chosen?'移出对比':'加入对比','pick',p.id)+b('和当前比','vs')+fill('载入','load'))}</div></section>`}
 case 'backup':return backupUI(v)
 }
}


function launch(api,start,token,engine){
 const box=document.createElement('dialog')
 box.id='rbStudio'
 box.setAttribute('aria-label','配装与装备')
 box.style.cssText='position:fixed!important;inset:0!important;margin:0!important;max-width:none!important;max-height:none!important;width:100%!important;height:100%!important;box-sizing:border-box;overflow:auto!important;padding:0!important;border:0!important;border-radius:0!important;background:#eeebe2!important;color:#20201e!important'
 const hook=document.createElement('div'),shadow=hook.attachShadow({mode:'open'})
 box.append(hook);document.body.append(box)
 shadow.innerHTML=`<style>${css}</style><div class="rb"></div><div role="status" id="msg"></div><dialog id="options"></dialog>`
 const container=shadow.querySelector('.rb'),q=s=>shadow.querySelector(s),win=q('#options')
 const close=()=>box.close(),wide=()=>innerWidth>850
 let timeout,serial=0,drawer='',artKey='',cached=null,volumes=[],batchName='',fileRequest=0,faceScroll=0,faceId
 const msg=t=>{const m=q('#msg');m.textContent=t;m.hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>m.hidden=true,2650)}
 const clip=async t=>{try{await navigator.clipboard.writeText(t);msg('已复制')}catch{window.prompt('复制以下内容',t)}}
 async function paint(a){
  const key=a.link+':'+a.monster+':'+a.show
  if(cached&&key===artKey)return cached
  const img=await loadImage(api.image(a.monster)),canvas=document.createElement('canvas')
  poster.draw(canvas,a,img);artKey=key;cached=canvas
  return canvas
 }
 const io={...api,wide,close,msg,apply:x=>{api.apply(x);close()},face:()=>null,copy:clip,scan,
  commitMerge:run=>webActions.exclusive(()=>{
   if(!box.open||app.s.page!=='backup')throw Error('恢复已取消')
   return run()
  }),
  confirmMerge:plan=>new Promise(resolve=>{
   const stats=[['新增配装',plan.builds],['新增装备与珠子',plan.items],['填入空方案槽',plan.slots],['更新珠子数量',plan.gems],['更新收藏与标记',plan.stars+plan.marks],['跳过重复记录',plan.duplicates],['保留本机冲突方案',plan.conflicts]]
   const changes=stats.slice(0,5).some(([,v])=>v>0)
   win.onclick=null
   win.setAttribute('aria-labelledby','bkTitle')
   win.innerHTML='<form method="dialog" class="bkCheck"><h1 id="bkTitle">核对恢复内容</h1>'+
    (plan.parts?'<p>已核对同一批次的全部 '+plan.parts+' 卷。</p>':'')+
    stats.map(([key,n])=>split('<span>'+key+'</span>','<b>'+n+'</b>')).join('')+
    '<p>'+(changes?'同一种珠子取较大数量，不重复相加。确认后会写入当前浏览器。':'没有需要写入的新内容。本机数据保持不变。')+'</p>'+
    '<div class="row"><button class="btn" autofocus value="cancel">'+(changes?'取消':'返回')+'</button>'+(changes?'<button class="btn solid" value="merge">确认合并</button>':'')+'</div></form>'
   win.onclose=()=>{win.removeAttribute('aria-labelledby');resolve(win.returnValue==='merge'&&changes&&box.open)}
   win.returnValue='';win.showModal()
  }),
  confirm:async(t,s)=>confirm(t+'\n'+s),ask:async(t,s,kind)=>{
   const item=kind==='item',note=kind&&webActions.backupHint?.(item?app.m.data.items.length:app.m.builds.length,item)
   return prompt(note?t+'\n'+note:t,s)
  },help:t=>alert(t),source:url=>window.open(url,'_blank','noopener,noreferrer'),
  choose:(t,arr)=>new Promise(resolve=>{
   win.innerHTML='<h2>'+escape(t)+'</h2>'+arr.map((x,i)=>b(escape(x),'option',i,'full')).join('')+b('取消','option',-1,'full')
   win.onclick=e=>{const button=e.target.closest('button');if(button)win.close(button.dataset.v)}
   win.onclose=()=>resolve(+win.returnValue>=0?+win.returnValue:null);win.returnValue='-1';win.showModal()
  }),
  imageSave:async a=>{const canvas=await paint(a);try{
   const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(!blob)throw Error()
   const url=URL.createObjectURL(blob)
   if(!wide()&&navigator.share&&navigator.canShare){
    const files=[new File([blob],'RIFTBOUND.png',{type:'image/png'})]
    if(navigator.canShare({files})){try{await navigator.share({files});return}catch(e){if(e.name==='AbortError')return}}
   }
   dl(url,'RIFTBOUND-'+a.v.h.weapon+'.png');setTimeout(()=>URL.revokeObjectURL(url),60000)
  }catch{throw Error('保存失败，请改用配装码')}},
  paste:async()=>{try{return await navigator.clipboard.readText()}catch{return prompt('请粘贴配装码或链接')||''}},
  export:t=>{
   // One download works even where the browser blocks multiple automatic saves.
   volumes=t.startsWith('RBK2P.')?t.split('\n'):[]
   batchName='RIFTBOUND-'+new Date().toISOString().replace(/[-:.TZ]/g,'')
   downloadBackup(t,volumes.length?batchName+'-完整备份-'+volumes.length+'卷.txt':'RIFTBOUND-备份.txt')
   webActions.lastBackup('gear',true)
  }
 }
 let app
 try{app=session(engine,io,pako);app.open(start,token);box.rbCanClose=app.leaveDraft}
 catch(e){box.remove();throw e}
 const en={vault:'ARSENAL',build:'LOADOUT',compare:'COMPARE',share:'SHARE',import:'IMPORT',faces:'GALLERY',look:'DESIGN',item:'GEAR',choose:'EQUIPMENT',backup:'BACKUP'}
 let ratioFrame=null
 function cancelRatio(){
  if(ratioFrame!==null)cancelAnimationFrame(ratioFrame)
  ratioFrame=null
 }
 // Preserve native pointer capture and keyboard focus, even on a lead change.
 function paintRatio(input,c){
  const percent=c.rate+'%'
  if(input.getAttribute('aria-valuetext')===percent)return
  input.setAttribute('aria-valuetext',percent)
  q('.ratio strong').textContent=percent
  const {x,y,p}=chartScale(c),dots=shadow.querySelectorAll('.chart circle')
  q('.chart .marker').setAttribute('transform','translate('+x+')')
  c.cols.forEach((col,i)=>{
   const key='.c'+col.id,cell=q('.cscores > '+key)
   cell.querySelector('i').textContent=col.mean
   cell.querySelector('small').textContent=wide()?col.delta:col.short
   cell.querySelector('.scorebar span').style.width=col.bar+'%'
   if(cell.classList.contains('winner')!==col.top){
    shadow.querySelectorAll('.ctrow > '+key).forEach(el=>el.classList.toggle('winner',col.top))
    q('.use '+key+' [data-k="equip"]').classList.toggle('solid',col.top)
   }
   const badge=cell.querySelector('.tag')
   if(!col.top||c.lead.length!==1)badge?.remove()
   else if(!badge)cell.querySelector('.dscore').insertAdjacentHTML('beforeend',tag('最高'))
   const [a,b]=p[i]
   dots[i].setAttribute('cx',x)
   dots[i].setAttribute('cy',y(a+(b-a)*c.rate/100))
  })
  q('.takeaway h2').textContent=c.note
  const share=q('header .actions [data-k="share"]')
  if(share)share.dataset.v=c.best
 }
 function previewRatio(input){
  if(ratioFrame!==null)return
  ratioFrame=requestAnimationFrame(()=>{
   ratioFrame=null
   if(!box.open||!input.isConnected||app.s.page!=='compare')return
   try{paintRatio(input,app.previewRatio(input.valueAsNumber))}
   catch(e){msg(e.message)}
  })
 }
 async function commitRatio(input){
  cancelRatio()
  if(!box.open||!input.isConnected||app.s.page!=='compare')return
  try{
   ++serial
   await app.action('ratio',input.value)
   if(!box.open||!input.isConnected||app.s.page!=='compare')return
   const v=app.render()
   paintRatio(input,v.cmp)
   if(v.draft&&!!q('[data-k="saveB"]')!==v.unsaved){
    q('.draftBar').outerHTML=draftBar(v)
    const name=q('.cname .c1 .picker span')
    if(name)name.textContent=v.list[1].name
   }
  }catch(e){msg(e.message)}
 }
 function redraw(){
  cancelRatio()
  const v=app.render(),me=++serial;v.narrow=!wide()
  if(v.page!=='backup')volumes=[]
  v.parts=volumes.length
  box.setAttribute('aria-label',v.title)
  api.currentMonster=app.m.info(api.current()).monster
  const sub=['share','import'].includes(v.page)?tabs(['分享配装','导入配装'],v.page==='import'?1:0,'exchange'):''
  const screen=body(v,api)
  const saveCurrent=v.draft?b('保存 A','save','','','plus'):newBuild
  const desktop=`<header>${brand}${row([['返回狩猎','close'],['我的装备','vault'],['配装对比','compare'],['捏脸码库','faces']].map(([n,k])=>b(n,k,'',k===v.page?'active':'')).join(''),'tabs')}${row(b('分享','share',v.page==='compare'?v.cmp.best:'','','share')+b('导入','import','','','download')+saveCurrent,'actions')}</header>`
  const h=split(row((['vault','faces','compare','share','import'].includes(v.page)?'':back)+'<div class="rake"></div><h1>'+v.title+'</h1><i class="latin">'+en[v.page]+'</i>'),sub,'heading')
  const mobile=split(row(back+'<img class="logo" src="'+logo+'"><b>'+v.title+'</b>'),b('关闭','close','','plain','close'),'mbar')+sub
  const pos=drawer===v.page?box.scrollTop:0
  container.innerHTML=`<main class="pc ${v.narrow?'narrow':''} page-${v.page}">${v.narrow?mobile:desktop+h}${screen}<footer>RIFTBOUND　 /　 MONSTER HUNTER WILDS　 ·　 理论伤害仅供参考</footer></main>`
  drawer=v.page;box.scrollTop=pos
  if(v.poster)paint(app.shareValues()).then(c=>{if(me===serial){c.id='artwork';q('#artwork')?.replaceWith(c)}}).catch(e=>msg('海报生成失败，仍可复制配装码'))
 }
 function restoreFocus(source,from,k){
  if(!source)return
  const page=app.s.page
  if(from==='faces'&&page==='look'){
   q('[data-k="back"]')?.focus({preventScroll:true})
   return
  }
  if(from==='look'&&page==='faces'){
   box.scrollTop=faceScroll
   const card=q('.looks [data-k="look"][data-v="'+faceId+'"]')
   ;(card||q('.lookfilter .active'))?.focus({preventScroll:true})
   return
  }
  if(from!==page||!['faces','look','vault','choose','compare','backup'].includes(page))return
  const region=['.codebox','.facepreview','.looks','.heading','.actions','.use','.draftBar'].find(s=>source.closest(s))
  const parent=region?q(region):container
  const candidates=[...parent?.querySelectorAll('button[data-k]')||[]].filter(t=>t.dataset.k===k)
  const match=candidates.find(t=>t.dataset.v===source.dataset.v)
  const next=match||(page==='faces'?q('.lookfilter .active'):null)
  next?.focus({preventScroll:true})
  if(next?.closest('.tabs'))next.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 async function dispatch(k,v,source){
  try{
   const from=app.s.page
   if(k==='look'){faceScroll=box.scrollTop;faceId=+v}
   if(k==='volume'){
    if(volumes[+v])downloadBackup(volumes[+v],batchName+'-分卷-'+(+v+1)+'-共'+volumes.length+'卷.txt')
    return
   }
   if(k==='journalBackup'){
    if(!await app.leaveDraft()||!box.open)return
    close();huntUI.manage();return
   }
   if(k==='file'||k==='recover'){
    clearTimeout(timeout)
    q('#msg').hidden=true;q('#msg').textContent=''
   }
   if(k==='file'){
    const request=++fileRequest,me=serial
    const active=()=>request===fileRequest&&me===serial&&box.open&&app.s.page==='backup'
    const files=await selectFile('.txt,text/plain',true)
    if(!files?.length||!active())return
    app.s.backups='';q('[data-field="backups"]').value=''
    if(files.length>backupLimits.parts||files.reduce((n,f)=>n+f.size,0)>backupLimits.files)throw Error('文件过大或过多，请只选择一次完整备份')
    const texts=await Promise.all(files.map(async f=>(await f.text()).trim()))
    if(!active())return
    if(texts.some(t=>!t))throw Error('包含空文件，请重新选择完整备份')
    if(texts.length>1&&texts.some(t=>!t.startsWith('RBK2P.')))throw Error('多选文件时请只选同一批次的分卷')
    const code=texts.join('\n')
    app.m.previewBackup(code)
    app.s.backups=code
   }else if(k==='category')await app.action('tab',+v+1)
   else if(k==='exchange')await app.action(+v?'import':'share')
   else if(['save','saveB','saveImported','rename','delete','star','count','collect','overwrite','fav','bad','export'].includes(k)){
    const pageSerial=serial
    await webActions.exclusive(()=>{
     if(!box.open)return
     if(pageSerial!==serial)throw Error('页面内容已变化，已取消上次操作。请核对后再试。')
     return app.action(k,v)
    })
   }else await app.action(k,v)
   if(box.open){
    redraw()
    restoreFocus(source,from,k)
    if(['file','export'].includes(k))q('[data-field="backups"]')?.focus({preventScroll:true})
    if(['copyB','editB','saveB'].includes(k)){
     const edit=q('[data-k="editB"]')
     if(edit)box.scrollTop=0
     ;(edit||q('[data-k="copyB"]'))?.focus({preventScroll:true})
    }
   }
  }catch(e){msg(e.message||'这次操作未完成')}
 }
 container.addEventListener('click',e=>{const t=e.target.closest('[data-k]');if(t)dispatch(t.dataset.k,t.dataset.v,t)})
 container.addEventListener('change',e=>{if(e.target.dataset.range)commitRatio(e.target);else if(e.target.dataset.field==='w')dispatch('weapon',e.target.value)})
 container.addEventListener('input',async e=>{
  const t=e.target,k=t.dataset.field
  if(t.dataset.range){previewRatio(t);return}
  if(!k||k==='w'||e.isComposing)return
  const cursor=t.selectionStart
  if(k==='raw')await app.action('raw',t.value)
  else {app.s[k]=t.value;if(k==='backups'){fileRequest++;return}}
  try{redraw();const inp=q('[data-field="'+k+'"]');if(inp){inp.focus({preventScroll:true});inp.setSelectionRange(cursor,cursor)}}catch(e){msg(e.message)}
 })
 box.addEventListener('cancel',e=>{e.preventDefault();dispatch('back')})
 const size=matchMedia('(max-width:850px)')
 size.addEventListener('change',redraw)
 const bodyStyle=document.body.style.overflow
 box.onclose=()=>{cancelRatio();document.body.style.overflow=bodyStyle;size.removeEventListener('change',redraw);box.remove();clearTimeout(timeout);if(start==='import'&&location.hash)try{history.replaceState(null,'',location.href.split('#')[0])}catch{}}
 try{redraw();box.showModal();document.body.style.overflow='hidden'}catch(e){box.remove();throw e}
}
module.exports=launch
