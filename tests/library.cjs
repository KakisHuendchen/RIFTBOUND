// Run with node tests/library.cjs. No browser, WeChat or player data.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const vm=require('node:vm')
const engine=require('../build/engine'),pako=require('../vendor/pako')
const {create,codecs}=require('../src/studio/model'),session=require('../src/studio/session')
const io={read:()=>null,builds:()=>[],write(){},writeBuilds(){},current:engine.pack,
 image:n=>n,wide:()=>false,msg(){},ask:async(_,v)=>v,confirm:async()=>true,export:async()=>{}}
const model=(options={})=>create(engine,{...io,...options},pako)
const original=engine.pack()

function statusSharing(){
 const a=session(engine,io,pako),m=a.m,profiles=require('../src/status_monsters.json')
 const expected=require('../src/status_weapons.json')
 try{
  const checked=new Set()
  for(let w=0;w<14;w++){
   for(const item of m.catalogList(1,w)){
    if(!expected[item.key])continue
    const v=m.piece(item)
    assert.deepEqual([v.el,v.elem],expected[item.key])
    checked.add(item.key)
   }
  }
  assert.equal(checked.size,Object.keys(expected).length)
  engine.change('weapon',0);engine.change('gear.0',13)
  const b=engine.pack(),p=m.inspect(b)
  assert.deepEqual(p.status,['毒',500])
  assert.deepEqual([p.element,p.elem],['无',0])
  assert.deepEqual(m.parse(m.code(b)),p.b)
  a.open('share')
  assert.equal(a.render().poster.attackLabel,'基础毒 500')
  assert(m.artwork(b).length&&m.artwork(b).every(n=>profiles[n].毒.base===100))
  assert.deepEqual(engine.pack(),b)
  engine.change('weapon',8);engine.change('gear.0',708)
  const axe=engine.pack();axe.config.tech=3
  assert.equal(m.inspect(engine.pack()).coating,'毒瓶')
  assert.equal(m.inspect(axe).statusName,'')
  engine.change('weapon',13);engine.change('gear.0',1116);engine.change('opt.bottle',1)
  const blast=m.inspect(engine.pack())
  assert.deepEqual([blast.coating,blast.element,blast.elem,blast.statusName],['爆破瓶','无',0,'爆破'])
  engine.change('opt.bottle',-1)
  assert.equal(m.inspect(engine.pack()).element,'雷')
 }finally{engine.load(original)}
}

function archives(){
 const m=model(),rows=[]
 for(let i=0;i<14;i++){
  engine.change('weapon',i)
  const b=engine.pack()
  rows.push(b)
  assert.deepEqual(m.parse(m.link(b)),m.parse(m.code(b)))
  for(const a of m.equipped(b))m.addItem(a)
 }
 engine.load(original)
 for(const b of rows){
  const serialized=JSON.stringify(b)
  assert.deepEqual(engine.studio.skillNames(b),engine.studio.probe(b).act)
  assert.equal(JSON.stringify(b),serialized)
  assert.deepEqual(engine.pack(),original)
 }
 for(let i=0;i<501;i++)m.addBuild(rows[i%14],'配装 '+i)
 const measured={...engine.studio},probe=measured.probe
 let probes=0,skillReads=0
 measured.probe=b=>{probes++;return probe(b)}
 measured.skillNames=b=>{skillReads++;return engine.studio.skillNames(b)}
 const test=create({studio:measured},{...io,builds:()=>m.builds},pako)
 const timings=[]
 for(const q of ['技能检索测试','技能检索测试2','技能检索测试3']){
  const start=performance.now()
  assert.equal(test.listing(0,q).length,0)
  timings.push((performance.now()-start).toFixed(1))
 }
 assert.equal(probes,0,'Filtering a library must not run combat simulations')
 assert.equal(skillReads,501,'Searchable skills are indexed once per snapshot')
 const b=m.backup(),restored=model()
 restored.restoreBackup(b);restored.restoreBackup(b)
 assert.equal(restored.builds.length,501)
 assert.equal(restored.data.items.length,m.data.items.length)
 const star=model()
 star.addBuild(original,'同名');star.edit(0,0,'star');star.addBuild(original,'同名')
 const dest=model()
 dest.restoreBackup(star.backup())
 assert.equal(dest.builds.length,1);assert.equal(dest.builds[0].star,true)
 const large=model({builds:()=>Array.from({length:2001},()=>({b:original}))})
 const parts=large.backup().split('\n')
 assert.equal(parts.length,2)
 assert.throws(()=>model().previewBackup(parts[0]),/缺少/)
 assert.equal(model().previewBackup(parts.reverse().join('\n')).builds,2001)
 assert.throws(()=>codecs(pako).encode('a'.repeat(3500001),'RBK2.'),/超出容量/)
 const corrupt=model({builds:()=>[{b:null}]})
 assert.throws(()=>corrupt.backup(),/第 1 套/)
 console.log('501 builds, '+dest.builds.length+' starred, '+m.data.items.length+' pieces. Search ms:',timings.join(', '))
}

