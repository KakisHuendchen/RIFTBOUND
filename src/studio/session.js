// Navigation and state for the responsive web view and the native subpackage.
const {create,faces,tabs}=require('./model')
const names={vault:'我的装备',choose:'录入装备',item:'装备详情',look:'捏脸详情',faces:'捏脸码库',compare:'配装对比',share:'分享配装',import:'导入配装',backup:'备份与恢复',build:'配装详情'}
const alphabet='ABC'
const ok=(v,msg)=>{if(!v)throw Error(msg);return v}
function session(engine,io,deflate){
 const m=create(engine,io,deflate)
 const s={page:'vault',tab:0,query:'',filter:'',sub:0,ftab:0,faceQuery:'',pick:1,w:m.current().w,rate:null,lock:true,conditions:true,withDps:true,more:false,backups:'',raw:'',partial:null}
 let foreign=null,share=null,selectedFace=faces[0],detail=null,history=[],art=[],viewCount=0,chosen=[]
 let choices=new Map(),shareCache=null,importLock=true
 const now=()=>({b:m.current(),name:'当前配装'})
 const icon=monster=>io.image(monster)||''
 function jump(page){
  if(page!==s.page){history.push(s.page);s.page=page}
  s.more=false;s.limit=24
 }
 function reset(){s.query='';s.filter='';s.limit=24}
 function titles(label,items){return items.map((t,i)=>({key:i,label:t}))}
 function comparison(rows,rate=s.rate,lock=s.lock){
  const detail=s.sub&&s.page==='compare'&&rows.length>1
  const ids=detail?[0,Math.min(rows.length-1,s.pick)]:rows.map((_,i)=>i)
  const c=m.compare(ids.map(i=>rows[i]),rate,lock,ids)
  const cols=ids.map((i,j)=>{
   let x=c.arr[j]
   return {id:i,name:x.name,letter:x.letter,weapon:x.h.weapon,gun:x.detail[0].name,desc:x.h.move+' · '+(x.coating||x.attackLabel||x.element),monster:x.h.monster,mean:x.mean,delta:x.delta,bar:x.bar,top:x.top,route:x.route[1].join(' → '),short:x.short}
  })
  // Keep the gear that was just changed visible even on the three-row phone preview.
  const disp=rows[1]?.draft?[...c.extras,...c.lines,...c.changes]:[...c.lines,...c.changes,...c.extras]
  const head=c.ref.h
  const show=s.more||s.page==='import'
  return {cols,total:rows.length,detail:!!detail,unit:c.unit,lead:c.lead,note:c.note,warning:c.warning,lines:disp.slice(0,show?disp.length:detail?7:6),hasMore:disp.length>(detail?7:6),base:head,monsterImg:icon(head.monster),rate:c.rate,points:c.arr.map(p=>p.pair),route:c.ref.route[1].join(' → '),fire:['不开火','猫火','火场怪力'][c.ref.b.fireMode],best:ids[c.arr.findIndex(p=>p.top)]??0}
 }
 function start(rows,keepConditions=false){
  m.compare(rows,keepConditions?s.rate:null,keepConditions?s.lock:true)
  s.sub=0;s.pick=1;s.more=false
  if(!keepConditions){s.rate=null;s.lock=true}
  chosen=rows.slice();jump('compare')
 }
 function comparedBuild(i){
  const c=m.compare(chosen,s.rate,s.lock)
  return {...c.arr[i].b,rate:c.rate}
 }
 // Locking to A re-inserts the equipment fields in a different order.
 function sameConfig(a,b){
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]))
 }
 function draftRow(b,baseline=chosen[0]){
  const unsaved=(s.rate??chosen[0].b.rate)!==baseline.b.rate||!sameConfig(b.config,baseline.b.config)
  return {name:unsaved||baseline===chosen[0]?'试改配装':baseline.name,b,draft:true,unsaved,baseline}
 }
 function startShare(row){
  share=row.name==='当前配装'?{...row,name:m.info(row.b).monster+' · '+m.info(row.b).weapon}:row;art=m.artwork(row.b)
  if(!art.length)art=['锁刃龙']
  shareCache=null;s.art=Math.floor(Math.random()*art.length);s.conditions=true;s.withDps=true
  jump('share')
 }
 function shareValues(){
  if(!shareCache||shareCache.conditions!==s.conditions){
   const b=m.shareBuild(share.b,s.conditions)
   shareCache={conditions:s.conditions,link:m.link(b,io.site),code:m.code(b),b,v:m.inspect(b)}
  }
  return {...shareCache,monster:art[s.art],show:s.withDps&&s.conditions,shared:share,name:share.name}
 }
 function parse(raw){
  s.raw=raw;foreign=null;s.err=''
  if(!raw.trim())return
  try{const b=m.parse(raw);foreign={name:'收到的'+m.info(b).weapon+'配装',b}}
  catch(e){s.err=e.message}
 }
 function only(id){return { ...id,art:io.face(id.id),fav:m.data.favs.includes(id.id),flag:m.data.bad.includes(id.id)}}
 function render(){
  let v={...s,title:names[s.page],sub:s.sub,tabNames:['配装','武器','防具','护石','珠子'],tabs,selected:m.sel.length,version:++viewCount}
  // Only send the editor payload to the native view while that field is visible.
  if(s.page!=='backup')delete v.backups
  else{
   try{v.local=m.summary()}
   catch(e){v.backupError=e.message}
  }
  if(s.page!=='import')delete v.raw
  if(s.page!=='choose')choices.clear()
  if(s.page==='vault'){
   const list=m.listing(s.tab,s.query,s.filter)
   v.items=list.slice(0,s.limit||24).map(x=>({...x,art:icon(x.monster),selected:!!x.letter}))
   v.total=list.length;v.counts=[m.builds.length,...[1,2,3,4].map(t=>m.data.items.filter(a=>(a.i===0?1:a.i===6?3:a.i===7?4:2)===t).length)]
   if(s.tab)v.item=v.items.find(x=>x.id===s.itemId)||v.items[0]||null
  }
  if(s.page==='build'){
   const p=m.inspect(detail.b)
   const gear=p.detail.map((g,i)=>i===0&&p.status?{...g,note:[p.attackLabel,g.note].filter(Boolean).join(' · ')}:g)
   v.build={name:detail.name,...p.h,detail:gear,act:p.act,bonus:p.bonus,art:icon(p.h.monster),saved:m.builds.includes(detail),id:m.builds.indexOf(detail),chosen:m.sel.includes(detail)}
  }
  if(s.page==='item')v.item={...m.piece(m.data.items[s.itemId]),id:s.itemId}
  if(s.page==='choose'){
   v.weapons=m.weaponNames
   const arr=s.fromCatalog?m.catalogList(s.tab,s.w,s.query):m.equipped(m.current())
   const limit=s.limit||24
   choices.clear();v.items=[];v.total=0
   arr.forEach((a,id)=>{
    if(s.fromCatalog&&id>=limit){v.total++;return}
    const item=m.piece(a)
    if(item.cat!==s.tab||!s.fromCatalog&&!item.search.includes(s.query))return
    if(++v.total>limit)return
    const collectKey=a.i+':'+a.key+':'+a.w
    choices.set(collectKey,a);choices.set(id,a)
    v.items.push({...item,id,collectKey})
   })
  }
  if(s.page==='compare'){
   v.single=chosen.length<2
   v.hasSaved=m.builds.length>0
   v.draft=!!chosen[1]?.draft
   v.unsaved=!!chosen[1]?.unsaved
   v.identical=v.draft&&sameConfig(chosen[0].b.config,chosen[1].b.config)
   if(chosen.length)v.cmp=comparison(chosen)
   v.list=chosen.map((x,i)=>({letter:alphabet[i],name:x.name}))
  }
  if(s.page==='import'&&chosen[1]?.draft)v.lock=importLock
  if(s.page==='import'&&foreign){
   const p=m.inspect(foreign.b)
   v.inc={...p.h,name:p.detail[0].name,art:icon(p.h.monster)}
   v.cmp=comparison([now(),foreign],null,v.lock)
  }
  if(s.page==='share'){
   const a=shareValues()
   v.poster={name:a.name,monster:a.monster,img:icon(a.monster),link:a.link,code:a.code,target:a.v.h.monster,weapon:a.v.h.weapon,move:a.v.h.move,rate:a.v.h.rate,coating:a.v.coating,element:a.v.element,attackLabel:a.v.attackLabel,statusName:a.v.statusName}
  }
  if(s.page==='faces'||s.page==='look'){
   const arr=faces.map(only).filter(f=>(!s.ftab||s.ftab===1&&f.type==='猎人'||s.ftab===2&&f.type==='随从猫'||s.ftab===3&&f.fav)&&(f.name+f.style+f.type+f.site+f.code).toLowerCase().includes(s.faceQuery.trim().toLowerCase()))
   v.faces=arr;v.face=s.page==='look'?only(selectedFace):arr.find(f=>f.id===selectedFace.id)||arr[0]||null
   v.ftabs=['全部 '+faces.length,'猎人 '+faces.filter(f=>f.type==='猎人').length,'随从猫 '+faces.filter(f=>f.type==='随从猫').length,'收藏']
  }
  return v
 }
 const confirm=io.confirm
 const leaveDraft=()=>!chosen[1]?.unsaved||confirm('放弃未保存的方案 B？','方案 A 和本机存档都会保留。要留下这次修改，请先另存 B。')
 async function save(row){
  const name=await io.ask('保存为新配装',row.name,'build')
  if(name===null)return
  m.addBuild(row.b,name)
  reset();s.tab=0;jump('vault');io.msg('已保存到我的装备')
 }
 async function action(k,val){
  let n=Number(val)
  switch(k){
   case 'back': if(!history.length){if(await leaveDraft())io.close();return} s.page=history.pop();if(s.page==='vault')reset();break
   case 'close':if(await leaveDraft())io.close();return
   case 'vault':reset();s.tab=0;jump('vault');break
   case 'tab':s.tab=n;s.itemId=-1;reset();break
   case 'save':await save({b:m.current(),name:m.info(m.current()).monster+' · '+m.info(m.current()).weapon});break
   case 'pick':m.pick(m.builds[n]);break
   case 'filter':{
    const choices=['全部','收藏',...Array.from(new Set(m.listing(s.tab).flatMap(x=>[x.weapon,x.el,x.slot]).filter(Boolean)))]
    const id=await io.choose('筛选装备',choices);if(id!=null)s.filter=id?choices[id]:'';break
   }
   case 'more':s.limit=(s.limit||24)+30;break
   case 'backup':jump('backup');s.backups='';break
   case 'export':{const b=m.backup();s.backups=b;await io.export(b);break}
   case 'recover':{
    const source=s.backups.trim(),plan=m.previewBackup(source)
    const {builds,items,slots,duplicates,conflicts,stars,gems,marks,skipped}=plan
    const note='新增 '+builds+' 套配装、'+items+' 条装备和 '+slots+' 个方案。更新 '+gems+' 种珠子数量和 '+(stars+marks)+' 个标记。跳过 '+duplicates+' 条重复记录。'+(conflicts?' '+conflicts+' 个位置冲突，将保留本机方案。':'')+(skipped?' 当前客户端不支持恢复 '+skipped+' 个网页方案。':'')
    const parts=source.startsWith('RBK2P.')?source.split(/\s+/).length:0
    if(!await (io.confirmMerge?io.confirmMerge({...plan,parts}):confirm('合并备份？',note)))break
    const merge=()=>m.restoreBackup(source)
    if(io.commitMerge)await io.commitMerge(merge)
    else merge()
    io.msg('合并完成，已保留本机原记录');reset();s.tab=0;s.backups='';jump('vault')
    break
   }
   case 'item':s.itemId=n;if(!io.wide())jump('item');break
   case 'build':detail=m.builds[n];m.inspect(detail.b);jump('build');break
   case 'rename':{
    const x=s.tab?m.data.items[n]:m.builds[n]
    const value=await io.ask('修改名称',x.name)
    if(value!==null){
     m.edit(s.tab,n,'rename',value)
     if(!s.tab&&chosen[1]?.baseline===x)chosen[1]=draftRow(chosen[1].b,x)
    }
    break
   }
   case 'star':m.edit(s.tab,n,k);break
   case 'count':{const v=await io.ask('拥有数量（1–999）',String(m.data.items[n].count||1));if(v===null)return
    ok(/^[1-9]\d{0,2}$/.test(v),'请输入 1–999 的整数');m.edit(s.tab,n,k,+v);break}
   case 'delete':if(await confirm('删除本机记录？','已载入的试算不会改变。')){
    const removesBaseline=!s.tab&&chosen[1]?.draft&&chosen[1].baseline===m.builds[n]
    m.edit(s.tab,n,k)
    if(removesBaseline)chosen[1]=draftRow(chosen[1].b)
    if(['item','build'].includes(s.page)){s.page=history.pop()||'vault'}
    s.itemId=-1
   }break
   case 'overwrite':if(await confirm('用当前部位更新记录？','将替换这一件的属性、词条和镶嵌。'))m.edit(s.tab,n,k);break
   case 'useItem':{
    const a=m.data.items[n];let place
    if(a.i===7){
     const opts=m.gemSlots(m.current(),a);ok(opts.length,'当前装备没有同类型的可用槽')
     const p=await io.choose('选择镶嵌槽',opts.map(o=>o.title));if(p==null)return;place=opts[p].place
    }
    if(await leaveDraft())io.apply(m.withItem(m.current(),a,place));return
   }
   case 'choose':if(!s.tab)s.tab=1;reset();s.fromCatalog=!!n;jump('choose');break
   case 'from':s.fromCatalog=!!n;reset();break
   case 'weapon':s.w=n;reset();break
   case 'collect':{
    // Use the rendered item, even if a debounced query has already changed.
    const a={...ok(choices.get(val)||choices.get(n),'列表已更新，请重新选择装备')}
    const upgrade=engine.studio.armorUpgrade
    if(s.fromCatalog&&upgrade?.can(a.key)){
     const labels=['基础孔位','极限强化'].map((label,i)=>label+'　'+upgrade.row(a.key,i===1).slice(2,5).map(n=>n||'–').join(' / '))
     const choice=await io.choose('选择防具强化状态',labels)
     if(choice==null)return
     if(choice===1)a.transcended=true
    }
    const name=await io.ask(a.i===7?'保存珠子（同种累加）':'录入装备',m.piece(a).name,'item')
    if(name===null)return
    m.addItem(a,name);io.msg('已录入本机装备库');s.itemId=0;reset();s.page=history.pop()||'vault';break
   }
   case 'vs':if(await leaveDraft())start([now(),detail]);break
   case 'compare':{
    if(s.page==='compare')return
    if(chosen[1]?.draft&&!m.sel.length){jump('compare');break}
    if(!await leaveDraft())return
    const rows=m.sel.slice();if(rows.length<2)rows.unshift(now())
    start(rows);break
   }
   case 'copyB':case 'editB':{
    const prev=chosen[1]
    const b=await io.editCopy(prev?comparedBuild(1):chosen[0].b)
    if(!b)return
    const next=chosen.slice()
    next[1]=draftRow(b,prev?.baseline)
    m.compare(next,s.rate,s.lock)
    chosen=next;s.pick=1;break
   }
   case 'saveB':{
    const draft=chosen[1],name=await io.ask('将 B 另存为新配装',m.info(draft.b).monster+' · '+m.info(draft.b).weapon+' B','build')
    if(name===null)return
    const saved=m.addBuild(comparedBuild(1),name)
    chosen[1]=draftRow(saved.b,saved)
    io.msg('B 已保存到我的装备');break
   }
   case 'chooseB':{
    const i=await io.choose('从存档选择 B',m.builds.map(x=>x.name))
    if(i!=null)start([chosen[0],m.builds[i]])
    break
   }
   case 'row':{
    const opts=[now(),...m.builds],i=await io.choose('选择方案 '+alphabet[n],opts.map(x=>x.name))
    if(i==null||n===1&&!await leaveDraft())return
    const a=chosen.slice();a[n]=opts[i];start(a,n===2&&a[1]?.draft);break
   }
   case 'removeRow':chosen.splice(n,1);s.sub=0;s.rate=null;break
   case 'duo':s.sub=n;break
   case 'pickOther':s.pick=n;break
   case 'lock':
    if(s.page==='import'&&chosen[1]?.draft)importLock=!importLock
    else s.lock=!s.lock
    break
   case 'ratio':s.rate=n;if(chosen[1]?.draft)chosen[1]=draftRow(chosen[1].b,chosen[1].baseline);break
   case 'expand':s.more=!s.more;break
   case 'load':if(await leaveDraft())io.apply(detail.b);return
   case 'equip':{
    if(n===1&&chosen[1]?.draft){
     if(!await confirm('将 B 载入狩猎？','B 会替换当前试算的 A，本机配装存档保持不变。'))return
    }else if(!await leaveDraft())return
    io.apply(comparedBuild(n));return
   }
   case 'share':startShare(s.page==='build'?detail:s.page==='compare'?{name:chosen[n].name,b:comparedBuild(n)}:now());break
   case 'import':
    if(chosen[1]?.draft)importLock=true
    else{s.lock=true;s.rate=null}
    jump('import');parse(typeof val==='string'?val:'');break
   case 'raw':parse(val);break
   case 'paste':parse(await io.paste());break
   case 'scan':parse(await io.scan());break
   case 'apply':if(await leaveDraft())io.apply(foreign.b);return
   case 'saveImported':await save(foreign);break
   case 'compareImported':if(await leaveDraft())start([now(),foreign]);break
   case 'roll':s.art=(s.art+1)%art.length;break
   case 'conditions':s.conditions=!s.conditions;break
   case 'withDps':s.withDps=!s.withDps;break
   case 'copy':case 'link':await io.copy(shareValues()[k==='copy'?'code':'link']);break
   case 'image':await io.imageSave(shareValues());break
   case 'faces':jump('faces');break
   case 'faceTab':s.ftab=n;break
   case 'look':selectedFace=faces.find(f=>f.id===n);if(!io.wide())jump('look');break
   case 'fav':m.toggle('favs',n);break
   case 'bad':m.toggle('bad',n);io.msg(m.data.bad.includes(n)?'已在本机标记为失效':'已撤销标记');break
   case 'facecode':await io.copy(faces.find(f=>f.id===n).code);break
   case 'source':await io.source(faces.find(f=>f.id===n).url);break
   case 'how':io.help('在游戏的角色编辑界面，打开猎人或随从的外观数据，选择下载并输入 12 位代码，预览后确认。来源为社区公开配方，尚未逐条游戏验证。收藏和失效标记只保存在本机。');break
  }
 }
 function open(k,raw){
  history=[];s.page=k;reset()
  if(k==='compare'){const rows=m.sel.slice();if(rows.length<2)rows.unshift(now());start(rows)}
  if(k==='import')parse(raw||'')
  if(k==='share')startShare(now())
 }
 // A drag previews the comparison without changing the saved draft baseline.
 const previewRatio=rate=>comparison(chosen,rate)
 return {open,render,action,s,shareValues,m,leaveDraft,previewRatio}
}
module.exports=session
