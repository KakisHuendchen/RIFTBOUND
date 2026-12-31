// https://monsterhunterwiki.org/wiki/MHWilds/Training_Area
const trainingStart=groups.length
for(const kind of ['软质','硬质']){
 const first=db.length+1,label='训练木桩 / '+kind
 function row(name,h,a,wounded=false){
  const values=[h,h,h,a,a,a,a,a]
  db.push([label,name+(wounded?' 伤口':''),wounded?'伤口':'常规',1,1,1,...values,...values,'训练场'])
 }
 for(const p of ['正面皮靶','左轮','右轮']){
  const soft=kind==='软质'
  row(p,soft?80:40,soft?30:15)
  row(p,100,30,true)
 }
 for(const p of ['躯干','拳套']){row(p,40,15);row(p,80,30,true)}
 row('背部',20,5)
 groups.push([label,first,db.length-first+1,1,'','',0,'training',0,0])
}
const training=()=>target>=trainingStart
let lastBattleMode=1,wasTraining=false
let dummyStar=1,dummyLow=false
function dummyChoice(value){
 dummyStar=Math.max(1,Math.min(9,Number(value)||1))
 $('dummyStar').value=dummyStar
 hpPanel.render(true);update()
}
function trainingUI(){
 const on=training()
 document.body.classList.toggle('training',on)
 $('dummyStar').hidden=!on
 $('dummyStar').value=dummyStar
 $('tier').previousElementSibling.textContent=on?'表面硬度':'个体'
 $('zoneTable').previousElementSibling.lastElementChild.textContent=on?'软硬度与伤口分开设置':'两行可独立切换'
 $('split').previousElementSibling.textContent=on?'木桩 · 怒态模拟':'怒前与怒后'
 if(!on)return
 $('status').textContent='木桩 ★'+dummyStar+'　/　'+(mode?'模拟怒后':'怒前')
 $('notice').textContent='软硬只改变正面皮靶与两轮的常态肉质。星级不另乘伤害。怒后为技能模拟，木桩倍率 ×1。'
 $('split').insertAdjacentHTML('beforeend','<button type="button" class="flat" onclick="trainingClock()">木桩计时或填入总秒数 ›</button>')
 $('zoneTable').querySelector('table').setAttribute('aria-label','木桩伤口与模拟怒态')
}

function trainingClock(){
 const current=getMove(),j=config.move,key=j===2?'':kit.timeKey(current.k)
 modal('测量一轮用时','<p>'+current.name+' · 从起手开始，重复同一个动作，到下一轮准备起手时结束。可连打多轮取平均。</p><div class="row"><label>实际轮数 <input type="number" min="1" max="999" step="1" id="testRounds" value="1"></label><b id="clockTime">0.00 秒</b></div><button type="button" id="clockGo" class="primary full" style="margin:15px 0">开始计时</button><small>也可直接填总秒数。计算结果沿用本武器当前动作。</small><input type="number" step="any" min="0.01" max="36000" id="totalSeconds" placeholder="总用时（秒）" required>',()=>{
   const sec=+$('totalSeconds').value/(+$('testRounds').value||1)
   if(key)(config.durations??={})[key]=sec
   else config.time[j]=sec
   update()
 })
 let start=0,btn=$('clockGo'),apply=dlg.querySelector('form>button:last-child')
 $('testRounds').required=true
 function tick(){
  if(dlg.open&&btn.isConnected&&start){
   $('clockTime').textContent=((performance.now()-start)/1000).toFixed(2)+' 秒'
   requestAnimationFrame(tick)
  }
 }
 btn.onclick=()=>{
  if(!start){start=performance.now();apply.disabled=true;btn.textContent='停止计时';tick()}
  else{
   let sec=(performance.now()-start)/1000
   start=0;apply.disabled=false;btn.textContent='重新计时'
   $('totalSeconds').value=sec.toFixed(3);$('clockTime').textContent=sec.toFixed(2)+' 秒'
  }
 }
}
