"""Build the static site, a portable HTML file and a Node test engine."""
import json, os, sys
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

os.chdir(Path(__file__).resolve().parents[1])
src=Path('src')
base=src/'base'
dist=Path('dist')
out=Path('build')
dist.mkdir(exist_ok=True)
out.mkdir(exist_ok=True)
def once(s,k,repl):
 assert s.count(k)==1,(k,s.count(k))
 return s.replace(k,repl)
def page(s, offline=False):
 s=once(s,'<input type="range" id="rate"','<input type="range" step="0.1" id="rate"')
 s=once(s,'<div id="roarControls"><button id="roar">咆哮</button><button id="sound" aria-pressed="false">有声</button></div>','')
 s=s.replace('示例计时与体型示意仅供试算','示例计时和部位标注仅供试算').replace('点击模型或选择下方部位','点击图上标记或选择下方部位')
 s=s.replace('荒野研习所','RIFTBOUND').replace('WILDS LAB','FIELD LAB')
 s=once(s,'<button onclick="share()">分享配装</button>','''<button onclick="share()" aria-label="分享配装">分享<span class="actionSuffix">配装</span></button><button type="button" id="openImport" aria-label="导入配装" onclick="showImport()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg><span>导入<span class="actionSuffix">配装</span></span></button>''')
 s=once(s,'</style>',(src/'new.css').read_text()+(src/'rift.css').read_text()+(src/'report.css').read_text()+(src/'workshop.css').read_text()+(src/'mobile.css').read_text()+(src/'impact.css').read_text()+(src/'status.css').read_text()+(src/'latent.css').read_text()+'</style>')
 for css in ('readout.css','trajectory.css','motion.css','journal/journal.css','journal/advice.css','journal/owner.css'):
  s=once(s,'</style>',(src/css).read_text()+'</style>')
 s=once(s,'<label class="field" style="order:-2"><span>狩猎目标</span><select id="monster"></select></label>',
  '<div class="field" style="order:-2"><span id="targetLabel">狩猎目标</span><button type="button" id="selectHunt" aria-haspopup="dialog" aria-labelledby="targetLabel selectHunt"></button><select hidden id="monster" aria-label="狩猎目标"></select></div>')
 s=once(s,'<h2>输出循环</h2>','<h2 id="moveHeading">输出循环</h2>')
 s=once(s,'<span>连招选择</span>','<span id="moveLabel">连招选择</span>')
 k='<aside class="panel pad right">'
 s=once(s,k,k+'<section id="hpPanel" aria-label="怪物信息"></section><section id="supplies" aria-label="外部增益" class="section"></section>')
 k='<div id="gear"'
 s=once(s,k,'<button id="forgeOpen"></button><small id="forgeInfo"></small>'+k)
 s=once(s,'<div id="gear"','<section class="section" id="triggers"></section><div id="gear"')
 return s
