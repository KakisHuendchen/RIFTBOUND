// A share URL is a container for the fragment. Never navigate to the pasted site.
function decodeBuild(value){
 const text=value.trim()
 if(!text||text.length>200000)throw Error()
 const fragment=decodeURIComponent(text.slice(text.lastIndexOf('#')+1))
 const code=fragment.replace(/\s/g,'').replaceAll('-','+').replaceAll('_','/')
 const data=JSON.parse(atob(code))
 restore(data,true)
 return data
}
function showImport(){
 modal('导入配装','<div class="importBody"><label for="import">分享链接或配装码</label><textarea id="import" rows="4" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="在这里粘贴分享链接或整段配装码" aria-describedby="err"></textarea><div id="importPreview" aria-live="polite" hidden></div><div id="err" role="alert"></div><p>导入会替换当前试算的装备、目标和增益。已保存的配装不变。</p><button class="primary full" id="confirmImport" type="button" disabled onclick="importCode()">确认导入</button></div>')
 const input=$('import'),preview=$('importPreview'),confirmButton=$('confirmImport')
 input.oninput=()=>{
  preview.hidden=true;confirmButton.disabled=true;$('err').textContent=''
  if(!input.value.trim())return
  try{
   const b=decodeBuild(input.value)
   preview.textContent=types[b.w]+'　/　'+groups[b.target][0]+'　·　'+(b.mode?'怒后':'怒前')+'\n'+forge.gearName(b.config,b.w)
   preview.hidden=false;confirmButton.disabled=false
  }catch{$('err').textContent='无法识别，请粘贴完整的 RIFTBOUND 分享链接或配装码。'}
 }
 input.focus()
}
function importCode(){
 const input=$('import')
 let data
 try{data=decodeBuild(input.value)}
 catch{$('err').textContent='配装码不完整或不兼容，请重新复制。';input.focus();return}
 const previous=pack(),old=work[data.w]
 try{restore(data)}
 catch{
  work[data.w]=old
  restore(previous)
  $('err').textContent='无法载入这套配装，请检查版本和配装码。'
  return
 }
 if(location.hash)try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
 dlg.close()
 toast('已导入 '+types[w]+' · '+base(target)+'，可点击保存')
}
