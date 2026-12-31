def integrate(s,src):
 def change(k,v):
  nonlocal s
  assert k in s,k
  s=s.replace(k,v)
 def between(a,b,v):
  nonlocal s
  i=s.index(a)
  s=s[:i]+v+s[s.index(b,i):]
 change('const kit=(()=>{',(src/'singles.js').read_text().replace('SINGLE_DATA',(src/'singles.json').read_text().strip())+'\nconst kit=(()=>{')
 change('function kind(){','function kind(){if(singles.get())return singles.kindKey();')
 change('const sword=()=>w===8&&','const sword=()=>w===8&&(singles.get()?singles.sword():')
 change('(t()<2||t()===4)&&config.move!==2','(t()<2||t()===4)&&config.move!==2)')
 change('function factor(){\n  if(config.move','function factor(){\n  if(singles.get())return singles.factor()\n  if(config.move')
 change('function timeKey(k){','function timeKey(k){\n  if(singles.get())return singles.key()')
 change('function move(){\n  let j=config.move','function move(){\n  if(singles.get())return singles.make()\n  let j=config.move')
 change('return {extra,note,normalize','return {meta,extra,note,normalize')
 change('if(!kit.valid(c,b.w))','if(!singles.valid(c,b.w)||!kit.valid(c,b.w))')
 change('w===8&&config.axePower&&[2,3].includes(config.tech)','singles.axe()&&config.axePower')
 change("function phialRates(){","function phialRates(){\n if(singles.get())return singles.rates()")
 change('redShield=t()>0||config.shield===1','redShield=singles.redShield()')
 change("if(w===7&&kind==='炮击')","if(w===7&&kind==='炮击'&&!singles.get())")
 change("if(w===3&&config.demon&&config.move!==2)et*=1.3","if(w===3&&config.demon&&config.move!==2)et*=1.3\n  if(w===4&&config.hammerUp&&config.move!==2)ph*=1.03")
 change('let r=path[i], [v,e,count,tag]=hits[i];','let r=path[i], [v,e,count,tag,hitType,fire]=hits[i],dtype=hitType<3?hitType:combo.dtype;')
 change("combo.k==='bow'?.4:combo.seq?e/count", "combo.k==='bow'?(singles.get()?e/count:.4):combo.seq?e/count")
 change("let physical=outcome.physical","""let physical=outcome.physical
 if(tag==='升刃追击'||tag==='白刃追击'){
  const lv=singles.stage()
  physical+=stats.scaledBase*(singles.scales[tag==='白刃追击'?1:lv+1]/singles.scales[lv]-1)*outcome.pm
 }""")
 change("if(combo.seq||w===3){[ph,et]=", """if(tag==='龙杭炸裂'){
   ph=physical*v/100*meat/100*r[5]*config.boost[9]/100*rage
   et=perElement*weighted/100*config.boost[10]/100*rage
 }
 if(combo.seq||w===3){[ph,et]=""")
 change("if(tag==='炮击'||tag==='瓶爆'||tag==='音波'){ph*=", """if(singles.get()&&tag==='炮击'){
   ph=(power+stats.scaledBase*.05*stats.artillery)*v/100
   et=(fire+30*stats.artillery)/10*r[o+3]/100
 }
 if(tag==='高压瓶'){
   ph=gun[10]==='榴弹瓶'?(power+stats.scaledBase*.1*stats.artillery)*.25*1.2:0
   et=gun[10]==='榴弹瓶'?0:elem*4*abs/100*1.3
 }
 if(tag==='固定'||tag==='固定弹'){ph=power*v/100;et=(fire||0)*r[o+3]/100}
 if(['炮击','瓶爆','高压瓶','音波','固定','固定弹','无瓶爆'].includes(tag)){ph*=""")
 change("if(tag==='炮击'){meat=0;abs=r[o+3]}","meat=0;if(tag==='炮击'||tag==='固定弹')abs=r[o+3]")
 change("const special=['音波','炮击','瓶爆'].includes(tag)","const special=['音波','炮击','瓶爆','高压瓶','固定','固定弹','无瓶爆'].includes(tag)")
 change("lines.push({r,tag,meat","lines.push({r,tag,dtype,meat")
 change("w===9&&config.move===0&&!config.tech?", "w===9&&!singles.get()&&config.move===0&&!config.tech?")
 change('let value=baseline.map((paths,m)=>Math.max(...paths.map(p=>evaluatePath(p,m).all)))','let value=baseline.map((paths,m)=>Math.max(...(paths[0].length===combo.num?paths:routes(m)).map(p=>evaluatePath(p,m).all)))')
 between("  if(w===1)h+=t()===2?","  if(w===5&&t()===1)", "  h+=singles.options(select,sw,optlist)\n")
 change("if(w===8)h+=!sword()", "if(w===8&&!singles.get())h+=!sword()")
 change("if(w===9){\n    h+=t()?", "if(w===9&&!singles.get()){\n    h+=t()?")
 change("if(w===10)h+=(t()===1?", "if(w===10&&!singles.get())h+=(t()===1?")
 change("h+=field('射击方式'", "if(!singles.get())h+=field('射击方式'")
 change("if(w===11||w===12){\n   let a=allAmmo()", "if((w===11||w===12)&&!singles.get()){\n   let a=allAmmo()")
 between("if(w<11){\n   let n=combo.seq?", "   if(w===0&&combo.hits.at", "if(w<11||singles.get()){\n   let n=combo.hits.reduce((s,x)=>s+x[2],0)\n")
 change("return h+'<small class=\"kitnote\">'+note[w]", "return h+'<small class=\"kitnote\">'+singles.note()")
 change('return opt([...extra[w].map','return singles.choices([...extra[w].map')
 change("[2,'自定义循环']],t()?2+t():config.move)","[2,'自定义循环']])")
 between(" function selectMove(i){"," function valid(c,i)", " function selectMove(i){singles.pick(i)}\n")
 change("function setAmmo(v){config.ammo=v;", "function setAmmo(v){delete config.single;config.ammo=v;")
 between(" $('combo').disabled=!!route"," $('power').value=fireMode", """ $('combo').disabled=false
 $('combo').innerHTML=kit.choices()
 $('moveLabel').textContent=singles.get()?'单招测试':w===13||w===1?'招式与循环':'测试招式'
""")
 change("let style=route==='bow'?", "let style=route==='bow'&&singles.get()?combo.name+' · 每箭最多 '+combo.max+' 跳，各箭共用路径。':route==='bow'?")
 change("'+combo.name+'　'+kit.note[w]", "'+combo.name+'　'+singles.note()")
 change("field('单轮秒数，填 0 使用示例值'", "field(singles.get()?'单招耗时（秒），填 0 仅看伤害':'单轮秒数，填 0 使用示例值'")
 change("h+=singleResults(c)", """h+=singleResults(c)
 if(singles.get())h+='<p>'+esc(singles.note())+' <a target="_blank" rel="noopener" href="https://kuroyonhon.com/mhwilds/memo/'+(w+3)+'.php">逐招数据 ↗</a></p>'
 if(w===1&&config.move!==2)h+='<p>命中刃色补正 ×'+singles.scales[singles.stage()]+'，按基础攻击计算。</p>'
 if(w===3&&config.demon&&config.move!==2)h+='<p>鬼人精准回避强化 · 基础攻击 ×1.15，属性伤害 ×1.30。</p>'""")
 change("if(tag==='固定'||tag==='固定弹'){","""if(tag==='猎虫'){
   const lv=Math.max(1,(config.bugPower??10)-Number(gun[7]!=='无'))
   ph=v*[0,.2,.25,.35,.4,.55,.6,.7,.75,.8,.85,.9,1,1.1,1.15,1.25][lv]*1.05*(dtype===0?1.1:1)*meat/100
   et=gun[7]==='无'?0:gun[8]/10*weighted/100
 }
 if(tag==='固定'||tag==='固定弹'){""")
 change("'固定弹','无瓶爆'", "'固定弹','无瓶爆','猎虫'")
 change("bonus=0;meat=0;", "bonus=0;if(tag!=='猎虫')meat=0;")
 change("['炮击','音波','追击','瓶爆','锯击']", "['炮击','音波','追击','瓶爆','锯击','固定','固定弹','猎虫']")
 change("esc(x.tag||'')+' '+x.count", "esc(x.tag||'')+(x.special?'':' · '+['斩','打','弹'][x.dtype])+' '+x.count")
 change("if(w===8&&t()===4)return 'skill4_", "if(w===11&&config.chase)return 'chase_'+(k||'normal')+'_'+Number(rapid(k))\n  if(w===8&&t()===4)return 'skill4_")
 change("let norm=!k,pier=k==='pierce'", "if(light&&config.chase)return singles.chase(k,lv,rf,sk)\n   let norm=!k,pier=k==='pierce'")
 change("if(w<11||config.move===2)return 0", "if(w<11||config.move===2||singles.get()&&w!==13)return 0")
 change("if(bullet){gun[7]=attr[elementId.indexOf(k)]", "if(bullet){gun[7]=singles.get()?'无':attr[elementId.indexOf(k)]")
 change("if(w===11)h+=a[s]?.[2]?", "if(w===11&&!config.move)h+=select('射击阶段','chase',[[0,'起手'],[1,'仅追击']])\n   if(w===11)h+=a[s]?.[2]?")
 change("if(w===13)return kit.coat()==='无'", "if(w===13&&singles.get()&&!singles.get().pierce)return 0\n if(w===13)return kit.coat()==='无'")
 change("if(w===1&&config.tech===2)h+=", "if(w===1&&singles.id()===34)h+='<p>前 3 击按黄刃，追击按白刃估算，实际少数追击可能保留黄刃。</p>'\n if(w===1&&config.tech===2)h+=")
 change("if(w===1&&singles.id()===34)", """if(w===9&&[35,43].includes(singles.id()))h+='<p><a href="https://mhchargeblade.net/mhws/guide/" target="_blank" rel="noopener">高出力与追击瓶爆次数 ↗</a></p>'
 if(w===1&&singles.id()===34)""")
 return s