def script(s,offline=False):
 def change(k,v):
  nonlocal s
  s=once(s,k,v)
 pref=''.join((src/(k+'.js')).read_text().replace(k.upper()+'_DATA',(src/(k+'.json')).read_text().strip()) for k in ['hp','art'])
 change('try{restore(location.hash',pref+'\ntry{restore(location.hash')
 change('drawAnalysis();store','drawAnalysis();hpPanel.render();store')
 change('function pack(){return clone({w,target,','function pack(){return clone({hp:hpPanel.save(),w,target,')
 change(' setup(true)}\nfunction share()', ' hpPanel.load(b.hp);setup(true)}\nfunction share()')
 change('if(c.ammo&&!','if(c.art!=null&&(forge.error(b.w,c.art)||forge.focus(b.w,c.gear[0])!==c.art[0]))throw Error();if(c.ammo&&!')
 change('function item(i){let','function item(i){if(i===0&&forge.current(config))return forge.statsFor(w,config.art).v;let')
 # Keep the slot rules inside the block shared with the studio and its worker.
 change('const optionNames=',(src/'armor.js').read_text()+'\nconst optionNames=')
 change('function decorate(ids,priority,kind){','function decorate(ids,priority,kind,equipment={}){')
 change('ids.flatMap((id,i)=>catalog[id].slice(2,5)', 'ids.flatMap((id,i)=>armorUpgrade.get(equipment,id).slice(2,5)')
 change('let e=catalog[config.gear[i]].slice()', 'let e=armorUpgrade.get(config,config.gear[i]).slice()')
 change(' c.gear.forEach((v,i)=>{if(!idx(v,catalog.length))throw Error();let item=catalog[v];',
        ' if(!armorUpgrade.valid(c))throw Error()\n c.gear.forEach((v,i)=>{if(!idx(v,catalog.length))throw Error();let item=armorUpgrade.get(c,v);')
 change('function gearEdit(i){',(src/'armor-editor.js').read_text()+'\nfunction gearEdit(i){\n if(i>=1&&i<=5)return editArmor(i)')
 change("手部','腰部','腿部','护石'][i]+'</small><b>'","手部','腰部','腿部','护石'][i]+(armorUpgrade.has(config,config.gear[i])?' <em>极限强化</em>':'')+'</small><b>'")
 change("['装备及技能','https://wilds.mhdb.io/']", "['装备及技能','https://wilds.mhdb.io/'],['极限强化孔位','https://gamewith.jp/mhwilds/536246']")
 change('const allAmmo=()=>ammo[config.gear[0]]||{}','const allAmmo=()=>[11,12].includes(w)&&forge.current(config)?forge.ammunition(w,config.art):ammo[config.gear[0]]||{}')
 change('function loadGear(){config=work[w]??=make(w);stats=calcStats()',"""function graduation(i){
 let c=make(i);c.art=forge.makeArt(i);c.gear[0]=forge.table[i].ids[c.art[0]];return c
}
function loadGear(){config=work[w]??=graduation(w);stats=calcStats();forge.bar()""")
 change('fireMode=0;work[w]=make(w);','fireMode=0;work[w]=graduation(w);')
 change('i===1?make(w):null','i===1?graduation(w):null')
 change('i===0?beginner():make(w)','i===0?beginner():graduation(w)')
 change("'通用示例'","'巨戟机械示例'")
 change("b.gear.map(x=>esc(catalog[x][0])).join(' · ')","b.gear.map((x,j)=>j?esc(armorUpgrade.name(b,x)):forge.gearName(b)).join(' · ')+(forge.current(b)?'<br><small>'+forge.describe(w,b.art)+'</small>':'')")
 change("if(i===0&&config.ammo&&!ammo[id]?.[config.ammo]&&w!==13)","if(i===0){let f=forge.focus(w,id);if(f<0)delete config.art;else if(config.art?.[0]!==f)config.art=forge.makeArt(w,f)}if(i===0&&config.ammo&&!allAmmo()[config.ammo]&&w!==13)")
 change("[j,e[0]+(i==0?'　攻 '+e[5]:'' )]","[j,!i&&forge.focus(w,j)>=0?'机械 · '+e[0].split('（')[0]+' · '+forge.titles[forge.focus(w,j)]:e[0]+(i==0?'　攻 '+e[5]:'' )]")
 change("let e=catalog[id],body=","let f=i===0?forge.focus(w,id):-1,active=f>=0?(config.art?.[0]===f?config.art:forge.makeArt(w,f)):null,e=active?forge.statsFor(w,active).v:catalog[id],body=(active?'<p>机械武器 · 真攻击 '+e[5]+' · 会心 '+pct(e[6])+'<br>'+forge.describe(w,active)+'<br>应用后可在机械武器工坊修改词条。</p>':'')+")
 change('let current={}\n for(let id of config.gear',"""let current={}
 if(forge.current(config))for(let name of [forge.sets[config.art[4]-1],forge.groupsList[config.art[5]-1]])if(name)current[name]=1
 for(let id of config.gear""")
 change("stats.gun[10].includes('贯通')?'贯通瓶':'无瓶'","stats.gun[10].includes('贯通')?'贯通瓶':forge.current(config)?stats.gun[10]+'瓶':'无瓶'")
 change('em=7+(j?0:6)','if(forge.current(config))mv*=gun[10]==="接击"?1.4:gun[10]==="强击"?1.35:1;em=7+(j?0:6)')
 change('弓非贯通瓶按无瓶处理。','机械弓按适正距离接击 ×1.40、强击 ×1.35 或贯通各段计算。其他非贯通弓按无瓶处理。')
 change("['技能倍率','https:", """['任务与血量','https://mhws-info.eggtargaryen.com/zh-hans/missions/'],['调查个体强度','https://macarongamemo.com/entry/mhwilds-monster-hp'],['机械武器','https://mhwildsbuilds.wiki/zh-hans/artian-weapons/'],['激化与复原','https://monsterhunterwiki.org/wiki/Gogma_Artian_Weapons_%28MHWilds%29'],['技能倍率','https:""")
 change("if(!weapons.includes(initial.gear[0]))weapons.push(initial.gear[0])", """if(!weapons.includes(initial.gear[0]))weapons.push(initial.gear[0])
 const mech=forge.candidates(w,modeKey,initial),compare=weapons.filter(id=>forge.focus(w,id)<0).map(id=>[id,null]).concat(mech)""")
 change('for(let id of weapons){\n let el=attr.indexOf(catalog[id][7])','for(let [id,art] of compare){\n let el=[11,12].includes(w)?elementId.indexOf(modeKey):art?art[1]:attr.indexOf(catalog[id][7])')
 change('check({...initial,gear:[id,...ids]', 'check({...initial,art,gear:[id,...ids]')
 change("'+weapons.length+' 件武器、8 组防具骨架","'+(compare.length-mech.length)+' 把常规武器、'+mech.length+' 套机械参数、8 组防具骨架")
 change("b.c.gear.map(v=>catalog[v][0]).join(' · ')","b.c.gear.map((v,j)=>j?catalog[v][0]:forge.gearName(b.c)).join(' · ')+(forge.current(b.c)?'<br><small>'+forge.describe(w,b.c.art)+'</small>':'')")
 change("仅为所列候选及已计入效果的最优。","仅为所列候选及已计入效果的最优。机械候选按当前循环筛选，默认三攻、三同属性，沿用工坊已选的巨戟技能，也比较当前实装。")
 from features import apply
 s=apply(s,src)
 change('try{restore(location.hash',(src/'portraits.js').read_text().replace('ICON_MAP',(src/'icon-map.json').read_text().strip())+'\ntry{restore(location.hash')
 change("let name=base(target);$('monster')","let name=base(target);portraits.show(name);$('monster')")
 change("+modelList)}","+modelList);portraits.table()}")
 from training_build import extra
 from combat_build import combat
 s=combat(extra(s,src),src)
 s=s.replace('<small>理想 DPS</small>','<small>理论 DPS</small>')
 from audit_build import audit
 s=audit(s,src)
 from import_build import add_import
 s=add_import(s,src)
 s=once(s,'try{restore(location.hash',(src/'rift.js').read_text()+'\n'+(src/'report.js').read_text()+'\n'+(src/'mobile.js').read_text()+'\ntry{restore(location.hash')
 from plate_build import add_plates
 from singles_build import integrate
 s=integrate(s,src)
 from impact_build import attach
 s=attach(add_plates(once(s,'supplies.draw();drawAudit();','supplies.draw();drawAudit();rift.sync();'),src,offline,dist),src,offline)
 # Web-only controls stay outside the shared calculator.
 browser='\n'.join((src/f).read_text() for f in ['library-store.js','web-actions.js','latent.js','latent-web.js'])
 s=once(s,'try{restore(location.hash',browser+'\ntry{restore(location.hash')
 s=once(s,"g[7]+(g[8]||'')","ailments.display(config.gear[0],g)")
 s=once(s,"e[10]+'　'+e[7]+(e[8]||'')","(active?e[10]:ailments.bottles(id,e))+'　'+ailments.display(id,e)")
 s=once(s,"i==0?'　攻 '+e[5]:''","i==0?'　攻 '+e[5]+ailments.hint(j,e):''")
 from status_build import status_code
 s=once(s,'try{restore(location.hash',status_code()+'\n'+(src/'status-web.js').read_text()+'\ntry{restore(location.hash')
 s=once(s,'try{restore(location.hash',(src/'motion.js').read_text()+'\n'+(src/'readout.js').read_text()+'\n'+(src/'trajectory.js').read_text()+'\ntry{restore(location.hash')
 journal='\n;\n'.join((src/'journal'/f).read_text().rstrip() for f in [
  '../hunts/metrics.js','archive.js','backup.js','cloud.js','client.js','advice.js','trial.js','owner.js','ui.js'])
 s=once(s,'try{restore(location.hash',journal+'\n;\ntry{restore(location.hash')
 s=once(s,"phoneUI.sync();store('last',pack())","phoneUI.sync();webActions.saveSoon()")
 s=once(s,"$('rate').oninput=e=>{rate=+e.target.value;update()}","$('rate').oninput=e=>webActions.weight(+e.target.value)")
 s=once(s,'zone=prior.slice();update();strike(true)','if(zone[0]!==prior[0]||zone[1]!==prior[1]){zone=prior.slice();update(\'aim\')}strike(true)')
 s=once(s,'preparePhase(i);rememberZones();update();strike(true)','preparePhase(i);rememberZones();update(\'aim\');strike(true)')
 s=once(s,'function phase(i){mode=i;update()}','function phase(i){if(mode!==i){mode=i;update(\'aim\')}}')
 # The old ambient sparks ran indefinitely even with the viewer at rest.
 a=s.index("for(let i=0;i<39;i++){let p=document.createElement('i');p.className='spark'")
 s=s[:a]+s[s.index('\n',a):]
 s=once(s,";loadGear()};$('monster').onchange",";loadGear('weapon')};$('monster').onchange")
 s=once(s,'function loadGear(){config=', 'function loadGear(reason){config=')
 s=once(s,' update()}\nfunction update(){hpPanel.render();',' update(reason)}\nfunction update(reason){showContact.clear?.();if(viewerLoaded)requestRender();hpPanel.render();')
 s=once(s,"$('hitz').innerHTML=keys.map", "if(webActions.deferPanels(reason))return;$('hitz').innerHTML=keys.map")
 s=once(s,'if(submit){submit();dlg.close()}','if(submit&&submit()!==false)dlg.close()')
 s=once(s,"let libraryData=store('saves')||[]","let libraryData=[]")
 # Both HTML templates use the same guarded slot writer.
 s=once(s,",mySlots=store('wardrobe')||{}", ";let mySlots={}")
 s=once(s,"let local=mySlots[w]||[]","if(!webActions.readSlots())return;let local=mySlots[w]||[]")
 slot=s.index('function saveSlot(i){')
 end=s.index('function useSlot(i)',slot)
 s=s[:slot]+'function saveSlot(i){return webActions.editSlot(i)}\n'+s[end:]
 s=once(s,"function useSlot(i){let s=mySlots","function useSlot(i){if(!webActions.checkSlot(i))return;let s=mySlots")
 s=once(s,"if(e.key=='Escape'&&!dlg.open&&view.classList.contains('fullscreen'))expandScene(view.querySelector('.focus'))","if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog[open]')&&!document.body.matches('.showLab,.showReport')&&view.classList.contains('fullscreen')){e.preventDefault();expandScene(view.querySelector('.focus'))}")
 s=once(s,"function saveBuild(){modal(","function saveBuild(){if(!webActions.refreshLibrary())return;modal(")
 s=once(s,"保存在当前浏览器。换设备前请复制配装码。","'+webActions.backupHint(libraryData.length)+'")
 # The route is regenerated after every hit count or zone edit.
 routes=[line for line in s.splitlines() if line.startswith(" $('route').innerHTML='<div")]
 assert len(routes)==2 and any('hitNum' in line for line in routes)
 for route in routes:
  s=once(s,route," webActions.redraw($('route'),"+route.split('innerHTML=',1)[1]+")")
 s=once(s,"""libraryData.unshift({name:$('name').value,b:pack(),d:fmt(cur[mode].dps)});toast(store('saves',libraryData)?'已保存至我的配装':'仅本次打开有效，请复制配装码')""","return webActions.appendBuild()")
 return once(s,"libraryData.splice(i,1);store('saves',libraryData);library()","webActions.removeBuild(i)")

