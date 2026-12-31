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
 assert.throws(()=>large.backup(),/超出容量/)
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

async function storage(){
 const storage=new Map()
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
 const script=readFileSync(require.resolve('../src/studio/gateway'),'utf8')
 async function tab(){
  let api
  const el={querySelector:()=>null,insertAdjacentHTML(){}}
  const window={addEventListener(){},RBStudio:x=>{api=x}}
  vm.runInNewContext(script,{document:{querySelector:()=>el,getElementById:()=>null},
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
 statusSharing();archives();await preview();await storage()
 assert.deepEqual(engine.pack(),original)
 console.log('Studio archive, import, catalog, search, and stale browser tab checks passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
