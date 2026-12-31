// Per-contact [motion value, element multiplier, hits, label]. The selector
// retains the existing indices so archived loadouts still open.
function meleeHits(i,tech,j){
 const out=[]
 const add=(name,v,e=1)=>v.forEach((n,k)=>out.push([n,Array.isArray(e)?e[k]:e,1,name]))
 if(i===0){
  if(!tech)add('蓄力斩Ⅲ',[176],1.5)
  if(!tech&&j===1)return out
  if(!tech)add('强蓄力Ⅲ',[187],1.8)
  if(tech!==3)add('真蓄首击',[16])
  add(tech<=1?'真蓄判定':'真蓄末击',[209],2.5)
 }else if(i===1){
  if(tech===2)add('兜割',[23,23,23,23,23,23,23],[.2,.2,.2,.2,.2,.2,1])
  else if(tech||j){
   add('赤刃Ⅰ',[33,16],.5);add('赤刃Ⅱ',[11,22],1.05);add('赤刃Ⅲ',[30,18,55],1.1)
   if(tech)add('旋转斩',[60])
  }else{add('气刃Ⅰ',[31]);add('气刃Ⅱ',[30]);add('气刃Ⅲ',[14,19,34]);add('大回旋',[config.gauge===3?42:38])}
 }else if(i===2){
  if(tech===1)add('强化斩落',[18,28,28,28,28,28],[1,1.2,1.25,1.25,1.25,1.25])
  else if(tech===2)add('突进斩',[28])
  else if(j)add('下斩连段',[18,17,24,27],1.3)
  else{add('水平连段',[27,28,39],1.2);add('旋刈',[65])}
 }else if(i===3){
  const all=tech===1||tech===5
  if(all||tech===2)add('乱舞Ⅰ',[18,18,6,6,10,10,4,4,20,20,11,11],[1,1,.6,.6,.6,.6,.8,.8,.8,.8,.8,.8])
  if(tech===5||!tech&&!j)add('鬼人连斩Ⅰ',[15,15,15,15])
  if(all||tech===3)add('乱舞Ⅱ',[16,16,6,25],[.6,.6,.8,.8])
  if(tech===5||!tech&&!j)add('鬼人连斩Ⅱ',[6,8,18,18],[.6,.6,1,1])
  if(all||tech===4)add('乱舞Ⅲ',[22,8,5,22,5,14,18,8,18,36,36],[.6,.6,.6,.6,.8,.8,.8,.8,.8,.8,.8])
  if(!tech&&j){add('二段与返斩',[8,11,9,11],.6);add('车轮斩',[6,11,12],.7)}
 }else if(i===4){
  if(tech===1)add('全力敲打',[20,20,200],[1,1,1.5])
  else if(tech===2)add('全力上捞',[130])
  else if(j)add('蓄力敲打',[20,130],[1,1.5])
  else add('纵挥上捞',[41,45,95],[1,1,1.3])
 }else if(i===5){
  if(tech===2)add('后方攻击',[46])
  else if(j)add('左右挥',[33,33])
  else add('叩击追击',[14,42,65])
 }else if(i===6){
  if(tech===1)add('反击刺Ⅲ',[33*1.7,50*1.7])
  else if(tech===2)add('横扫',[80],1.4)
  else if(j)add('中段刺',[26,26,35],[1.2,1.2,1.4])
  else{add('上段刺',[31,31,42]);add('三段刺',[25,25,42],[1.3,1.3,1.5])}
 }else if(i===7){
  if(j)add('水平刺',[24,24],2)
  else add('上捞下砸横扫',[38,57,40],[1.2,2,1.5])
 }else if(i===8){
  if(tech===2)add('螺旋充填',[39,50])
  else add('纵斩',[45])
 }else if(i===10){
  if(tech===1)add('飞天螺旋斩',[64,64,64,64,64,64],.8)
  else if(tech===2)add('急袭斩',[20,12,16,32])
  else if(j&&config.extract===2)add('三灯强化上斩袈裟',[24,12,24,18,28],.8)
  else if(j)add('上斩袈裟',[20,14,18],[.7,.8,.8])
  else add('横扫飞圆',[12,24,22,48],[.8,.8,1,1])
 }
 return out
}
function hitKey(){
 const k=kit.timeKey(combo.k)||'base'+config.move
 return target+'_'+k+(w===9&&config.move===0&&!config.tech?'_s'+ +(config.charged||0):'')
}
function phialRates(){
 const t=config.tech,enh=config.enhanced===1,red=t>0||config.shield===1
 const [imp,ele]=t===2?enh?[.45,14]:[.38,10]:t===1?enh?[.30,11]:[.28,8.2]:config.move===1?enh?[.14,2.4]:[.12,2.1]:[.05,1.5]
 return {imp,ele,red}
}
