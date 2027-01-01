"""One calculator shared by both clients and the comparison UI."""
from pathlib import Path
import re
from status_build import status_code

def portable(script, *, shared_catalog=False):
    # Match declarations instead of absolute line numbers in a generated file.
    # Fail closed if a module boundary is missing, duplicated or out of order.
    starts={}
    def start(prefix):
        if prefix not in starts:
            matches=list(re.finditer('^'+re.escape(prefix),script,re.M))
            if len(matches)!=1:
                raise ValueError(f'Expected one shared calculator block {prefix!r}, saw {len(matches)}')
            starts[prefix]=matches[0].start()
        return starts[prefix]

    def line(prefix):
        i=start(prefix)
        return script[i:script.index('\n',i)+1]

    def block(first,stop):
        i=start(first)
        # The local modules each declare their own controls() renderer.
        j=script.index('\n function controls()',i)+1 if stop==' function controls()' else start(stop)
        if j<=i:
            raise ValueError(f'Invalid shared calculator block {first!r} to {stop!r}')
        return script[i:j].rstrip('\n')+'\n'

    # The optional browser studio is loaded in the same JS realm as lab.js.
    # Reuse its initialized tables (including training rows and the empty charm)
    # but give the comparison calculator its own gear, target and caches.
    if shared_catalog:
        out=block('const training=', 'function dummyChoice(')
    else:
        out=line('const types=').split(',modelList=')[0]+';\n'+\
        block("catalog.push(['未装备护石'", 'function dummyChoice(')
    out+='const esc=String,clone=x=>JSON.parse(JSON.stringify(x)),ix='+\
        line('const $=s=>').split(',ix=')[1].replace(',clone=structuredClone','')
    out+=line('let w=13,target=')+\
        line('function make(')+\
        block('function item(', ' function change(k,v)')+\
        block(' return {draw,change,effects,', 'function drawAudit(').replace('draw,change,effects,tab:i=>{tab=i;draw()},','effects,')
    out+=block('const setFX=', ' function set(id,v)')+\
        block(' function valid(c)', ' function controls()')+\
        block(' return {gather,controls,', 'const trialState=').replace('gather,controls,set,valid','gather,byId,valid')+\
        block('function calcStats(', 'function toggleTrigger(')+\
        block('function getMove(', ' let name=base(target);portraits.show(')
    out+='''loadGear()
}
function loadGear(){config=work[w]??=graduation(w);stats=calcStats();update()}
function update(){hpPanel.render();combo=getMove();cur=[best(0,true),best(1,true)]}
function toast(){}
function strike(){}
function timing(){}
'''+\
        block('function preparePhase(', 'function pickPart(')+\
        block('function graduation(', 'function loadGear(')+\
        line('const shotRoutes=')+\
        line('const gearType=')+\
        line('function pack(')+\
        block('function restore(', 'function share(')+\
        block('function setAmmo(', 'function drawSequence(')+\
        block('function changeHits(', 'function drawAnalysis(')+\
        block('function beginner(', 'function wardrobe(')
    out+=block('const hpPanel=', ' const fmt=n=>n.toLocaleString(')+''' const fmt=n=>String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g,',')
 let prev=-1,star=0,pick='',num=1,panel
 function render(fresh=false){
 if(prev===target&&!fresh)return
 if(prev!==target){prev=target;star=0;pick=''}
 if(training()){panel={blood:'木桩强度',title:'★ '+dummyStar};return}
'''+\
        block('  const key=groups[target][0],arr=data', '  let prefix=base(target)')+'''
 const lo=Math.min(...values),hi=Math.max(...values)
 panel={stars:stars.map(v=>[v,'★ '+v]),quests:opts,people:Array.from({length:max},(_,i)=>[i+1,i?i+1+' 人':'单人']),
 title:opts.find(a=>a[0]===pick)[1],blood:field?'调查参考':fmt(lo)+(lo===hi?'':' – '+fmt(hi)),desc,
 info:field?alt.map(([j,n])=>'◆ '+j+'　'+fmt(n)):list.map(a=>label(a)+'　'+a[4][num-1].map(fmt).join(' / '))}
 }
 function set(key,value){if(key==='star'){star=value;pick=''}else if(key==='people')num=value;else pick=value;render(true)}
'''+\
        block(' return {render,save:()=>[star,', ' function bar(').replace('return {render,save:','return {render,set,panel:()=>panel,save:')+\
        block(' return {current,makeArt,statsFor,', '  const group=(label,arr)=>arr.length').replace('bar,gearName,describe,focus,candidates','validRolls,rollName,gearName,describe,focus')+'''  const entries=[]
  const group=(label,arr)=>{entries.push(...arr);return ''}
'''+\
        block('  let h=group(', '  return h+group(')+'''  group('',main);group('',other);entries.push([2,'自定义循环']);return {v,entries}
'''+' }\n'+\
        block(' function pick(i)', ' function search(q)')+\
        block(' return {data,get,id,key,', ' function controls()').replace(',title,search}',',title}')+\
        block(' function choices(){', 'const portraits=').replace('change,controls,switchPhial','change,ammoNames')
    out=out.replace('showContact.clear?.();','').replace("lastFrame='';","").replace('Object.hasOwn(','owns(').replace('seq.at(-1)','seq[seq.length-1]').replace('p.at(-1)','p[p.length-1]')
    out=re.sub(r'^  if\(w===3&&a&&\[3,200\].+$|^  if\(w===13&&combo.k\)h\+=field.+$', '',out,flags=re.M)
    out+='\nfunction owns(o,k){return Object.prototype.hasOwnProperty.call(o,k)}\n'
    assert 'document.' not in out and '$(' not in out
    out+=Path('src/latent.js').read_text()+'\n'
    if not shared_catalog:
        out+=status_code()+'\n'
    return out+'\n'+Path('src/impact-info.js').read_text()+Path('src/bridge.js').read_text()+Path('src/studio/engine-hooks.js').read_text()
