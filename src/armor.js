// Save only equipped armor IDs. Never trust slot levels supplied by a share
// code, mutate the base catalog, or let a replacement inherit the old upgrade.
// https://mhwildsbuilds.wiki/armor/transcendence/
// https://gamewith.jp/mhwilds/536246 (piece-by-piece slot table)
const armorUpgrade=(()=>{
 const upgraded=new Map()
 catalog.forEach((v,id)=>{
  if(!slots.includes(v[1])||![5,6].includes(rarity[id]))return
  const copy=v.slice(),count=rarity[id]===5?3:2
  // Empty positions become level 1. A capped position never rolls over.
  for(let j=0;j<count;j++)copy[j+2]=Math.min(3,v[j+2]+1)
  upgraded.set(id,copy)
 })
 const can=id=>upgraded.has(id)
 const has=(c,id)=>!!c.transcend?.includes(id)
 const row=(id,on)=>on&&can(id)?upgraded.get(id):catalog[id]
 const get=(c,id)=>row(id,has(c,id))
 const name=(c,id)=>catalog[id][0]+(has(c,id)?' · 极限强化':'')
 // Both the workshop and the inventory accept e.g. 护火龙手b.
 const alias=s=>s.toLowerCase().replace(/\s/g,'').replace(/b$/,'β').replace(/a$/,'α')
  .replace('头盔','头').replace('铠甲','胸').replace('腕甲','手').replace('腰甲','腰').replace('护腿','腿')
 const matches=(id,term)=>catalog[id][0].includes(term)||alias(catalog[id][0]).includes(alias(term))
 function validUpgrades(c){
  const ids=c.transcend
  return ids===undefined||Array.isArray(ids)&&ids.length<=5&&new Set(ids).size===ids.length&&
   ids.every(id=>can(id)&&c.gear.slice(1,6).includes(id))
 }
 function replace(c,i,id,on){
  if(on&&!can(id))throw Error('此装备不可强化孔位')
  c.gear[i]=id
  const ids=c.gear.slice(1,6).filter(k=>k===id?on:has(c,k))
  if(ids.length)c.transcend=ids
  else delete c.transcend
 }
 return {can,has,row,get,name,matches,valid:validUpgrades,replace}
})()