async function preview(){
 const a=session(engine,io,pako),b=engine.pack()
 b.config.gems[0]=[-1,-1,-1]
 a.open('import',a.m.code(b))
 const differences=a.render().cmp.lines.filter(x=>x.diff).map(x=>x.name)
 for(const s of ['主武器镶嵌','看破','超会心'])assert(differences.includes(s))
 await a.action('vault');await a.action('tab',1);await a.action('choose',1)
 const before=a.render()
 assert.equal(before.items.length,24)
 a.s.query=before.items[4].name
 await a.action('collect',before.items[0].collectKey)
 assert.equal(a.m.data.items[0].name,before.items[0].name)
 await a.action('backup');await a.action('export')
 assert(a.render().backups.startsWith('RBK2.'))
 await a.action('recover')
 assert(!('backups' in a.render())&&!('raw' in a.render()))
 await a.action('share')
 assert.equal(a.render().poster.code,a.shareValues().code)
 await a.action('conditions')
 assert.equal(a.shareValues().show,false)
}

async function draftComparison(){
 let result=null,source=null,closed=false,keep=false,name=null,stored=[],blocked=false
 const a=session(engine,{...io,editCopy:async b=>{source=b;return result},close:()=>{closed=true},
  ask:async()=>name,confirm:async()=>!keep,choose:async()=>0,
  writeBuilds:rows=>{if(blocked)throw Error('存储不可用');stored=JSON.parse(JSON.stringify(rows))}},pako)
 a.open('compare')
 await a.action('copyB')
 assert.deepEqual(source,original);assert.equal(a.render().single,true)
 result=engine.pack()
 result.config.gems[0]=[-1,-1,-1]
 await a.action('copyB')
 const first=a.render()
 assert(first.draft&&first.unsaved&&!first.identical)
 assert.equal(first.cmp.lines[0].name,'主武器镶嵌')
 assert.deepEqual(first.cmp.cols.map(x=>x.letter),['A','B'])
 await a.action('ratio',50)
 const expected=result
 result=null
 await a.action('editB')
 assert.equal(source.rate,50)
 assert.equal(source.pathMode,3)
 assert.deepEqual(source.customPaths,a.m.inspect(original).routeIds)
 assert.deepEqual(source.config.gems,expected.config.gems)
 assert.equal(a.m.compare([{b:source}]).arr[0].mean,a.render().cmp.cols[1].mean)
 await a.action('saveB')
 assert.equal(stored.length,0)
 keep=true;await a.action('close')
 assert.equal(closed,false)
 await a.action('vault');await a.action('compare')
 assert.equal(a.render().cmp.rate,50)
 assert.equal(a.render().unsaved,true)
 blocked=true;name='试换珠子'
 await assert.rejects(a.action('saveB'),/存储不可用/)
 assert.equal(a.m.builds.length,0);assert.equal(a.render().unsaved,true)
 const shown=a.render().cmp.cols[1].mean
 blocked=false;await a.action('saveB')
 assert.equal(stored.length,1)
 const snapshot=stored[0].b
 assert.equal(snapshot.rate,50)
 assert.equal(snapshot.pathMode,3)
 assert.deepEqual(snapshot.customPaths,a.m.inspect(original).routeIds)
 assert.deepEqual(snapshot.config.gems,expected.config.gems)
 assert.equal(a.m.compare(stored).arr[0].mean,shown)
 assert.equal(a.render().unsaved,false)
 await a.action('lock')
 await a.action('row',2)
 const checkSaved=()=>{
  const v=a.render()
  assert.equal(v.cmp.cols.length,3)
  assert.equal(v.cmp.rate,50);assert.equal(v.lock,false)
  assert.equal(v.cmp.cols[1].mean,shown);assert.equal(v.unsaved,false)
 }
 checkSaved()
 await a.action('import',a.m.code(original))
 assert.equal(a.render().cmp.rate,original.rate);assert.equal(a.render().lock,true)
 await a.action('lock');assert.equal(a.render().lock,false)
 await a.action('lock');await a.action('back');checkSaved()
 await a.action('vault');name='另一套珠子';await a.action('rename',0)
 await a.action('compare');checkSaved()
 assert.equal(a.render().cmp.cols[1].name,name)
 await a.action('lock')
 await a.action('editB')
 assert.deepEqual(source,snapshot)
 assert.equal(a.render().unsaved,false)
 await a.action('ratio',66);assert.equal(a.render().unsaved,true)
 await a.action('ratio',50);assert.equal(a.render().unsaved,false)
 result=engine.pack()
 await a.action('editB')
 assert.equal(a.render().unsaved,true)
 assert.deepEqual(stored[0].b,snapshot)
 result=expected
 await a.action('editB')
 assert.equal(a.render().unsaved,false)
 keep=false
 await a.action('vault');await a.action('delete',0);await a.action('compare')
 assert.equal(stored.length,0)
 assert.equal(a.render().unsaved,true)
 assert.equal(a.render().cmp.cols[1].mean,shown)
 await a.action('saveB')
 assert.deepEqual(stored[0].b,snapshot)
 await a.action('close');assert.equal(closed,true)
 a.open('compare')
 await a.action('chooseB')
 assert.equal(a.render().cmp.cols[1].name,name)
 assert.equal(a.render().draft,false)
 assert.deepEqual(engine.pack(),original)
}

