// Run with node --test src/journal/backup-test.cjs. Synthetic records only.
const test=require('node:test')
const assert=require('node:assert/strict')
const core=require('./archive.js'),backup=require('./backup.js')
const report=n=>({...core.example(n,'锁刃龙 / 历战王','弓',1700000000000+n),source:'hunterpie',id:'fixture-'+n})
const json=obj=>new Blob([JSON.stringify(obj)])
const legacy=(...records)=>json({format:'riftbound-2',records})
const counts=p=>[p.added,p.duplicates,p.conflicts]

test('整页边界按主键排除上一段末项，事务完成前不发布，单条变更只读对应键',t=>{
 if(!globalThis.IDBKeyRange){
  globalThis.IDBKeyRange={lowerBound:(lower,lowerOpen)=>({lower,lowerOpen})}
  t.after(()=>{delete globalThis.IDBKeyRange})
 }
 const base=report(1),rows=Array.from({length:1024},(_,i)=>({...base,id:'item-'+String(i).padStart(4,'0'),at:base.at+i}))
 const cache=backup.recordCache(),requests=[],keys=[]
 const store={
  getAll(range,count){
   assert.equal(count,512)
   if(range)assert.equal(range.lowerOpen,true)
   const result=rows.filter(r=>!range||r.id>range.lower).slice(0,count)
   const req={result};requests.push(req);return req
  },
  get(id){keys.push(id);return {result:rows.find(r=>r.id===id)}}
 }
 const publish=backup.readChanges(store)
 for(const req of requests)req.onsuccess()
 assert.deepEqual(requests.map(r=>r.result.length),[512,512,0])
 assert.equal(cache.list.length,0)
 publish(cache)
 assert.deepEqual(cache.list,rows.slice().reverse())
 const prior=cache.list,removed=rows.pop()
 backup.readChanges(store,[removed.id])(cache)
 assert.deepEqual(keys,[removed.id])
 assert.equal(prior.length,1024)
 assert.deepEqual(cache.list,rows.slice().reverse())
})

