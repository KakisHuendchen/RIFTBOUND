const hpPanel=(()=>{
 const [data,ref]=HP_DATA
 const fmt=n=>n.toLocaleString('en-US')
 let prev=-1,star=0,pick='',num=1,box=$('hpPanel')
 function render(fresh=false){
  if(prev===target&&!fresh)return
  if(prev!==target){prev=target;star=0;pick=''}
  if(training()){
   box.innerHTML='<div class="huntIdentity">'+portraits.logo('训练木桩')+'<div><h2>训练木桩</h2><small>训练场 · '+(target===trainingStart?'软质':'硬质')+'</small></div></div><small class="trainingHint">正面皮靶指木桶下方画有黄色锯齿纹的皮面。强度主要影响木桩的攻击和造伤难度，未找到星级改变基础肉质的证据。★1～7 有设置表，★8～9 为扩展对照。当前 ★'+dummyStar+'。怒后用于模拟挑战者和宣战呼应，不改变木桩肉质。</small><label class="field"><span>木桩强度</span><select onchange="dummyChoice(this.value)" id="dummyStarCopy">'+opt(Array.from({length:9},(_,i)=>[i+1,'★ '+(i+1)+(i>6?' · 扩展对照':'')]),dummyStar)+'</select></label><label class="field"><span>追击基准 · 与星级分开设置</span><select id="dummyRank" onchange="dummyLow=this.value===&quot;1&quot;;update()">'+opt([[0,'上位'],[1,'下位']],+dummyLow)+'</select></label><small class="trainingHint">仅影响区分上下位的追击，如灼热化与恨击。未模拟木桩反击伤害或自动造伤。</small><small><a href="https://monsterhunterwiki.org/wiki/MHWilds/Training_Area" target="_blank" rel="noreferrer">训练场肉质表 ↗</a></small>'
   return
  }
  const key=groups[target][0],arr=data[key],refs=ref[key]||{}
  let stars=[...new Set([...arr.map(a=>a[0]),...Object.keys(refs).map(Number)])].sort((a,b)=>b-a)
  if(!stars.includes(star))star=arr[0]?.[0]||stars[0]
  let qs=arr.filter(a=>a[0]===star),alt=refs[star]
  if(!(pick==='field'&&alt||pick==='all'&&qs.length>1||qs.some(a=>a[1]===pick)))pick=qs[0]?.[1]||'field'
  let field=pick==='field',all=pick==='all',sel=qs.find(a=>a[1]===pick)
  let max=field?1:sel?sel[4].length:Math.max(...qs.map(a=>a[4].length))
  num=Math.min(num,max)
  let list=qs.filter(a=>(all||a===sel)&&a[4].length>=num)
  let values=list.flatMap(a=>a[4][num-1])
  let label=a=>a[2]+(a[5]>1?' · 目标 '+a[1].split('-')[1]:'')
  let opts=qs.map(a=>[a[1],label(a)])
  if(qs.length>1)opts.unshift(['all','全部收录任务 · '+qs.length+' 个目标'])
  if(alt)opts.push(['field','调查参考 · 按个体强度'])
  let desc=field?'调查参考':all?'跨任务范围':sel[3]+'任务'
  let prefix=base(target)==='游星欧米茄'&&star===9?'零式':key.split(' / ')[1]
  let header='<div class="huntIdentity">'+portraits.logo(base(target),prefix)+'<div><h2>'+esc(base(target))+'</h2><small>'+prefix+' · '+desc+'</small></div></div>'
  let selects='<div class="hpFilters"><select id="hpStar" aria-label="任务星级">'+opt(stars.map(v=>[v,'★ '+v+'　'+(v<4?'下位':'上位')]),star)+'</select><select aria-label="任务人数" id="hpPeople" '+(max===1?'disabled':'')+'>'+opt(Array.from({length:max},(_,i)=>[i+1,i?i+1+' 人':'单人']),num)+'</select></div><select id="hpQuest" aria-label="具体任务或调查参考">'+opt(opts,pick)+'</select>'
  let display=field?'<div class="hpBand">'+alt.map(([j,n])=>'<div><small>◆ '+j+'</small><b>'+fmt(n)+'</b></div>').join('')+'</div><small>单人各强度的中间档，暂无确切上下限。<a href="https://macarongamemo.com/entry/mhwilds-monster-hp" target="_blank" rel="noopener">资料 ↗</a></small>':
   '<div class="hpBand"><div><small>最低血量</small><b id="hpMin">'+fmt(Math.min(...values))+'</b></div><div><small>最高血量</small><b id="hpMax">'+fmt(Math.max(...values))+'</b></div></div>'+
   '<details><summary>'+(all?'当前人数适用的 '+list.length+' 个目标':values.length===1?'固定血量':'查看 '+values.length+' 档血量和概率')+' · 来源</summary><small>仅当前目标的初始体力。'+(all?'各任务分别抽档，范围不代表单个任务的波动。':'')+'人数按任务表计算，未推算额外支援猎人修正。</small>'+list.map(a=>{
     let hp=a[4][num-1]
     return '<div class="hpRow"><a target="_blank" rel="noopener" href="https://mhws-info.eggtargaryen.com/zh-hans/missions/MISSION_'+a[1].split('-')[0]+'">'+a[3]+' · '+esc(label(a))+' ↗</a>'+hp.map((n,i)=>'<div class="row"><span>'+fmt(n)+'</span><small>'+(hp.length>1?[10,20,40,20,10][i]:100)+'%</small></div>').join('')+'</div>'
   }).join('')+'</details>'
  box.innerHTML=header+selects+'<div aria-live="polite">'+display+'</div>'
 }
 box.onchange=e=>{
  const {id,value}=e.target
  if(id==='hpStar'){star=+value;pick=''}
  if(id==='hpPeople')num=+value
  if(id==='hpQuest')pick=value
  render(true);update();$(id).focus({preventScroll:true})
 }
 return {render,save:()=>[star,pick,num],load:a=>{prev=target;star=Number.isInteger(a?.[0])?a[0]:0;pick=typeof a?.[1]==='string'?a[1]:'';num=[1,2,3,4].includes(a?.[2])?a[2]:1;render(true)}}
})()
