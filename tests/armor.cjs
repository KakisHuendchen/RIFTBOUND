// node tests/armor.cjs — no network or player storage.
const assert=require('node:assert/strict'),path=require('node:path')
const engine=require(path.resolve(__dirname,'../build/engine.js')),E=engine.studio
const {catalog,armorUpgrade:up}=E,rarity=require('../data/rarity.json')
const {create,codecs}=require('../src/studio/model'),pako=require('../vendor/pako')
const original=engine.pack(),clone=structuredClone,codec=codecs(pako)
const model=opts=>create(engine,{read:()=>null,builds:()=>[],slots:()=>({}),current:()=>clone(original),...opts},pako)
const m=model(),id=name=>{const key=catalog.findIndex(a=>a[0]===name);assert.ok(key>=0,name);return key}
const slots=v=>v.slice(2,5),counts={5:0,6:0}
for(const [key,v] of catalog.entries()){
 const r=rarity[key],eligible=['头','胸','手','腰','腿'].includes(v[1])&&(r===5||r===6)
 assert.equal(!!up.can(key),eligible,v[0])
 if(!eligible)continue
 counts[r]++
 const normal=clone(v),i=['','头','胸','手','腰','腿'].indexOf(v[1]),c=clone(original.config)
 c.gear[i]=key
 assert.deepEqual(up.row(key,false),normal)
 assert.deepEqual(up.get(c,key),normal)
 const expected=clone(normal)
 for(let j=0;j<(r===5?3:2);j++)expected[j+2]=Math.min(3,v[j+2]+1)
 c.transcend=[key]
 assert.deepEqual(up.row(key,true),expected,v[0])
 assert.deepEqual(up.get(c,key),expected,v[0])
 assert.deepEqual(catalog[key],normal)
}
assert.deepEqual(counts,{5:200,6:186})
for(const [name,before,after] of [
 ['护火龙腕甲β','211','321'],['巨蜂头盔α','000','111'],['盛开护腰α','220','331'],
 ['泡狐龙腕甲β','300','310'],['泡狐龙腰甲β','321','331'],['鬼之外衣α','310','320'],['锁甲头饰α','110','221']
]){
 assert.equal(slots(catalog[id(name)]).join(''),before)
 assert.equal(slots(up.row(id(name),true)).join(''),after)
}

const arms=id('护火龙腕甲β'),base=clone(original)
base.config.gear[3]=arms
base.config.gems[3]=[-1,-1,-1]
delete base.config.transcend
const boosted=clone(base)
boosted.config.transcend=[arms]
assert.deepEqual(m.inspect(base).scores,m.inspect(boosted).scores)
const gem=name=>({i:7,key:id(name),w:base.w})
const trio=['连击珠【3】','浑身珠【2】','加护珠【1】'].map(gem)
const available=(b,a)=>m.gemSlots(b,a).filter(o=>o.i===3).map(o=>o.j)
assert.deepEqual(trio.map(a=>available(base,a)),[[],[0],[0,1,2]])
assert.deepEqual(trio.map(a=>available(boosted,a)),[[0],[0,1],[0,1,2]])
assert.throws(()=>m.withItem(base,trio[0],9))
const full=trio.reduce((b,a,j)=>m.withItem(b,a,9+j),boosted)
const gems=trio.map(a=>a.key)
assert.deepEqual(full.config.gems[3],gems)
const piece=m.equipped(full).find(a=>a.i===3)
assert.equal(piece.transcended,true)
assert.deepEqual(m.piece(piece).slots,[3,2,1])
assert.deepEqual(m.withItem(base,piece).config.transcend,[arms])
const normal=m.withItem(full,{i:3,key:id('黑蚀龙腕甲β'),w:base.w})
assert.deepEqual(normal.config.transcend??[],[])
const set=clone(full),parts=['巨蜂头盔α','护火龙铠甲β','护火龙腕甲β','护火龙腰甲β','护火龙护腿β'].map(id)
set.config.gear.splice(1,5,...parts)
set.config.transcend=parts
set.config.gems.splice(1,5,Array(3).fill(gems[2]),[gems[0],gems[2],-1],gems,[gems[0],gems[0],gems[2]],[gems[0],gems[2],-1])
assert.deepEqual(m.parse(m.code(set)).config.transcend,parts)
assert.deepEqual(m.withItem(set,{i:3,key:id('泡狐龙腕甲β'),w:set.w}).config.transcend,parts.filter(key=>key!==arms))

function reject(b){
 assert.throws(()=>E.validate(b))
 assert.throws(()=>m.parse(codec.encode(b)))
}
for(const bad of [null,true,{},String(arms),[String(arms)],[arms,arms],[id('泡狐龙腕甲β')],[base.config.gear[0]],[-1],[catalog.length]]){
 const b=clone(base);b.config.transcend=bad;reject(b)
}
for(const name of ['护火龙腕甲','黑蚀龙腕甲β']){
 const b=clone(base);b.config.gear[3]=id(name);b.config.transcend=[id(name)];reject(b)
}
const stripped=clone(full);delete stripped.config.transcend;reject(stripped)
for(const [j,key] of [[1,gems[0]],[2,gems[1]],[0,catalog.findIndex(a=>a[1]==='武器珠'&&a[2]===1)]]){
 const b=clone(full);b.config.gems[3][j]=key;reject(b)
}
for(const pair of [[base,full],[full,base]]){
 const cmp=m.compare(pair.map(b=>({b})),50,true)
 assert.ok(cmp.comparable)
 for(const [j,{b}] of cmp.arr.entries()){
  const c=pair[j].config
  assert.deepEqual(b.config.transcend??[],c.transcend??[])
  assert.deepEqual(b.config.gems[3],c.gems[3])
 }
}
for(const b of [base,full]){
 const code=m.code(b)
 assert.ok(code.startsWith('RB2.'))
 assert.deepEqual(m.parse(code).config,m.inspect(b).b.config)
}
const source=model({read:()=>({items:[piece],favs:[],bad:[]}),builds:()=>[{b:full,name:'试装'}],
 slots:()=>({[full.w]:[{label:'试装',c:full.config,fireMode:0}]})})
let saved
const target=model({commitArchive:v=>{saved=clone(v)}}),backup=source.backup()
// Cut exact bytes off the zlib trailer, keeping base64 valid so a formatting
// error can't mask a decoder accepting incomplete output.
for(const code of [m.code(full),backup]){
 const [prefix,body]=code.split('.'),bytes=Buffer.from(body,'base64url')
 for(const missing of [1,2,3,4]){
  const partial=prefix+'.'+bytes.subarray(0,-missing).toString('base64url')
  if(prefix==='RB2')assert.throws(()=>m.parse(partial))
  else assert.throws(()=>target.restoreBackup(partial))
 }
}
assert.equal(saved,undefined)
const damaged=codec.unpackArchive(backup)
delete damaged.items[0].transcended
assert.throws(()=>target.restoreBackup(codec.packArchive(damaged)))
assert.equal(saved,undefined)
target.restoreBackup(backup)
for(const c of [saved.builds[0].b.config,saved.wardrobe[full.w][0].c]){
 assert.deepEqual(c.transcend,[arms]);assert.deepEqual(c.gems[3],gems)
}
assert.equal(saved.items[0].transcended,true)
assert.deepEqual(saved.items[0].gems,gems)
assert.deepEqual(engine.pack(),original)
console.log('386 armor upgrades, slot limits, jewels, validation, locked comparison, RB2 and backup checks passed')
