// Tapping a marker asks for the same fixed-target value as the part ranking.
// Do not overwrite the multi-part route or roll a random crit on top of expected damage.
function impact(route=false){
 const r=rows[zone[mode]], c=route?cur[mode]:evaluatePath(combo.hits.map(()=>r),mode,true)
 let main=c.lines[0],amount=0,element='无'
 for(const l of c.lines){
  if(l.ph+l.et>main.ph+main.et)main=l
  if(l.et>amount){
   amount=l.et
   element=['炮击','固定弹','固定'].includes(l.tag)?'火':stats.gun[7]
  }
 }
 const color=c.all<=0?'zero':(route?main.r:r)[2]==='伤口'?'wound':main.meat>=45?'weak':'normal'
 return {value:fmt(c.all),color,element,dtype:main.dtype,caption:route?"整轮期望":combo.hits.length===1&&main.count===1?'单击期望':'定点一轮'}
}
