def extra(s,src):
    def change(k,r):
        nonlocal s
        assert s.count(k)==1,k
        s=s.replace(k,r)
    change("const $=s=>document.querySelector", (src/'training.js').read_text()+"\nconst $=s=>document.querySelector")
    # Leave the hide and the wheels visible together on narrow screens.
    change('scale=Math.max(3.32,4.92*h/w)/zoom','scale=Math.max(3.32,(training()&&!localModel?2.82:4.92)*h/w)/zoom')
    change(' for(let k of [0,-29,-58,29,58,-87,87])',""" if(training()&&!localModel&&el.dataset.tag==='mouth')Y=Math.min(H-60,Y+Math.min(77,Math.max(43,H*.123)))
 for(let k of [0,-29,-58,29,58,-87,87])""")
    change(" torso=group(hero);if(!oct", (src/'barrel.js').read_text()+"\n torso=group(hero);if(!oct")
    change('function setup(restore=false){','''function setup(restore=false){
 if(training()){
  if(!wasTraining&&!restore)lastBattleMode=mode
  if(!restore&&!wasTraining)mode=0
 }else if(wasTraining&&!restore)mode=lastBattleMode
 wasTraining=training()''')
    change('rememberZones()\n let name=base(target);', 'if(training()&&!restore)pathMode=0;rememberZones()\n let name=base(target);')
    change('if(edge&&head)add([edge,head,edge])',"""if(training()){add([by('左轮'),trunk,by('右轮')]);add([by('正面皮靶'),trunk,by('背部')]);return result}
 if(edge&&head)add([edge,head,edge])""")
    change("function calcStats(){","function calcStats(configInput=config){return calcWithTriggers(triggerConfig(configInput))}\nfunction calcWithTriggers(config){")
    change("function getMove(){",(src/'conditions.js').read_text()+"\nfunction getMove(){")
    change("hpPanel.render();store", "hpPanel.render();trainingUI();triggersPanel();store")
    change("field('力量解放覆盖 %',number('latent',config.latent??0,0,100))+","")
    change("config.latent=val('latent');","resetCoverageOverrides(config);")
    change("!n(c.latent??0,100)","!n(c.latent??0,100)||!n(c.latentUptime??0,100)")
    change("if(c.art!=null&&","if(c.triggers!=null&&(typeof c.triggers!=='object'||Array.isArray(c.triggers)||Object.entries(c.triggers).some(([i,v])=>!['5','6','7','8','14','15','19','22','23'].includes(i)||typeof v!=='boolean')))throw Error();if(c.art!=null&&")
    change("可存入实战配装、通关时间、规则与录像链接。暂未核实最快纪录。", """可保存成绩与录像。请核对任务、人数、开火和规则。<br><a href="https://www.mhrspeedrun.com/mhwilds/tawiki/submitlog" target="_blank" rel="noreferrer">TA 成绩库</a>　<a href="https://monsterhunter.tools/apps/speedruns/" target="_blank" rel="noreferrer">按怪物查录像</a>　<a href="https://mobalytics.gg/mhw/speedruns" target="_blank" rel="noreferrer">单人竞速</a>""")
    change("可在两种怒态分别改每一跳。","可逐跳修改命中部位。")
    change("$('tier').onchange=e=>{target=+e.target.value;setup()}", """$('tier').onchange=e=>{let keep=training()&&+e.target.value>=trainingStart;target=+e.target.value;setup(keep)}""")
    return s
