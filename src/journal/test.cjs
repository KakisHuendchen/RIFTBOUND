const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {once}=require('node:events')
const {hub}=require('./server.cjs'),c=require('./archive')
test('成功档案去重武器，按头合并普通、历战和历战王',()=>{
 const r=c.example(3)
 const v=c.validate({...r,weapons:['弓','弓','太刀'],targets:['锁刃龙 / 历战王','锁刃龙 / 历战']})
 const totals=c.stats([v,c.example(9,'锁刃龙 / 普通')])
 a.equal(totals.arms.length,14);a.equal(totals.arms[0][1],2);a.equal(totals.arms[1][1],1)
 a.deepEqual(totals.monsters,[['锁刃龙',3]])
})
test('区间并集、缺失与实测为零的差异、匹配范围',()=>{
 const rows=Array.from({length:13},(_,i)=>c.example(i))
 rows.push(c.example(0,'火龙 / 普通'),c.example(1,undefined,'太刀'))
 const xs=c.matching(rows,rows[0],'弓','ten')
 a.equal(xs.length,10);a.equal(c.matching(rows,rows[0],'弓','all').length,13)
 a.equal(c.matching(rows,rows[0],'弓','one').length,1)
 const sample={...xs[0],duration:100000,states:{counter:[[10000,40000],[20000,50000]],evade:[]}}
 a.equal(c.rows(sample)[0].coverage,40)
 a.equal(c.average([sample,{...sample,states:{}}])[0].coverage,40)
 a.equal(c.average([sample,{...sample,states:{counter:[]}}])[0].coverage,20)
 a.equal(c.average([sample])[1].coverage,0)
})
test('成功库拒绝队员、账号、无效区间、注入内容和失败战报',()=>{
 const r=c.example(3)
 for(const item of [{team:[]},{name:'x'},{account:1},{weapons:['<img>']},{targets:['<script> / 普通']},{states:{evade:[[0,99999999]]}},{result:'failed'},{source:'custom'}])a.throws(()=>c.validate({...r,...item}))
})
test('失败、退出走独立校验，允许缺项，不接受额外个人信息或虚构时长',()=>{
 const failed={...c.example(5),result:'failed'}
 a.deepEqual(c.temporary(failed),failed)
 const partial={...failed,result:'abandoned',duration:null,dps:null,total:null,targets:[],states:{}}
 a.deepEqual(c.temporary(partial),partial)
 a.throws(()=>c.validate(partial))
 a.throws(()=>c.temporary(c.example(8)))
 for(const r of [{team:[]},{name:'x'},{source:'fake'},{duration:null},{states:{evade:[[0,99999999]]}},{targets:['<img> / 普通']}])a.throws(()=>c.temporary({...failed,...r}))
 const old={result:'failed',id:'old-002'}
 a.deepEqual(c.temporary(old),old)
 a.throws(()=>c.temporary({...old,account:'ID'}))
})
test('SQLite 跨启动保留全部历史，导入出错回滚，读取需要凭证',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rift-check-'))
 let app=hub({dir,mode:'demo'})
 try{
  const batch=Array.from({length:110},(_,i)=>c.example(i))
  a.equal(app.writeRows(batch),110);a.equal(app.writeRows(batch),0)
  const last=c.example(157)
  a.throws(()=>app.writeRows([last,{...last,source:'hunterpie'}]))
  app.close();app=hub({dir,mode:'demo'})
  a.equal(app.writeRows(batch),0);a.equal(app.writeRows([last]),1)
  app.server.listen(0,'127.0.0.1');await once(app.server,'listening')
  const url='http://127.0.0.1:'+app.server.address().port
  a.equal((await fetch(url+'/api/events')).status,403)
  a.equal((await fetch(url+'/api/finish',{method:'POST'})).status,403)
  a.equal((await fetch(url+'/',{headers:{Origin:'https://example.com'}})).status,403)
 }finally{app.close();fs.rmSync(dir,{recursive:true,force:true})}
})
test('接收端和客户端没有间隔查询',()=>{
 for(const file of ['server.cjs','client.js','ui.js','bridge/Riftbound.cs']){
  const s=fs.readFileSync(path.join(__dirname,file),'utf8')
  a.doesNotMatch(s,/setInterval|new EventSource|PeriodicTimer|Thread\.Sleep|Task\.Delay/)
 }
})
