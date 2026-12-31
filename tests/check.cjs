const e=require('../build/engine'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
let failures=[],moves=0,hunts=0,parts=0,gear=0
function run(where,test){try{test()}catch(err){failures.push([where,err.stack.split('\n').slice(0,3)])}}
const init=e.pack(),chk=()=>{let v=e.home();assert(Number.isFinite(+v.all));assert.equal(v.hz.length,8);assert(v.hz.every(Number.isFinite));return v}
assert.equal(chk().average,'191.3');assert.equal(chk().all,'620.9')
e.change('mode',0);assert.equal(chk().all,'540.3');e.load(init)
for(let [i,n] of e.choices('hunt').items){
 e.change('hunt',i)
 for(let [j,t] of e.choices('tier').items)run(n+t,()=>{
 e.change('tier',j);hunts++;e.panel('right',3)
 for(let m of [0,1]){e.change('mode',m);for(let [p,s] of e.choices('part').items){
 e.change('part',p);assert.equal(chk().selected,s);parts++}}
 e.load(e.pack())
 })
}
e.load(init)
for(let w=0;w<14;w++){
 e.change('weapon',w)
 const backup=e.pack()
 for(let k of ['left','right'])for(let t=0;t<4;t++)run([w,k,t],()=>e.panel(k,t))
 for(let i=0;i<7;i++)run([w,i],()=>{
  e.panel('left',4,i)
  for(let [id,name] of e.choices('gear.'+i).items.slice(0,i?2:200)){
   e.change('gear.'+i,id);chk();gear++
  }
  e.load(backup)
 })
 for(let p=0;p<3;p++)run([w,'preset',p],()=>{e.change('preset',p);chk();e.load(e.pack());e.load(backup)})
 e.load(backup);e.panel('left',3)
 for(let [id,n] of e.choices('move').items)run([w,id,n],()=>{
  e.change('move',id);e.panel('left',3);e.panel('right',2);chk();e.load(e.pack());moves++
 })
 e.load(backup)
}
e.load(init)
e.change('supply.trio',1);assert(+chk().all>620.9);e.change('path',0);e.change('pin','头部');assert.equal(chk().key,'头部')
e.load(init)
console.log({moves,hunts,parts,gear,errors:failures.length});console.log(JSON.stringify(failures.slice(0,5)))
if(failures.length)process.exitCode=1
