const forge=(()=>{
 const [table,sets,groupsList]=ART_DATA
 const titles=['常规机械 R8','攻击激化','会心激化','属性激化']
 const labels=['未强化','攻击Ⅰ','攻击Ⅱ','攻击Ⅲ','攻击 EX','会心Ⅰ','会心Ⅱ','会心Ⅲ','会心 EX','属性Ⅰ','属性Ⅱ','属性 EX','斩味Ⅰ','斩味 EX']
 const gun=i=>i===11||i===12
 const rollName=(i,k)=>labels[k].replace('斩味',gun(i)?'装填':'斩味')
 const focus=(i,id)=>table[i].ids.indexOf(id)
 const current=(c,i=w)=>focus(i,c.gear[0])>=0?c.art:null
 const makeArt=(i,f=(i===13||i===3?3:1),e=5)=>[f,e,3,3,0,0,...(!f?[1,1,1,1,i<11?12:1]:i===13?[4,4,3,8,10]:gun(i)?[4,4,3,8,13]:[4,4,3,8,13]),1]
 const validRolls=(i,f)=>[0,...(f?[2,3,4,6,7,8]:[1,5]),...(gun(i)?[]:f?[10,11]:[9]),...(i===13?[]:f?[13]:[12])]
 function error(i,a){
  if(!Array.isArray(a)||a.length!==12||!a.every(Number.isInteger))return '请核对机械武器格式'
  let [f,e,n,b,s,g]=a,r=a.slice(6,11)
  if(f<0||f>3||e<1||e>5||![2,3].includes(n)||b<0||b>3||s<0||s>sets.length||g<0||g>groupsList.length||(!f&&(s||g))||![1,2].includes(a[11]))return '参数不在可选范围'
  if(r.some(k=>!validRolls(i,f).includes(k)))return '请核对复原类型'
  let count=k=>r.filter(x=>x===k).length
  if([4,8,11,12,13].some(k=>count(k)>2))return '同类 EX 或斩味、装填最多两条'
  if(count(5)>3||count(9)>4)return '常规机械最多三条会心、四条属性'
  return ''
 }
 function statsFor(i,a){
  let [f,e,n,b,s,g]=a,t=table[i],v=catalog[t.ids[f]].slice(),r=a.slice(6,11)
  v[0]=v[0].split('（')[0]+' · '+(f?titles[f].slice(0,2):'R8')
  v[5]+=5*b;let af=Math.round(100*v[6])+5*(3-b)
  v[7]=gun(i)?'无':attr[e];v[8]=t.ev[f]+(n===3?t.el[0]:0)
  let edge=t.wh[f]
  for(let k of r){
   if(k<=4)v[5]+=[0,5,6,9,12][k]
   else if(k<=8)af+=[5,6,8,10][k-5]
   else if(k<=11)v[8]+=t.el[k-8]
   else edge+=t.edge[k-12]
  }
  v[6]=af/100
  if(i===13&&!f)v[10]=['','强击','强击','接击','贯通','接击'][e]
  if((i===8||i===9)&&!f)v[10]='强属性瓶'
  if(i===7)v[10]=['', '通常型','放射型','扩散型'][f]||([1,4].includes(e)?'通常型':'放射型')
  for(let name of [sets[s-1],groupsList[g-1]]){
   let j=skills.indexOf(name)
   if(j>=0)v[12+j]=(v[12+j]||0)+1
  }
  return {v,edge}
 }
 function ammunition(i,a){
  const [f,e,n]=a,id=table[i].ids[f],{edge}=statsFor(i,a)
  const out=Object.fromEntries(Object.entries(ammo[id]).map(([k,[l,c,rapid]])=>[k,[l,c+edge,rapid]]))
  out[elementId[e]]=[e===5?1:a[11],(e===5?n-1:n+1+(i===11?[0,-1,0,1]:[0,-1,-1,0])[f])+edge,i===11]
  return out
 }
 function describe(i,a){
  let [f,e,n,b,s,g]=a
  return [titles[f],attr[e]+' ×'+n,b+'攻'+(3-b)+'会',a.slice(6,11).map(k=>rollName(i,k)).join(' / '),sets[s-1],groupsList[g-1]].filter(Boolean).join(' · ')
 }
 function gearName(c,i=w){
  return current(c,i)?statsFor(i,c.art).v[0]:esc(catalog[c.gear[0]][0])
 }
 function bar(){
  let a=current(config)
  $('forgeOpen').innerHTML='<span>机械武器工坊</span><span>'+(a?titles[a[0]]:'R8 / 巨戟')+' ›</span>'
  $('forgeOpen').onclick=open
  $('forgeInfo').textContent=a?describe(w,a):''
 }
 function open(){
  let a=clone(current(config)||makeArt(w)),i=w
  modal('机械武器工坊 · '+types[i],'<div class="forge"><div id="artPreview" aria-live="polite"></div><div id="artForm"></div><small>按游戏面板核对后应用。仅支持五种元素，未模拟异常积蓄、换弹耗时或掉斩。系列和组合技能各计一件，在技能页查看套装件数、激活档位及伤害效果。</small><a href="https://mhwildsbuilds.wiki/zh-hans/artian-weapons/" target="_blank" rel="noopener">机械武器数值表 ↗</a></div>',()=>{
    if(error(i,a))return
    config.art=a;config.gear[0]=table[i].ids[a[0]]
    if(gun(i)&&config.ammo&&!ammunition(i,a)[config.ammo])config.ammo=''
    loadGear()
  })
  const sel=(j,title,opts)=>field(title,'<select id="art'+j+'" data-art="'+j+'">'+opt(opts,a[j])+'</select>')
  const ls=items=>items.map((v,j)=>[j,v])
  function preview(){
   let err=error(i,a);dlg.querySelector('.primary').disabled=!!err
   $('artPreview').classList.toggle('invalid',!!err)
   if(err){$('artPreview').textContent=err;return}
   let {v,edge}=statsFor(i,a)
   $('artPreview').innerHTML='<b>'+v[0]+'</b><small>真攻击 '+v[5]+'　会心 '+Math.round(100*v[6])+'%　'+(gun(i)?optionNames[elementId[a[1]]]+' ×'+ammunition(i,a)[elementId[a[1]]][1]:v[7]+' '+v[8])+(i<11?'　白斩 '+edge:'')+'　'+v[10]+'</small>'
  }
  function draw(){
   let f=a[0],t=table[i]
   let rolls=validRolls(i,f).map(k=>[k,rollName(i,k)+(k?' +'+[0,5,6,9,12,'5%','6%','8%','10%',...t.el.slice(1),...t.edge][k]:'')])
   let attrs=attr.slice(1).map((v,j)=>[j+1,v+'属性'])
   $('artForm').innerHTML='<h3>生产与激化</h3><div class="pair">'+sel(0,'武器类型',ls(titles))+sel(1,'零件属性',attrs)+sel(2,'同属性零件',[[2,'2 件'],[3,'3 件']])+sel(3,'生产加成',ls(['3 会心','1 攻 2 会','2 攻 1 会','3 攻击']))+'</div>'+
    (gun(i)?sel(11,'属性弹等级 · 按弩枪改造后填写，灭龙弹固定 Lv.1',[[1,'Lv.1'],[2,'Lv.2']]):'')+
    '<div class="section"><div class="row"><h3>复原强化</h3><button type="button" id="artReset">清空五条</button></div><div class="pair">'+[6,7,8,9,10].map(j=>sel(j,'词条 '+(j-5),rolls)).join('')+'</div></div>'+
    (f?'<div class="section"><h3>巨戟技能</h3><div class="pair">'+sel(4,'系列技能',ls(['暂不计入',...sets]))+sel(5,'组合技能',ls(['暂不计入',...groupsList]))+'</div></div>':'')
   $('artReset').onclick=()=>{a.fill(0,6,11);draw()}
   preview()
  }
  $('artForm').onchange=ev=>{
   let j=+ev.target.dataset.art,v=+ev.target.value
   if(j===0&&!!a[0]!==!!v){
    let next=makeArt(i,v,a[1]);next[2]=a[2];next[3]=a[3];next[11]=a[11];a=next;draw()
   }else{a[j]=v;preview()}
  }
  draw()
 }
 function candidates(i,key,initial){
  let out=[],a=current(initial,i)
  for(let f of [1,2,3]){
   if(i===13&&initial.move!==2&&key!=='dragonShot'&&((key==='bow')!==(f===3)))continue
   for(let e of gun(i)?[Math.max(1,elementId.indexOf(key))]:[1,2,3,4,5]){
    let sample=makeArt(i,f,e)
    if(a?.[0]){sample[4]=a[4];sample[5]=a[5];sample[11]=a[11]}
    for(let rolls of [[4,4,3,3,3],[4,4,3,8,8],...(gun(i)?[]:[[4,4,8,11,11]]),sample.slice(6,11)]){
     let x=sample.slice();x.splice(6,5,...rolls)
     out.push([table[i].ids[f],x])
    }
   }
  }
  if(a)out.push([initial.gear[0],a])
  return out
 }
 return {current,makeArt,statsFor,error,ammunition,bar,gearName,describe,focus,candidates,table,sets,groupsList,titles}
})()