async function storage(){
 const storage=new Map()
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
 const script=readFileSync(require.resolve('../src/studio/gateway'),'utf8')
 async function tab(){
  let api
  const el={querySelector:()=>null,insertAdjacentHTML(){},setAttribute(){}}
  const window={addEventListener(){},RBStudio:x=>{api=x}}
  vm.runInNewContext(script,{document:{body:{removeAttribute(){}},querySelector:()=>el,getElementById:()=>null},
   window,localStorage,location:{hash:''},$:()=>el,pack:io.current,libraryData:[],
   dlg:{},rift:{close(){}},reportUI:{close(){}},toast:assert.fail})
  await window.openStudio('vault')
  return model(api)
 }
 const a=await tab(),b=await tab()
 a.addBuild(original,'A')
 assert.throws(()=>b.addBuild(original,'B'),/重新打开/)
 assert.equal(b.builds.length,0)
 assert.deepEqual((await tab()).builds.map(x=>x.name).join(','),'A')
 const c=await tab()
 c.toggle('favs',1)
 assert.throws(()=>a.toggle('favs',2),/重新打开/)
 assert.equal((await tab()).data.favs.join(','),'1')
 const d=await tab(),source=model()
 source.toggle('favs',3);source.addBuild(original,'B')
 c.addBuild(original,'C')
 assert.throws(()=>d.restoreBackup(source.backup()),/重新打开/)
 const final=await tab()
 assert.equal(final.builds.map(x=>x.name).join(','),'C,A')
 assert.equal(final.data.favs.join(','),'1')
}
async function run(){
 statusSharing();archives();await preview();await draftComparison();await storage()
 assert.deepEqual(engine.pack(),original)
 console.log('Studio archive, import, catalog, search, and stale browser tab checks passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
