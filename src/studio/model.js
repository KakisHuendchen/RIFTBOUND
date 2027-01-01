// Platform independent local library, backup, and side-by-side calculations.
const copy=x=>JSON.parse(JSON.stringify(x))
const safeName=(s,d='')=>String(s||'').trim().slice(0,54)||d
const error=s=>{throw new Error(s)}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
function to64(a){
 let t='',x=0,k=0
 for(const c of a){x=(x<<8)|c;k+=8;while(k>=6){k-=6;t+=alphabet[x>>k&63]}}
 return t+(k?alphabet[x<<(6-k)&63]:'')
}
function bytes(t){
 t=t.replace(/\+/g,'-').replace(/\//g,'_').replace(/={1,2}$/,'')
 if(!/^[A-Za-z0-9_-]+$/.test(t)||t.length%4===1)error('配装码格式有误')
 const a=new Uint8Array(Math.floor(t.length*6/8))
 let x=0,k=0,i=0
 for(const c of t){x=x<<6|alphabet.indexOf(c);k+=6;if(k>=8){k-=8;a[i++]=x>>k&255}}
 return a
}
const ascii=v=>JSON.stringify(v).replace(/[^\x20-\x7e]/g,c=>'\\u'+('000'+c.charCodeAt(0).toString(16)).slice(-4))
const legacy=b=>{const s=to64(Uint8Array.from(ascii(b),c=>c.charCodeAt(0)));return s.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((s.length+3)%4)}
const readJson=t=>JSON.parse(t,(k,v)=>{
 if(['__proto__','constructor','prototype'].includes(k))error('无效字段')
 return v
})
// Keep the RBK2 byte ceilings in both directions. Earlier versions exported
// archives above 500 builds / 1,500 items but rejected them on import.
const backupLimits={builds:2000,items:5000,encoded:2000000,plain:3500000,
 chunk:1400000,parts:64,total:64000000,files:88000000}
const archiveSizeError='备份超出容量，无法完整恢复。请保留本机存档。'
function codecs(pako){
 function inflate(a,limit){
  const d=new pako.Inflate({chunkSize:16384,to:'string'})
  let data=''
  d.onData=c=>{if(data.length+c.length>limit)error('内容过大');data+=c}
  // pako 1.x can report a forced finish even when the trailer is missing.
  // Let the decoder signal stream end after it checks the complete trailer.
  if(!d.push(a,false)||d.err||!d.ended||d.strm.avail_in)error('配装码已损坏')
  return data
 }
 function encode(v,header='RB2.'){
  const text=ascii(v),backup=header==='RBK2.'
  if(backup&&text.length>backupLimits.plain)error(archiveSizeError)
  const code=header+to64(pako.deflate(text))
  if(backup&&code.length>backupLimits.encoded)error(archiveSizeError)
  return code
 }
 function decode(raw,backup=false){
  const src=String(raw||'').trim()
  if(!src||src.length>(backup?backupLimits.encoded:150000))error('请粘贴完整配装码或链接')
  const s=decodeURIComponent(src.slice(src.lastIndexOf('#')+1)).replace(/\s/g,'')
  if(backup&&!s.startsWith('RBK2.'))error('需要 RBK2 备份码')
  if(!backup&&/^RBK2P?\./.test(s))error('这是装备库备份，请前往我的装备恢复')
  const compressed=s.startsWith(backup?'RBK2.':'RB2.')
  let a=bytes(compressed?s.slice(s.indexOf('.')+1):s)
  if(compressed)return readJson(inflate(a,backup?backupLimits.plain:120000))
  let t=''
  for(const c of a)t+=String.fromCharCode(c)
  return readJson(t)
 }
 // Preserve the original RBK2 format whenever it fits. Larger libraries are
 // split as ASCII text, so even a single large row is recoverable. Each zlib
 // checksum covers both its chunk and its batch/order metadata.
 function packArchive(v){
  const text=ascii(v),l=backupLimits
  if(text.length>l.total)error(archiveSizeError)
  if(v.builds.length<=l.builds&&v.items.length<=l.items&&text.length<=l.plain){
   const single='RBK2.'+to64(pako.deflate(text))
   if(single.length<=l.encoded)return single
  }
  const count=Math.max(2,Math.ceil(v.builds.length/l.builds),Math.ceil(v.items.length/l.items),Math.ceil(text.length/l.chunk))
  if(count>l.parts)error(archiveSizeError)
  const id=Date.now().toString(36)+Math.random().toString(36).slice(2),size=Math.ceil(text.length/count)
  const parts=[]
  for(let i=0;i<count;i++){
   const tag=[id,i+1,count,text.length].join('.')
   const code='RBK2P.'+to64(pako.deflate(tag+'\n'+text.slice(i*size,(i+1)*size)))
   if(code.length>l.encoded)error(archiveSizeError)
   parts.push(code)
  }
  return parts.join('\n')
 }
 function unpackArchive(raw){
  const src=String(raw||'').trim(),l=backupLimits
  if(src.length>l.files)error(archiveSizeError)
  if(!src.includes('RBK2P.')){
   try{return decode(src,true)}catch{error('请选择完整的 RBK2 备份文件或粘贴备份码')}
  }
  const lines=src.split(/\s+/,l.parts+1),parts=new Map()
  if(lines.length>l.parts)error('分卷过多，请只选择同一次导出的文件')
  let batch,total,length
  for(const code of lines){
   if(!code.startsWith('RBK2P.'))error('不能混合单卷备份和分卷备份')
   let tag,chunk
   try{
    if(code.length>l.encoded)throw Error()
    const payload=code.slice(6),a=bytes(payload)
    if(to64(a)!==payload)throw Error()
    const text=inflate(a,l.chunk+128),i=text.indexOf('\n')
    tag=/^([a-z0-9]{1,48})\.([1-9]\d?)\.([1-9]\d?)\.([1-9]\d{0,7})$/.exec(text.slice(0,i))
    if(!tag||i<0)throw Error()
    chunk=text.slice(i+1)
   }catch{error('备份分卷损坏或不完整，请重新选择原文件')}
   const index=+tag[2],count=+tag[3],size=+tag[4]
   if(index>count||count<2||count>l.parts||size>l.total||chunk.length>l.chunk)error('备份分卷信息无效')
   if(batch&&(batch!==tag[1]||count!==total||size!==length))error('混入了不同批次的备份，请只选同一次导出的分卷')
   batch=tag[1];total=count;length=size
   if(parts.has(index))error('第 '+index+' 卷重复，请勿同时选择整包和单卷')
   parts.set(index,chunk)
  }
  const chunks=[]
  for(let n=1;n<=total;n++){
   if(!parts.has(n))error('缺少第 '+n+' 卷，请同时选齐全部 '+total+' 卷')
   chunks.push(parts.get(n))
  }
  const text=chunks.join('')
  if(text.length!==length)error('分卷内容不完整，已停止恢复')
  try{return readJson(text)}catch{error('分卷内容无效，已停止恢复')}
 }
 return {encode,decode,legacy,packArchive,unpackArchive}
}
const refs=[
 ['GameWith','https://gamewith.jp/mhwilds/470446'],
 ['KISMETW','https://kismetw.com/monster-hunter-wilds-face/'],
 ['PC Gamer','https://www.pcgamer.com/games/action/monster-hunter-wilds-character-codes/']
]
const faces=[
 [1, "白夜", "猎人", "银发 短发", "WA4DF87M3CK9", 85, 1.25, 20],
 [29, "绛霞", "猎人", "赤发 盘发", "LE3VH6AV8537", 89, 1.15, 15],
 [8, "熊猫", "随从猫", "黑白 可爱", "9J6NR44J6TS6", 89, 1.13, 24],
 [39, "希里", "猎人", "银发 巫师", "KT9ED6PS8TN4", 52, 1.12, 0],
 [2, "墨羽", "猎人", "黑发 短发", "NS34B4M38V77", 84, 1.25, 20],
 [37, "白狼", "猎人", "白发 杰洛特", "MA7BL4WC68X6", 58, 1.14, 24],
 [7, "迅龙猫", "随从猫", "蓝色 迅龙", "G56KB86T75N8", 82, 1.14, 25],
 [25, "雾精灵", "猎人", "淡紫 精灵", "BM5LJ37T4CM6", 42, 1.12, 25],
 [41, "露西", "猎人", "银发 边缘行者", "KA8JW7MW3N68", 51, 1.12, 10],
 [12, "卡卡西", "猎人", "银发 面罩", "CY9M973N5XC8", 85, 1.22, 20],
 [17, "新叶喵", "随从猫", "绿色 草系", "HP3EK4RV94K4", 89, 1.14, 20],
 [24, "白雪", "猎人", "白发 短发", "L558A9TC6HM6", 86, 1.18, 12],
 [38, "蒂法", "猎人", "黑发 长发", "ES8Q38G39FJ8", 88, 1.15, 12],
 [40, "奎托斯", "猎人", "红纹 战神", "966EP8PU3P47", 49, 1.08, 8],
 [16, "皮卡丘", "随从猫", "黄色 电气", "RN3FS7B73FS4", 89, 1.14, 20],
 [3, "霜狩", "猎人", "金发 盘发", "QT6ET4EG84B6", 85, 1.28, 18],
 [34, "双樱", "猎人", "黑发 双马尾", "ET5MC6SL4WP7", 85, 1.16, 12],
 [5, "月影", "猎人", "银发 卷发 格里菲斯", "XL5HA9D48J99", 84, 1.25, 25],
 [22, "小八", "随从猫", "蓝白 八字", "5E35T4JF9U76", 89, 1.14, 20],
 [0, "雪芽", "猎人", "银发 波波头", "U48PR9FN9AD4", 83, 1.25, 25],
 [43, "杰洛特", "猎人", "白发 巫师", "PN5AL8K78EY5", 50, 1.77, 1],
 [30, "真岛吾朗", "猎人", "眼罩 胡须", "JF5X545W6WA3", 50, 1.8, 3],
 [19, "天照", "随从猫", "白色 红纹 大神", "5J9DX47U53J4", 89, 1.14, 20],
 [6, "白须", "猎人", "长发 胡须 JP", "9V7W78C535N3", 78, 1.36, 22],
 [35, "银露", "猎人", "白发 短发", "9T4SK9TA3J85", 85, 1.15, 14],
 [42, "艾克", "猎人", "白发 双城之战", "PH9NE46P7LU6", 50, 1.08, 20],
 [9, "狸花", "随从猫", "棕色 蓬松 狸猫", "P63EL8ST8UF8", 88, 1.15, 25],
 [23, "冬日", "猎人", "金发 Winter", "WU3JW85L3AR6", 89, 1.55, 14],
 [13, "2B", "猎人", "银发 眼罩", "T49UN75R3KE9", 82, 1.25, 23],
 [33, "云朵", "猎人", "白发 卷发", "DA88B9L98G83", 84, 1.15, 15],
 [18, "月亮伊布", "随从猫", "黑色 月亮", "WF4RM5BB4MY6", 89, 1.14, 20],
 [32, "夜巡", "猎人", "铠甲 战士", "KD44F9SJ8VW7", 47, 1.45, 8],
 [45, "约翰·威克", "猎人", "黑发 长发", "ES4E393D5U48", 50, 1.77, 1],
 [36, "大蛇丸", "猎人", "黑发 蛇瞳", "WM4VM6V97K77", 42, 1.12, 32],
 [20, "史迪奇", "随从猫", "蓝色 长耳", "9E3PT8HK3TK8", 89, 1.14, 20],
 [26, "晴昼", "猎人", "金发 短发", "B744P6D93S55", 50, 1.05, 45],
 [28, "白之鹰", "猎人", "银发 重甲 格里菲斯", "D47V946U3VN5", 50, 1.42, 10],
 [46, "露西·麦克莱恩", "猎人", "棕发 辐射", "CV5G69NQ5B53", 50, 1.77, 1],
 [21, "九尾", "随从猫", "橙色 火影", "TE6F37TN3PB8", 89, 1.14, 20],
 [4, "伊诺克", "猎人", "金发 长发", "D55TU3UW7KV5", 70, 1.18, 8],
 [10, "红发小丑", "猎人", "红发 彩妆", "8Y75383R55G3", 82, 1.22, 15],
 [11, "弗利萨", "猎人", "紫色 造型", "B964P8N88VD4", 82, 1.2, 18],
 [14, "阿部宽", "猎人", "黑发 胡须", "8P5NX4XV9TA8", 87, 1.28, 18],
 [15, "研直子", "猎人", "金发 短发", "6N7C88ES3GK6", 55, 1.18, 20],
 [27, "星舞", "猎人", "金发 舞台", "SE4HP43M7434", 98, 2.9, 3],
 [31, "赤羽", "猎人", "民俗 头饰", "8538J5MX59T7", 88, 1.15, 32],
 [44, "奈杰尔", "猎人", "红发 胡须", "V846R3GV5JG8", 50, 1.77, 1],
 [47, "鲍勃·罗斯", "猎人", "蓬发 画家", "KN8MT6SW4DS6", 50, 1.77, 1],
 [48, "奥洛克", "猎人", "胡须 伯爵", "GY9HX7M46K65", 50, 1.77, 1]
].map(([id,name,type,style,code,x,zoom,top])=>{
 const [site,url]=refs[id<23?0:id<39?1:2]
 return {id,name,type,style,code,x,zoom,top,site,url,aspect:id>=23&&id<39?1.5:1.78}
})
const SITE='https://jolly-oasis-9ppt.here.now/'
const tabs=['整套配装','武器','防具','护石','装饰品']
const fmt=x=>Number.isFinite(x)?x.toFixed(1):'—'
const sign=x=>(x>0?'+':'')+fmt(x)
const percent=x=>Math.abs(x)<.05?(x>0?'↑':'↓')+'<0.1%':sign(x)+'%'
const categories=i=>i===0?1:i===6?3:i===7?4:2
const keys=['gear','gems','art','raw','charm','edgeLimit','transcend']
const typeName=i=>['整套配装','主武器','防具','护石','装饰品'][i]
function create(engine,io,pako){
 const E=engine.studio,{catalog,forge,skills,weaponNames}=E,codec=codecs(pako)
 // Browsers return null for an absent library, WeChat returns an empty string.
 // A present but incomplete record must never turn into an empty library.
 const raw=io.read(),local=raw==null||raw===''?{items:[],favs:[],bad:[]}:raw,own=io.builds()||[]
 if(!Array.isArray(own)||!['items','favs','bad'].every(k=>Array.isArray(local[k])))error('本地存档不完整，已停止写入。请保留原数据。')
 const placeholder=id=>['武器珠','防具珠'].includes(catalog[id]?.[1])&&catalog[id][2]===0
 const cleanGems=list=>list.map(id=>placeholder(id)?-1:id)
 function normalizeBuild(b){
  if(!Array.isArray(b?.config?.gems)||!b.config.gems.some(g=>Array.isArray(g)&&g.some(placeholder)))return b
  return {...b,config:{...b.config,gems:b.config.gems.map(cleanGems)}}
 }
 // The same decoration may have been recorded while using different
 // weapons. Two backups of the same inventory are not two purchases.
 function inventory(rows){
  const list=[],gems=new Map()
  for(const raw of rows){
   const a=raw?.gems?{...raw,gems:cleanGems(raw.gems)}:{...raw}
   if(a.i===7){
    if(placeholder(a.key))continue
    if(a.count!=null&&(!Number.isInteger(a.count)||a.count<1||a.count>999))error('数量错误')
    const old=gems.get(a.key)
    if(old){
     old.count=Math.max(old.count||1,a.count||1)
     if(a.star)old.star=true
     continue
    }
    gems.set(a.key,a)
   }
   list.push(a)
  }
  return list
 }
 const data={items:inventory(local.items),favs:[...new Set(local.favs)],bad:[...new Set(local.bad)]}
 let wardrobe=io.slots?.()||{}
 // Keep unknown rows intact when another build is edited. An explicit delete
 // can still remove an unreadable row without rewriting the others.
 const unreadable=new Map()
 const builds=own.map((x,i)=>{
  const row={name:safeName(x?.name,'配装 '+(i+1)),b:normalizeBuild(x?.b||x?.data),star:!!x?.star}
  if(!row.b)unreadable.set(row,x)
  return row
 })
 const save=()=>io.write(data), saveBuilds=()=>io.writeBuilds(unreadable.size?builds.map(row=>unreadable.has(row)?unreadable.get(row):row):builds)
 const cache=new Map(),skillIndex=new WeakMap()
 function inspect(b){
  if(!cache.has(b)){
   const v=E.probe(b)
   if(cache.size>=66)cache.delete(cache.keys().next().value)
   cache.set(b,v)
  }
  return cache.get(b)
 }
 const sel=[]
 const cleanBuild=b=>{if(!b||!b.config)error('找不到配装'); E.validate(b);return b}
 const info=b=>{const [monster,tier,weapon]=E.label(b);return {monster,tier,weapon}}
 const current=()=>io.current()
 const selectionName=(b)=>info(b).monster+' · '+info(b).weapon
 function brief(x,i){
  try{
   const b=cleanBuild(x.b),c=b.config
   const [monster,tier,weapon]=E.label(b)
   const gun=forge.gearName(c,b.w)
   const charm=catalog[c.gear[6]][0]
   const el=E.nativeStatus?.(c.gear[0])?.[0]||''
   return {id:i,name:x.name,monster,tier,weapon,gun,charm,el,star:x.star,cat:0,letter:'ABC'[sel.indexOf(x)]||'',search:[x.name,monster,weapon,gun,charm,el,...c.gear.map(j=>catalog[j][0])].join(' ')}
  }catch{return {id:i,name:x.name,broken:true,gun:'旧版或损坏的配装',cat:0,search:x.name}}
 }
 // The snapshots are immutable. Retain only searchable text for each one,
 // independent of the bounded cache of full combat calculations.
 function skillText(b){
  if(!skillIndex.has(b))skillIndex.set(b,E.skillNames(b).join(' ').toLowerCase())
  return skillIndex.get(b)
 }
 function listing(tab,q='',filter=''){
  const term=q.trim().toLowerCase()
  const list=tab?data.items.flatMap((x,i)=>categories(x.i)===tab?[{...piece(x),id:i}]:[]):builds.map(brief)
  return list.filter(x=>(!filter||(filter==='收藏'?x.star:x.weapon===filter||x.el===filter||x.slot===filter))&&(!term||x.search.toLowerCase().includes(term)||(!tab&&!x.broken&&skillText(builds[x.id].b).includes(term))))
 }
 function persistBuild(row){
  cleanBuild(row.b);builds.unshift(row)
  try{saveBuilds()}catch(e){builds.shift();throw e}
  return row
 }
 const addBuild=(b,name)=>persistBuild({b:copy(b),name:safeName(name,selectionName(b)),star:false})
 function equipped(b){
  const c=b.config
  const entries=c.gear.map((key,i)=>{
   const a={i,key,w:b.w,gems:c.gems[i]}
   if(c.transcend?.includes(key))a.transcended=true
   if(i===0){a.raw=c.raw;if(c.art)a.art=c.art}
   if(i===6)a.charm=c.charm
   return a
  }).filter(a=>catalog[a.key][0]!=='未装备护石')
  for(const key of new Set(c.gems.flat().filter(id=>id>=0&&!placeholder(id)))){
   entries.push({i:7,key,w:b.w,count:c.gems.flat().filter(v=>v===key).length})
  }
  return copy(entries)
 }
 function piece(a){
  const {i,key,w}=a,cat=categories(i)
  if(!Number.isInteger(i)||i<0||i>7||!Number.isInteger(key)||!Number.isInteger(w)||!weaponNames[w])error('装备索引有误')
  let v=catalog[key]
  if(!v||placeholder(key)||(i===7?!['防具珠','武器珠'].includes(v[1]):v[1]!==E.gearType(i,w)))error('装备类别有误')
  if(a.transcended!==undefined){
   if(typeof a.transcended!=='boolean'||!E.armorUpgrade.can(key))error('极限强化记录无效')
   v=E.armorUpgrade.row(key,a.transcended)
  }
  if(a.art){
   if(i!==0||forge.error(w,a.art)||forge.focus(w,key)!==a.art[0])error('机械词条已失效')
   v=forge.statsFor(w,a.art).v
  }
  const vals=i===6&&v[0].startsWith('自定')?a.charm:v.slice(12)
  const effects=skills.map((n,j)=>vals&&vals[j]>0?n+' '+vals[j]:'').filter(Boolean)
  const raw=i===0&&v[0].startsWith('自定')&&a.raw
  const name=safeName(a.name,v[0]),slot=i===7?v[1]:E.slotNames[i],weapon=i===0?weaponNames[w]:''
  const [el,elem]=i===0&&E.nativeStatus?.(key)||(raw?[E.attr[raw[3]],raw[2]]:[v[7],v[8]])
  const desc=(a.transcended?'极限强化 · ':'')+(a.art?forge.describe(w,a.art):effects.join(' · ')||v[11]||slot)
  const gems=(a.gems||[]).filter(n=>n>=0).map(n=>catalog[n][0]).join(' · ')
  return {cat,slot,weapon,name,base:v[0],desc,gems,star:!!a.star,count:a.count||1,slots:i===7?[v[2]]:v.slice(2,5).filter(Boolean),raw:raw?raw[0]:v[5],el:el||'无',elem,af:Math.round(raw?raw[1]:v[6]*100)+'%',search:[name,v[0],el,slot,weapon,desc,gems].join(' ')}
 }
 function catalogList(tab,w,q=''){
  const list=[]
  catalog.forEach((v,key)=>{
   if(v[0].startsWith('自定')||v[0]==='未装备护石'||placeholder(key))return
   let i=[0,1,2,3,4,5,6].find(j=>E.gearType(j,w)===v[1])
   if(i==null&&['武器珠','防具珠'].includes(v[1]))i=7
   if(i==null||categories(i)!==tab)return
   if(q&&![v[0],v[1],v[11],i===0?E.nativeStatus?.(key)?.[0]||v[7]:''].join(' ').includes(q)&&
      !(tab===2&&E.armorUpgrade?.matches(key,q)))return
   const a={i,key,w}
   if(i===0&&forge.focus(w,key)>=0)a.art=forge.makeArt(w,forge.focus(w,key))
   list.push(a)
  })
  return list
 }
 function withItem(b,a,place){
  piece(a)
  const v=catalog[a.key],x=copy(b),c=x.config
  if(a.i===7){
   const opts=gemSlots(b,a)
   const opt=place==null?(opts.find(z=>z.empty)||opts[0]):opts.find(z=>z.place===place)
   if(!opt)error('当前没有可用的同类型镶嵌槽')
   c.gems[opt.i][opt.j]=a.key
  }else{
   const i=a.i
   if(i===0&&a.w!==b.w)error('请先在配装工坊切换到'+weaponNames[a.w])
   if(i===6&&v[0].startsWith('自定')&&a.w!==b.w)error('请先切换至该护石对应武器')
   if(!i){
    delete c.art;delete c.edgeLimit;delete c.ammo;c.bottle=0
    if(a.art)c.art=copy(a.art)
    if(a.raw)c.raw=copy(a.raw)
   }
   if(i===6&&a.charm)c.charm=copy(a.charm)
   if(c.transcend||a.transcended)E.armorUpgrade.replace(c,i,a.key,a.transcended)
   else c.gear[i]=a.key
   c.gems[i]=a.gems?copy(a.gems):[-1,-1,-1]
  }
  return inspect(x).b
 }
 function gemSlots(b,a){
  const g=catalog[a.key],c=b.config,list=[]
  if(!g||!g[2]||a.i!==7)return list
  c.gear.forEach((id,i)=>c.gems[i].forEach((v,j)=>{
   const size=(c.transcend?E.armorUpgrade.get(c,id):catalog[id])[2+j]
   if(size>=g[2]&&g[1]===E.gemType(i,j))list.push({place:i*3+j,i,j,empty:v<0,title:E.slotNames[i]+' · 槽 '+(j+1)+'（'+size+' 级）　'+(v<0?'空槽':catalog[v][0])})
  }))
  return list
 }
 function addItem(a,name){
  let x=copy(a)
  x.name=safeName(name,piece(x).name)
  const prev=data.items.slice()
  const duplicate=x.i===7?data.items.findIndex(t=>t.i===7&&t.key===x.key):-1
  if(duplicate>=0){
   const old=data.items.splice(duplicate,1)[0]
   x={...old,count:Math.min(999,(old.count||1)+(x.count||1))}
  }
  data.items.unshift(x)
  try{save()}catch(e){data.items=prev;throw e}
 }
 function edit(tab,id,op,val){
  const entries=tab?data.items:builds,row=entries[id]
  if(!row)error('该记录已移除')
  const prev=copy(row)
  if(op==='delete')entries.splice(id,1)
  else if(op==='rename')row.name=safeName(val,row.name)
  else if(op==='star')row.star=!row.star
  else if(op==='count'&&row.i===7)row.count=Math.min(999,Math.max(1,Math.floor(+val||1)))
  else if(op==='overwrite'&&tab){
   const replacement=equipped(current()).find(x=>x.i===row.i)
   if(!replacement||row.i===7)error('当前配装没有此部位')
   delete row.transcended
   Object.assign(row,{art:null,raw:null,charm:null},replacement)
  }else error('无法修改')
  try{tab?save():saveBuilds()}catch(e){if(op==='delete')entries.splice(id,0,row);else{Object.keys(row).forEach(k=>delete row[k]);Object.assign(row,prev)}throw e}
  if(op==='delete'&&!tab&&sel.includes(row))sel.splice(sel.indexOf(row),1)
 }
 function pick(x){
  if(sel.includes(x))sel.splice(sel.indexOf(x),1)
  else {if(sel.length>=3)error('最多对比三套，请先取消一套');cleanBuild(x.b);sel.push(x)}
 }
 // Bottle numbers are local to a bow. Keep the actual coating, including
 // the explicit no-coating choice, across different slot orders.
 function bowSlot(profile,coating){
  if(coating==='不装瓶')return -1
  if(profile.bowCoatings)return profile.bowCoatings.indexOf(coating)
  // Older portable engines expose just the active coating.
  const b=profile.b
  if(profile.coating===coating)return b.config.bottle??0
  for(let bottle=0;bottle<=3;bottle++){
   if(inspect({...b,config:{...b.config,bottle}}).coating===coating)return bottle
  }
  return -1
 }
 function lockTo(a,profile){
  const b=profile.b
  const x=copy(a.b)
  if(x.w===b.w){
   for(const k of keys){delete x.config[k];if(b.config[k]!=null)x.config[k]=copy(b.config[k])}
   if(x.w===13){
    const slot=bowSlot(profile,a.coating)
    if(slot!==0||x.config.bottle!=null)x.config.bottle=slot
   }
   if(a.pierce&&x.pathMode!==0&&a.routeIds.every(v=>v.length<=20&&v.every(n=>n>=0))){
    x.pathMode=3;x.customPaths=copy(a.routeIds)
   }
  }else{
   x.w=b.w;x.config=copy(b.config);delete x.config.partsByHit
   x.pathMode=0;x.customPaths=[[],[]]
  }
  return x
 }
 // Only the weighting changes while dragging the rage slider. Reuse the
 // locked combat result for these two immutable inspection snapshots.
 const lockedProfiles=new WeakMap()
 function inspectLocked(ref,original){
  let byBuild=lockedProfiles.get(ref)
  if(!byBuild){byBuild=new WeakMap();lockedProfiles.set(ref,byBuild)}
  if(!byBuild.has(original))byBuild.set(original,inspect(lockTo(ref,original)))
  return byBuild.get(original)
 }
 function compare(input,ratio,lock=true,ids=[0,1,2]){
  if(!input.length)error('请先选择配装')
  const ref=inspect(input[0].b),arr=input.map((x,i)=>{
   const original=inspect(x.b)
   const p=!lock||i===0?original:inspectLocked(ref,original)
   return {...p,name:x.name,letter:'ABC'[ids[i]],original:x.b}
  })
  const timed=arr.every(p=>p.h.sec>0)
  const compatible=arr.every(p=>p.b.w===ref.b.w&&p.h.move===ref.h.move&&p.coating===ref.coating&&p.h.sec===ref.h.sec)
  const unit=timed?'DPS':'单轮伤害'
  const fallback=arr.some(p=>p.ammoFallback)
  const missing=arr.filter(p=>lock&&ref.b.w===13&&p.b.w===13&&p.coating!==ref.coating).map(p=>p.letter)
  const coatingWarning=missing.length?missing.join('、')+' 无法装填 A 的'+ref.coating+'，已按不装瓶试算。':''
  const comparable=lock&&!fallback&&!coatingWarning&&(timed||compatible)
  const rate=ratio==null?ref.h.rate:Math.min(100,Math.max(0,+ratio||0))
  arr.forEach((p,i)=>{
   const [a,b]=p.scores.map(n=>n/(timed?p.h.sec:1))
   p.pair=[a,b];p.calm=fmt(a);p.rage=fmt(b)
   // Rank, compare and draw bars using the same tenths that players see.
   p.mean=fmt(timed?a*(1-rate/100)+b*rate/100:(a*(100-rate)+b*rate)/100);p.value=+p.mean
   const diff=p.value-arr[0].value
   const relative=diff&&arr[0].value?percent(100*diff/arr[0].value):''
   p.delta=!i?'基准':!comparable?'独立条件':!diff?'持平':sign(diff)+(relative?' ('+relative+')':'')
   p.short=!comparable&&i?'独立':relative||p.delta
  })
  const high=Math.max(...arr.map(p=>p.value))
  arr.forEach(p=>{p.top=!!(comparable&&arr.length>1&&high===p.value);p.bar=high?100*p.value/high:0})
  const lines=[],row=(name,vals)=>lines.push({name,vals,diff:new Set(vals).size>1})
  row('怒前 '+unit,arr.map(p=>p.calm));row('怒后 '+unit,arr.map(p=>p.rage))
  row('怒后会心率',arr.map(p=>p.affinity));row('单轮计时',arr.map(p=>p.h.sec?p.h.sec+' 秒':'未计时'))
  const hasStatus=arr.some(p=>p.statusName)
  if(hasStatus)row('异常（基础）',arr.map(p=>p.status?.join(' ')||(p.statusName?p.coating:'—')))
  row('护石',arr.map(p=>p.detail[6].name));row('护石技能',arr.map(p=>p.detail[6].note||'—'))
  const extras=[]
  for(let i=0;i<7;i++){
   const id=arr[0].b.config.gear[i]
   const fields={name:'',sockets:'孔位',note:'词条',gems:'镶嵌'}
   for(const [key,suffix] of Object.entries(fields)){
    // When the same piece is worn, show a slot change even with no jewels.
    if(key==='sockets'&&!arr.every(p=>p.b.config.gear[i]===id))continue
    const vals=arr.map(p=>p.detail[i][key]||'—')
    if(new Set(vals).size>1&&!(i===6&&key!=='gems'))extras.push({name:arr[0].detail[i].slot+suffix,vals,diff:true})
   }
  }
  const effects=arr.map(p=>Object.fromEntries(p.act.map(s=>[s.slice(0,s.lastIndexOf(' ')),s.split(' ').pop()])))
  const changes=[...new Set(effects.flatMap(s=>Object.keys(s)))].map(name=>({name,vals:effects.map(s=>s[name]||'—'),diff:true})).filter(r=>new Set(r.vals).size>1)
  const sets=arr.map(p=>p.bonus.filter(v=>!v.endsWith('未激活')).join(' · ')||'—')
  if(new Set(sets).size>1)extras.push({name:'套装技能',vals:sets,diff:true})
  let lead=arr.filter(p=>p.top).map(p=>p.letter).join('、'),note=''
  if(coatingWarning)note='瓶种不同，本次不排名。'
  else if(fallback)note='部分武器无法使用所选弹药，按通常弹试算，不排名。'
  else if(!comparable)note=lock?'存在未计时的不同招式，只列单轮伤害，不排名。':'各用原存档的战斗条件，共用愤怒占比，不排名。'
  else if(arr.length>1){
   const winner=arr.find(p=>p.top)
   note='愤怒占比 '+rate+'% 时，'+lead+(lead.length>1?' 并列第一。':' 领先。')
   const other=arr.filter(p=>!p.top).sort((a,b)=>b.value-a.value)[0]
   if(other){
    const [x,y]=winner.pair,[u,v]=other.pair,k=(x-u)/(x-u+v-y)*100
    if(k>0&&k<100)note+=' '+winner.letter+' 和 '+other.letter+' 在 '+fmt(k)+'% 时打平。'
   }
  }
  const warning=(coatingWarning||(fallback?'请改选可用弹药后再进行比较。':!compatible?'武器、瓶种或招式不同，注意核对各自的招式、路径与计时。':!timed?'未设耗时，按单轮期望比较。':''))+(hasStatus?'异常触发收益未计入排名。':'')
  return {rate,unit,arr,lines,extras,changes,lead,note,warning,ref,comparable,timed}
 }
 function code(b){return codec.encode(cleanBuild(b))}
 function link(b,site=SITE){
  let s=codec.legacy(cleanBuild(b));return site+'#'+(s.length<1900?s:code(b))
 }
 function parse(s){try{return inspect(cleanBuild(normalizeBuild(codec.decode(s)))).b}catch{error('无法识别配装，请检查链接或配装码')}}
 function shareBuild(b,conditions){
  if(conditions)return b
  const clean=copy(b),c=clean.config
  const d=E.make(b.w)
  clean.supplies={};clean.fireMode=0;clean.rate=75;clean.mode=0
  for(const k of ['triggers','fx','guts','burst','latent','latentUptime','boost']){delete c[k];if(d[k]!=null)c[k]=d[k]}
  delete c.partsByHit;clean.pathMode=1;clean.customPaths=[[],[]]
  return inspect(clean).b
 }
 function artwork(b){
  const p=inspect(b),arr=E.weakness(b.w,p.element,p.statusName).filter(([n])=>io.image(n))
  const top=arr[0]?.[1]||0
  const valid=arr.filter(([,v])=>v>=top*.8)
  return (valid.length?valid:arr).map(([n])=>n)
 }
 function checkArchive(x){
  if(x?.version!==2||!['items','builds','bad','favs'].every(k=>Array.isArray(x[k])))error('备份格式无效')
  for(const k of ['favs','bad'])if(x[k].some(id=>!faces.some(f=>f.id===id)))error('备份中的捏脸标记无效')
 }
 function validateRecords(x){
  checkArchive(x)
  const bs=x.builds.map((row,i)=>{
   try{return {name:safeName(row.name,'导入配装'),b:inspect(cleanBuild(row.b)).b,star:!!row.star}}
   catch{error('第 '+(i+1)+' 套配装无法读取，请先检查该记录')}
  })
  for(const a of x.items){
   piece(a);if(a.i!==7){
    const check=copy(current());check.w=a.w;check.config=E.make(a.w)
    withItem(check,a)
   }
   if(a.count!=null&&(!Number.isInteger(a.count)||a.count<1||a.count>999))error('数量错误')
  }
  return bs
 }
 function normalizedSlots(source){
  if(!source||typeof source!=='object'||Array.isArray(source))error('方案槽格式无效')
  const all={}
  for(const [key,list] of Object.entries(source)){
   if(!/^(?:[0-9]|1[0-3])$/.test(key)||!Array.isArray(list)||list.length>4)error('方案位置不正确')
   all[key]=list.map((a,i)=>{
    if(a===null)return null
    try{
     if(typeof a.label!=='string'||a.label.length>300||![0,1,2].includes(a.fireMode??0))throw Error()
     const x=normalizeBuild({...current(),w:+key,config:a.c,fireMode:a.fireMode??0})
     cleanBuild(x)
     return {label:a.label,c:x.config,fireMode:x.fireMode}
    }catch{error(weaponNames[key]+'的第 '+(i+1)+' 个方案无法读取，未更改本机数据')}
   })
  }
  return all
 }
 function archive(){
  return {version:2,builds,...data,...(io.slots?{wardrobe:normalizedSlots(wardrobe)}:{})}
 }
 const countSlots=slots=>Object.values(slots||{}).reduce((a,v)=>a+v.filter(Boolean).length,0)
 function summary(){
  io.checkArchive?.()
  return {builds:builds.length,items:data.items.length,slots:countSlots(wardrobe),favs:data.favs.length,bad:data.bad.length}
 }
 function backup(){
  io.checkArchive?.()
  const x=archive()
  validateRecords(x)
  const code=codec.packArchive(x)
  io.checkArchive?.()
  return code
 }
 const signature=v=>JSON.stringify(v,(k,obj)=>obj&&typeof obj==='object'&&!Array.isArray(obj)?Object.fromEntries(Object.keys(obj).sort().map(key=>[key,obj[key]])):obj)
 function planBackup(s){
  io.checkArchive?.()
  const x=codec.unpackArchive(s)
  checkArchive(x)
  x.items=inventory(x.items)
  for(const row of x.builds)if(row)row.b=normalizeBuild(row.b)
  const bs=validateRecords(x)
  const incoming=normalizedSlots(x.wardrobe===undefined?{}:x.wardrobe)
  // A merge rewrites all stores. Validate existing records as thoroughly as
  // incoming ones before showing a plan or allowing the first write.
  const localArchive=archive(),localBuilds=validateRecords(localArchive)
  const slots=localArchive.wardrobe||{}
  const counts={builds:0,items:0,slots:0,conflicts:0,duplicates:0,stars:0,gems:0,marks:0,skipped:0}
  const rows=builds.slice(),existing=new Map()
  localBuilds.forEach((row,index)=>existing.set(signature([row.name,row.b]),index))
  for(const row of bs){
   const k=signature([row.name,row.b]),index=existing.get(k)
   if(index==null){existing.set(k,rows.length);rows.push(row);counts.builds++}
   else if(row.star&&!rows[index].star){rows[index]={...rows[index],star:true};counts.stars++}
   else counts.duplicates++
  }
  const items=data.items.slice(),seen=new Map()
  const itemKey=a=>a.i===7?'g'+a.key:signature({...a,star:false})
  items.forEach((a,i)=>seen.set(itemKey(a),i))
  for(const item of x.items){
   const k=itemKey(item),i=seen.get(k)
   if(i==null){seen.set(k,items.length);items.push(item);counts.items++;continue}
   const old=items[i],increase=item.i===7&&(item.count||1)>(old.count||1),star=item.star&&!old.star
   if(!increase&&!star){counts.duplicates++;continue}
   items[i]={...old,...(increase?{count:item.count}:{}),...(star?{star:true}:{})}
   if(increase)counts.gems++
   if(star)counts.stars++
  }
  for(const [weapon,list] of Object.entries(incoming)){
   list.forEach((entry,i)=>{
    if(!entry)return
    if(!io.slots){counts.skipped++;return}
    const here=(slots[weapon]??=[])[i]
    if(!here){slots[weapon][i]=entry;counts.slots++}
    else if(signature(here)===signature(entry))counts.duplicates++
    else counts.conflicts++
   })
  }
  const next={version:2,builds:rows,items,wardrobe:slots}
  for(const k of ['bad','favs']){
   const ids=new Set(data[k])
   for(const id of x[k]){
    if(ids.has(id))counts.duplicates++
    else{ids.add(id);counts.marks++}
   }
   next[k]=[...ids]
  }
  checkArchive(next);codec.packArchive(next)
  return {counts,next}
 }
 function previewBackup(s){return planBackup(s).counts}
 function restoreBackup(s){
  const {counts,next}=planBackup(s)
  const {items,favs,bad}=next
  if(io.commitArchive){
   const saved=io.commitArchive(next)
   if(saved?.then)return saved.then(publish)
  }
  else{
   io.write({items,favs,bad})
   try{io.writeBuilds(next.builds)}
   catch(e){save();throw e}
  }
  return publish()
  // Publish the new in-memory view only after every store accepted the data.
  function publish(){
   for(const [i,old] of builds.entries())if(next.builds[i]!==old){
    old.star=next.builds[i].star;next.builds[i]=old
   }
   builds.length=0
   for(const row of next.builds)builds.push(row)
   Object.assign(data,{items,favs,bad});wardrobe=next.wardrobe
   return counts
  }
 }
 function toggle(key,id){
  const a=data[key],old=a.slice()
  if(a.includes(id))a.splice(a.indexOf(id),1);else a.push(id)
  try{save()}catch(e){data[key]=old;throw e}
 }
 return {current,builds,sel,data,info,brief,inspect,listing,equipped,piece,catalogList,gemSlots,withItem,addItem,addBuild,edit,pick,compare,code,link,parse,shareBuild,artwork,backup,summary,previewBackup,restoreBackup,toggle,weaponNames}
}
module.exports={create,faces,SITE,tabs,categories,codecs,fmt,backupLimits}