test('旧备份仅取战报，预览和重新导出不掺入本机记录',async()=>{
 const rows=await backup.decode([legacy(report(1),report(2))])
 const local=[report(3),report(1)]
 const p=backup.plan(rows,local)
 assert.deepEqual(counts(p),[1,1,0])
 const files=await backup.encode(p.preview)
 assert.equal(files.length,1)
 assert.deepEqual(JSON.parse(await files[0].blob.text()),{format:'riftbound-2',records:rows})
 assert.deepEqual(local,[report(3),report(1)])
})
test('新旧文件均校验成功状态和来源，拒绝队友信息、失败、混合与空备份',async()=>{
 const r=report(1)
 for(const records of [[{...r,team:[]}],[{...r,result:'failed'}],[r,core.example(1)],[]]){
  await assert.rejects(backup.decode([legacy(...records)]))
  await assert.rejects(backup.encode(records))
 }
 await assert.rejects(backup.decode([legacy(r),legacy(r)]))
 await assert.rejects(backup.merge(null,[core.example(9)]),/示例/)
})
test('忽略属性顺序，备份内同编号异内容和本机冲突都不会覆盖',()=>{
 const r=report(1),s=report(2)
 const same={...r,states:Object.fromEntries(Object.entries(r.states).reverse())}
 const p=backup.plan([same,{...s,total:s.total+1},report(3),report(3),report(4),{...report(4),dps:0}],[r,s])
 assert.deepEqual(counts(p),[1,2,3])
 assert.deepEqual(p.additions,[report(3)])
 assert.deepEqual(p.preview.map(x=>x.id),[r.id,s.id,report(3).id])
})
test('逐秒伤害随新旧战报一起备份恢复，等总伤异曲线按冲突处理',async()=>{
 const old=report(1)
 const row={...report(2),v:3,duration:3500,states:{},total:350,dps:100,damage1s:[120,0,180,50]}
 const variant={...row,damage1s:[0,120,180,50]}
 const mixed=[old,row]
 const single=await backup.encode(mixed)
 assert.equal(single.length,1)
 const restored=await backup.decode([single[0].blob])
 assert.deepEqual(restored,mixed)
 const db=database([old])
 assert.deepEqual(counts(await backup.merge(db,restored)),[1,1,0])
 assert.deepEqual(db.rows,mixed)
 assert.deepEqual(counts(await backup.merge(database(mixed),[variant])),[0,0,1])
 assert.deepEqual(counts(backup.plan([row,variant])),[0,0,2])
 assert.equal(backup.same(row,variant),false)
 for(const damage1s of [[120,0,180], [120,0,179,50], [120,-1,181,50]]){
  await assert.rejects(backup.decode([legacy(old,{...row,damage1s})]))
 }
 const many=Array.from({length:10},(_,i)=>({...row,id:'curve-'+i}))
 const chunks=(await backup.encode(many,1250)).map(f=>f.blob)
 assert.ok(chunks.length>1)
 assert.deepEqual(await backup.decode([...chunks].reverse()),many)
 const edited=JSON.parse(await chunks[0].text())
 edited.records[0].damage1s=variant.damage1s
 await assert.rejects(backup.decode([json(edited),...chunks.slice(1)]),/校验失败/)
})
test('UTF-8 分卷可乱序恢复，拒绝混卷、缺卷、重卷和篡改',async()=>{
 const rows=Array.from({length:12},(_,i)=>report(i))
 const files=await backup.encode(rows,2600)
 const pieces=files.map(x=>x.blob)
 assert.ok(files.length>2&&files.every(f=>f.blob.size<=2600))
 assert.deepEqual(await backup.decode(pieces.slice().reverse()),rows)
 await assert.rejects(backup.decode(pieces.slice(1)),/缺少第 1 卷/)
 await assert.rejects(backup.decode([pieces[0],...pieces]),/重复/)
 const other=await backup.encode(rows,2600)
 await assert.rejects(backup.decode([other[0].blob,...pieces.slice(1)]),/不同批次/)
 const edited=JSON.parse(await pieces[0].text())
 edited.records[0].dps++
 await assert.rejects(backup.decode([json(edited),...pieces.slice(1)]),/校验失败/)
})
// The HTML integration suite uses a real browser. This isolated adapter
// exercises request success followed by a transaction abort deterministically.
function database(rows,fail=false){
 const db={rows,transaction(name,mode){
  assert.equal(name,'records');assert.equal(mode,'readwrite')
  const draft=rows.slice(),read={result:rows.slice()}
  let aborted=false,count
  const store={getAll:()=>read,add:r=>{assert.ok(!draft.some(x=>x.id===r.id));draft.push(r)}}
  store.count=()=>count={result:draft.length+(fail==='count'?1:0)}
  const tx={objectStore:()=>store,abort:()=>{aborted=true}}
  queueMicrotask(()=>{
   read.onsuccess()
   if(count)count.onsuccess()
   if(fail===true||aborted)return tx.onabort()
   db.rows=draft;tx.oncomplete()
  })
  return tx
 }}
 return db
}
test('只插入新编号，二次合并幂等，异步事务失败保持原样',async()=>{
 const start=[report(1)],batch=[report(1),report(2),report(3)]
 const db=database(start),expected=backup.plan(batch,start)
 const result=await backup.merge(db,batch,expected)
 assert.deepEqual(counts(result),[2,1,0])
 assert.deepEqual(db.rows,batch)
 assert.deepEqual(counts(await backup.merge(database(db.rows),batch)),[0,3,0])
 await assert.rejects(backup.merge(database(db.rows),batch,expected),/已有变化/)
 const denied=database(start,true)
 await assert.rejects(backup.merge(denied,batch,expected),/未写入任何战报/)
 assert.deepEqual(denied.rows,start)
 const mismatch=database(start,'count')
 await assert.rejects(backup.merge(mismatch,batch,expected),/未写入任何战报/)
 assert.deepEqual(mismatch.rows,start)
})
