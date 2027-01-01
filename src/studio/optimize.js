// A fresh calculator per job. This generator is shared by the worker and
// the cooperative path. Yield positions never alter iteration or tie order.
module.exports.optimize=function* optimize(build){
 load(build)
 // Only this isolated job can see these tables. All armor and gem variants
 // for one gun share the same immutable magazine and restoration parameters.
 if(w===11||w===12){
  const mechanical=new WeakMap(),standard=new WeakMap()
  const {ammunition}=forge,{normalize}=kit
  forge.ammunition=(weapon,art)=>{
   if(!mechanical.has(art))mechanical.set(art,ammunition(weapon,art))
   return mechanical.get(art)
  }
  kit.normalize=table=>{
   if(!standard.has(table))standard.set(table,normalize(table))
   return standard.get(table)
  }
 }
 const modeKey=kind(),aim=config.ammo,initial=config,baseline=[routes(0),routes(1)]
 const weapons=ind(catalog,(v,i)=>{
  if(v[1]!==types[w]||rarity[i]!==8)return false
  if(w===13&&config.bottle!==-1&&config.move!==2)return kit.coatings({gear:[i]}).includes(kit.coat())
  if(w===11||w===12){
   const am=kit.normalize(ammo[i]||{})[aim||'normal']
   return !!am&&(!kit.rapid(modeKey)||am[2])
  }
  return true
 }).map(x=>x[1])
 if(!weapons.includes(initial.gear[0]))weapons.push(initial.gear[0])
 const mech=forge.candidates(w,modeKey,initial)
 const compare=weapons.filter(id=>forge.focus(w,id)<0).map(id=>[id,null]).concat(mech)
 const list=[],total=3*compare.length
 const {transcend,...standard}=initial
 const armors=transcend?.length?[...foundations,initial.gear.slice(1,6)]:foundations
 let done=0,tested=0
 for(const f of [0,1,2]){
  fireMode=f
  let winner,count=0
  // Artian element and restoration rolls change weapon damage, but the
  // skill sources only depend on the base ID, set/group, gems and armor.
  // Cache only these aggregates, never a damage score or a path.
  const aggregates=new Map()
  function check(c,cache,index){
   config=c
   const triggered=triggerConfig(c)
   const equipped=cache?(cache[index]??=gearSkills(triggered)):gearSkills(triggered)
   if(f===2&&equipped.sk[21]<5)return
   stats=calcWithTriggers(triggered,equipped)
   combo=getMove()
   const value=baseline.map((paths,m)=>Math.max(...(paths[0].length===combo.num?paths:routes(m)).map(p=>evaluatePath(p,m).all)))
   const mean=(value[0]*(100-rate)+value[1]*rate)/100
   count++
   if(!winner||mean>winner.mean)winner={mean,value,c:clone(c),f,sec:combo.sec,sk:stats.sk}
  }
  check(initial)
  const pool=new Set(),shells=[]
  for(const set of armors)for(const charm of ['挑战护石Ⅲ','痛击护石Ⅲ','连击护石Ⅲ',...(f===2?['底力护石Ⅳ']:[])]){
   const ids=set.concat(ix(charm))
   const upgrades=transcend?.filter(id=>set.includes(id))
   const equipment=upgrades?.length?{...standard,transcend:upgrades}:standard
   for(const seq of [[3,4,19,5,6,8,16],[4,19,3,6,5,8,16],[19,3,4,5,8,6,16],[7,3,4,5,6,8,16]]){
    const g=decorate(ids,[...(f===2?[21]:[]),...seq.filter(v=>v!==8||!f)],'防具珠',equipment)
    const key=JSON.stringify([ids,g])
    if(!pool.has(key)){pool.add(key);shells.push([ids,g,equipment])}
   }
  }
  yield {done,total,f,count:tested+count}
  for(const [id,art] of compare){
   const bottle=w===13&&initial.bottle!==-1?kit.coatings({gear:[id],art}).indexOf(kit.coatings(initial)[initial.bottle||0]):initial.bottle
   const el=[11,12].includes(w)?elementId.indexOf(modeKey):art?art[1]:attr.indexOf(catalog[id][7])
   const special=modeKey==='dragonShot'||modeKey==='pierce'?20:w===13?18:w>=11?17:2
   const seen=new Set()
   for(const pri of [[2,1,0],[1,2,0],[0,2,1],[special,2,1],[...(el>0?[8+el]:[]),2,1]]){
    const g=decorate([id],pri,'武器珠')[0],key=g.join()
    if(seen.has(key))continue
    seen.add(key)
    const idKey=art&&[id,art[0],art[4],art[5],key].join('|')
    if(idKey&&!aggregates.has(idKey))aggregates.set(idKey,[])
    const cache=idKey&&aggregates.get(idKey)
    let index=0
    for(const [ids,armor,equipment] of shells)check({...equipment,art,bottle,gear:[id,...ids],gems:[g,...armor]},cache,index++)
    yield {done,total,f,count:tested+count}
   }
   done++
  }
  tested+=count
  if(winner)list.push({...winner,count})
 }
 return {list,regular:compare.length-mech.length,mechanical:mech.length,armorCount:armors.length}
}
