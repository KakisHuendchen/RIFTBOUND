def apply(s,src):
 def swap(k,v):
  nonlocal s
  assert s.count(k)==1,(k,s.count(k))
  s=s.replace(k,v)
 def section(a,b,x):
  nonlocal s
  p=s.index(a);q=s.index(b,p+len(a))
  s=s[:p]+x+s[q:]
 swap('try{restore(location.hash',(src/'kit.js').read_text().replace('DETAILS_DATA',(src/'details.json').read_text().strip())+'\ntry{restore(location.hash')
 swap('c.gear[0]=forge.table[i].ids[c.art[0]];return c','c.gear[0]=forge.table[i].ids[c.art[0]];return kit.defaultMove(c,i)')
 swap('w,config.art):ammo[config.gear[0]]||{}','w,config.art):kit.normalize(ammo[config.gear[0]]||{})')
 swap('let gun=item(0),','let gun=kit.prep(item(0)),')
 swap("item(0)[10].includes('贯通')?","kit.coat()==='贯通'?")
 swap("const optionNames={pierce:", "const optionNames={spread:'散弹',pierce:")
 swap("if(c.ammo&&!['dragonShot','pierce'", "if(!kit.valid(c,b.w))throw Error();if(c.ammo&&!['spread','dragonShot','pierce'")
 swap("let baseAtk=gun[5]*(w===8&&","let baseAtk=gun[5]*kit.factor()*(kit.sword()&&")
 swap("gun[8]/10*(w===8&&","gun[8]/10*(kit.sword()&&")
 swap("function getMove(){","function getMove(){let alt=kit.move();if(alt)return alt;")
 swap('if(forge.current(config))mv*=gun[10]==="接击"?1.4:gun[10]==="强击"?1.35:1;','mv*=kit.boost();')
 swap('27.5*(i<2?', '27.5*kit.boost()*(i<2?')
 swap('let r=path[i], [v,e,count]=hits[i];','let r=path[i], [v,e,count,tag]=hits[i];')
 swap("combo.k==='bow'?.4:combo.k?e:firstElement(e,gun)","combo.k==='bow'?.4:combo.seq?Math.min(1,e):combo.k?e/count:firstElement(e,gun)")
 swap('if(!i){h=meat;',"""if(combo.seq||w===3){[ph,et]=kit.adjust(tag,ph,et,abs,r,m,power,elem,count);if(tag==='音波'){ph=power*v/100;et=elem*weighted/100}if(tag==='炮击'||tag==='瓶爆'||tag==='音波'){ph*=rage*config.boost[9]/100;et*=rage*config.boost[10]/100;cf=0;bonus=0;if(tag==='炮击'){meat=0;abs=r[o+3]}}}
 if(!i){h=meat;""")
 swap('lines.push({r,meat','lines.push({r,tag,meat')
 swap('if(!combo.k||pathMode===0||n===1)return [same]',"""if(combo.seq){let saved=config.partsByHit?.[hitKey()]?.[m]
 return [same.map((r,i)=>Number.isInteger(saved?.[i])&&rows[saved[i]]?.[3+m]?rows[saved[i]]:r)]}
 if(!combo.k||pathMode===0||n===1)return [same]""")
 swap("$('combo').onchange=e=>{config.move=+e.target.value;update();if(config.move==2)timing()}","$('combo').onchange=e=>kit.selectMove(+e.target.value)")
 swap("if(i===0){let f=forge.focus(w,id);","if(i===0){if(w===13)config.bottle=0;let f=forge.focus(w,id);")
 swap('config.art=a;config.gear[0]=table[i].ids[a[0]]','config.art=a;if(i===13)config.bottle=0;config.gear[0]=table[i].ids[a[0]]')
 swap("function timing(){let j=config.move,k=combo.k,ts=k&&k!=='bow'?", "function timing(){let j=config.move,k=j===2?'':kit.timeKey(combo.k),ts=k?")
 swap("'+combo.name+'　'+scope[w]", "'+combo.name+'　'+kit.note[w]")
 swap('else config[k]=num;update()', 'else if(k==="dpHits")config[k]=num;else (config.segments??={})[combo.k]=num;update()')
 section('const optionsForShooting=', 'function changeHits', """function setAmmo(v){config.ammo=v;if(v)config.move=0;loadGear()}
function setPartHit(m,j,id){
 let k=hitKey(),o=config.partsByHit??={}
 if(!Array.isArray(o[k]))o[k]=[[],[]]
 if(j<0)delete o[k];else o[k][m][j]=id
 update()
}
function drawSequence(c){
 let valid=ind(rows,x=>x[3+mode]).map(([x,j])=>[j,x[1]])
 let id=hitKey(),a=config.partsByHit?.[id]?.[mode]
 $('route').innerHTML='<div class="row"><h2>分段伤害</h2><button class="flat" onclick="setPartHit(0,-1)">全部跟随选中部位</button></div><div class="scroll"><table><thead><tr><th>动作</th><th>命中部位</th><th>会心</th><th>物理 / 固定</th><th>属性</th></tr></thead><tbody>'+c.lines.map((x,i)=>'<tr><td>'+x.tag+(x.count>1?' ×'+x.count:'')+'</td><td><select aria-label="第'+(i+1)+'段" onchange="setPartHit('+mode+','+i+',+this.value)">'+opt([[-1,'跟随 · '+rows[zone[mode]][1]],...valid],a?.[i]??-1)+'</select></td><td>'+(['瓶爆','炮击','音波'].includes(x.tag)?'—':pct(x.cf))+'</td><td>'+fmt(x.ph)+'</td><td>'+fmt(x.et)+'</td></tr>').join('')+'</tbody></table></div><small>可分别指定怒前、怒后各段的落点。部位对比按整套打中同一部位排序。</small>'
 $('result').querySelector('h2').firstChild.nodeValue=c.lines.length===1?c.lines[0].r[1]+'　':'分段合计　'
}
""")
 section(" $('shoot').hidden=!shooting"," $('power').value=fireMode",""" $('moveHeading').textContent=w===1||w===13?'输出循环':w>=11?'射击测试':combo.seq||config.tech?'爆发测试':'招式测试'
 $('moveLabel').textContent=w===1||w===13?'连招选择':w>=11?'射击动作':'测试招式'
 $('shoot').hidden=false;$('shoot').innerHTML=kit.controls()
 $('combo').disabled=!!route&&route!=='bow'
 if($('combo').disabled)$('combo').innerHTML='<option>'+combo.name+'</option>'
 else $('combo').innerHTML=kit.choices()
""")
 swap("$('route').hidden=!route","$('route').hidden=(!route||route==='spread')&&!combo.seq")
 swap("((route&&route!=='bow'?config.durations?.[route]:config.time[config.move])?'指定用时':'示例耗时')","(combo.sec?((config.move!==2&&kit.timeKey(route)?config.durations?.[kit.timeKey(route)]:config.time[config.move])?'指定用时':'示例耗时'):'单次伤害')")
 swap(" if(!route)return\n let style=", """ if(!combo.sec){
 $('avgName').textContent='综合单次伤害';$('avg').textContent=fmt((cur[0].all*(100-rate)+cur[1].all*rate)/100)
 $('split').innerHTML=cur.map((x,j)=>'<div class="row pathLabel"><small>'+['怒前','怒后'][j]+'　'+combo.name+'</small><b>'+fmt(x.all)+'</b></div>').join('')
 $('time').innerHTML='<small>未填时间 · 仅显示伤害</small><button class="flat" onclick="timing()">填写用时 ›</button>'
 }
 if(combo.seq){
 drawSequence(c)
 $('split').innerHTML=cur.map((x,j)=>'<div class="row pathLabel"><small>'+['怒前','怒后'][j]+'　'+(new Set(x.path).size>1?'多部位':x.path[0][1])+'</small><b>'+fmt(combo.sec?x.dps:x.all)+'</b></div>').join('')
 return
 }
 if(!route||route==='spread')return
 let style=""")
 swap(":'单发非速射，属性计算使用当前攻击力。'",":'属性弹使用当前攻击力计算，表内衰减作用于物理部分。'")
 swap("?'贯穿弹按单发非速射。16 跳","?'贯穿弹从第 3 跳起物理 ×0.9、×0.8、×0.7，之后维持 ×0.7。16 跳")
 swap("'+style+' 切换部位","'+(kit.rapid(route)?'速射多发共用路径。':'')+style+' 切换部位")
 swap("'+scope[w]+'。机械弓按适正距离接击 ×1.40、强击 ×1.35 或贯通各段计算。其他非贯通弓按无瓶处理。弩可选贯穿与属性弹，按非速射单发，弹匣、装填和距离请计入循环。","'+kit.note[w]+' 弓在适正距离按接击 ×1.40、强击 ×1.35 或贯通各段计算。弩按弹种和速射模式结算，换弹和距离请计入循环。")
 swap("if(!kit.valid(c,b.w))", """if(c.partsByHit&&(typeof c.partsByHit!=='object'||Object.values(c.partsByHit).some(a=>!check(a,2)||a.some(z=>!Array.isArray(z)||z.length>40||z.some(i=>i!=null&&(!Number.isInteger(i)||i< -1||i>1000))))))throw Error()
 if(!kit.valid(c,b.w))""")
 swap("const weapons=ind(catalog,(v,i)=>v[1]===types[w]&&rarity[i]===8&&(!modeKey||modeKey==='dragonShot'||(w===13?v[10].includes('贯通'):!!ammo[i]?.[aim]))&&(![11,12].includes(w)||modeKey||ammo[i]?.normal)).map(x=>x[1])","""const weapons=ind(catalog,(v,i)=>{
  if(v[1]!==types[w]||rarity[i]!==8)return false
  if(w===13&&config.bottle!==-1&&config.move!==2)return kit.coatings({gear:[i]}).includes(kit.coat())
  if(w===11||w===12){let am=kit.normalize(ammo[i]||{})[aim||'normal'];return !!am&&(!kit.rapid(modeKey)||am[2])}
  return true
 }).map(x=>x[1])""")
 section(" if(w===13&&!modeKey&&config.move!==2)for", "if(!weapons.includes(initial.gear[0]))"," ")
 swap("if(i===13&&initial.move!==2&&key!=='dragonShot'&&((key==='bow')!==(f===3)))continue", """if(i===13&&initial.move!==2&&initial.bottle!==-1&&kit.coat()!==['','接击','强击','贯通'][f])continue
   if(i===11&&kit.rapid(key)&&!['fire','water','thunder','ice','dragon'].includes(key)&&!ammo[table[i].ids[f]]?.[key||'normal']?.[2])continue""")
 swap('for(let [id,art] of compare){','''for(let [id,art] of compare){
 let bottle=w===13&&initial.bottle!==-1?kit.coatings({gear:[id],art}).indexOf(kit.coatings(initial)[initial.bottle||0]):initial.bottle''')
 swap('check({...initial,art,gear:', 'check({...initial,art,bottle,gear:')
 swap("按综合单轮伤害排序，同一循环共用计时。","按综合单次伤害排序，同一动作共用计时。弓限定当前瓶种，弩限定当前弹种。")
 swap("let g=stats.gun;$('stats').textContent='裸武器", "let g=stats.gun;$('stats').textContent='武器面板")
 swap("if(!restore){partStates.clear();", "if(!restore){shotRoutes.clear();partStates.clear();")
 swap("$('type').onchange=e=>{w=+e.target.value;loadGear()}",'''const shotRoutes=new Map()
 $('type').onchange=e=>{shotRoutes.set(w,[pathMode,customPaths]);w=+e.target.value;[pathMode,customPaths]=shotRoutes.get(w)||[1,[[],[]]];loadGear()}''')
 swap("hpPanel.load(b.hp);setup(true)", "shotRoutes.clear();hpPanel.load(b.hp);setup(true)")
 swap("list(types,w)","list(types.map(x=>x==='双剑'?'双刀（双剑）':x),w)")
 swap("if(!combo.sec){\n $('avgName').textContent='综合单次伤害'", """if(!combo.sec){
 $('result').querySelector('.kpis>div:nth-child(2)').innerHTML='<small>用时未填</small><button class="flat" onclick="timing()">计算 DPS ›</button>'
 $('avgName').textContent='综合单次伤害'""")
 swap("技能页显示接入范围，","爆发招式按一次完整命中展示，手填循环时间后计算 DPS。未覆盖所有招式和特殊伤害。技能页显示接入范围，")
 section(" else if(w>=11){\n if(k){let level=allAmmo()", " if(!hits.length)hits=[[mv,em,1]]", "")
 return s
