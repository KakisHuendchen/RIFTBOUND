"""One calculator shared by both clients and the comparison UI."""
from pathlib import Path
import re
from status_build import status_code

def portable(script, *, shared_catalog=False):
    src=script.splitlines()
    def lines(a,b=None):
        return '\n'.join(src[a-1:b or a])+'\n'
    assert 'function setup(' in lines(783) and 'function move(' in lines(1693) and 'function changeHits' in lines(1083), 'Web core changed. Review shared functions before rebuilding.'
    # The optional browser studio is loaded in the same JS realm as lab.js.
    # Reuse its initialized tables (including training rows and the empty charm)
    # but give the comparison calculator its own gear, target and caches.
    if shared_catalog:
        assert 'const trainingStart=' in lines(37) and 'const training=' in lines(53)
        out=lines(53,55)
    else:
        out=lines(2).split(',modelList=')[0]+';\n'+lines(34,55)
    out+='const esc=String,clone=x=>JSON.parse(JSON.stringify(x)),ix='+lines(102).split(',ix=')[1].replace(',clone=structuredClone','')
    out+=lines(103)+lines(106)+lines(109,138)+lines(200,304).replace('draw,change,effects,tab:i=>{tab=i;draw()},','effects,')
    out+=lines(361,396)+lines(404,407)+lines(461,511).replace('gather,controls,set,valid','gather,byId,valid')+lines(534,588)+lines(643,806)
    out+=lines(807)+'''loadGear()
}
function loadGear(){config=work[w]??=graduation(w);stats=calcStats();update()}
function update(){hpPanel.render();combo=getMove();cur=[best(0,true),best(1,true)]}
function toast(){}
function strike(){}
function timing(){}
'''+lines(825,833)+lines(838,840)+lines(879)+lines(964)+lines(981)+lines(983,1016)+lines(1065,1071)+lines(1083,1090)+lines(1143,1147)
    out+=lines(1231,1232)+''' const fmt=n=>String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g,',')
 let prev=-1,star=0,pick='',num=1,panel
 function render(fresh=false){
 if(prev===target&&!fresh)return
 if(prev!==target){prev=target;star=0;pick=''}
 if(training()){panel={blood:'木桩强度',title:'★ '+dummyStar};return}
'''+lines(1242,1256)+'''
 const lo=Math.min(...values),hi=Math.max(...values)
 panel={stars:stars.map(v=>[v,'★ '+v]),quests:opts,people:Array.from({length:max},(_,i)=>[i+1,i?i+1+' 人':'单人']),
 title:opts.find(a=>a[0]===pick)[1],blood:field?'调查参考':fmt(lo)+(lo===hi?'':' – '+fmt(hi)),desc,
 info:field?alt.map(([j,n])=>'◆ '+j+'　'+fmt(n)):list.map(a=>label(a)+'　'+a[4][num-1].map(fmt).join(' / '))}
 }
 function set(key,value){if(key==='star'){star=value;pick=''}else if(key==='people')num=value;else pick=value;render(true)}
'''+lines(1275,1331).replace('return {render,save:','return {render,set,panel:()=>panel,save:')+lines(1391,1435).replace('bar,gearName,describe,focus,candidates','validRolls,rollName,gearName,describe,focus')+'''  const entries=[]
  const group=(label,arr)=>{entries.push(...arr);return ''}
'''+lines(1437,1445)+'''  group('',main);group('',other);entries.push([2,'自定义循环']);return {v,entries}
'''+lines(1447,1557)+lines(1558,1598).replace('field(\'上挑斩模式\'', 'field(\'上挑斩模式\'')+lines(1613,1784).replace(',title,search}',',title}')+lines(1853,1867).replace('change,controls,switchPhial','change,ammoNames')
    out=out.replace('showContact.clear?.();','').replace("lastFrame='';","").replace('Object.hasOwn(','owns(').replace('seq.at(-1)','seq[seq.length-1]').replace('p.at(-1)','p[p.length-1]')
    out=re.sub(r'^  if\(w===3&&a&&\[3,200\].+$|^  if\(w===13&&combo.k\)h\+=field.+$', '',out,flags=re.M)
    out+='\nfunction owns(o,k){return Object.prototype.hasOwnProperty.call(o,k)}\n'
    assert 'document.' not in out and '$(' not in out
    out+=Path('src/latent.js').read_text()+'\n'
    if not shared_catalog:
        out+=status_code()+'\n'
    return out+'\n'+Path('src/impact-info.js').read_text()+Path('src/bridge.js').read_text()+Path('src/studio/engine-hooks.js').read_text()