def catalog():
 def column(name):
  item=json.loads((Path('data')/(name+'.json')).read_text())
  return name+'='+json.dumps(item,ensure_ascii=False,separators=(',',':'))
 keys=['types', 'groups', 'db', 'actions', 'scope', 'defaults', 'skills', 'slots', 'sharp', 'attr', 'catalog', 'ammo', 'ranks', 'pieces', 'report', 'rarity', 'modelList']
 return 'const '+','.join(map(column,keys))+';'

shared=Path('vendor/three.js').read_text()+catalog()
index=(base/'index.html').read_text()
lab=(base/'lab.js').read_text()
(dist/'shared.js').write_text(shared)
(dist/'index.html').write_text(page(index))
(dist/'lab.js').write_text(script(lab))
from fast_build import assemble, lazy_offline
assemble(src,dist)
from studio_build import web
template=index.split('<script src="shared.js">')[0]+'<script>'+shared+';\n'+lab+'</script></body></html>'
offline=web(dist,lazy_offline(src,dist,script(page(template,True),True)))
(out/'RIFTBOUND.html').write_text(offline)
from portable import portable
(out/'engine.js').write_text(portable((dist/'lab.js').read_text()))
with ZipFile(out/'RIFTBOUND-web.zip','w',ZIP_DEFLATED) as z:
 for name in ['index.html','lab.js','shared.js','scan.js','studio.js']:
  z.write(dist/name,name)
 for name in ['LICENSE','NOTICE.md','vendor/THIRD_PARTY.txt']:
  z.write(name)
with ZipFile(out/'RIFTBOUND-offline.zip','w',ZIP_DEFLATED) as z:
 z.write(out/'RIFTBOUND.html','RIFTBOUND.html')
 for name in ['LICENSE','NOTICE.md','vendor/THIRD_PARTY.txt']:
  z.write(name)
print('Built dist/index.html, build/RIFTBOUND.html and both ZIP files')
