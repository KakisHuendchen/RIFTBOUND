def add_import(s,src):
 def replace(k,v):
  nonlocal s
  assert s.count(k)==1,k
  s=s.replace(k,v)
 replace('function restore(b){','function restore(b,checkOnly=false){')
 # Validate the path and remembered part states before touching the active build.
 a=s.index(' if(!check(b.customPaths,2)')
 b=s.index(' shotRoutes.clear();',a)
 block=s[a:b]
 paths=block[:block.index(' customPaths=')]
 statecheck=block[block.index('if(!check(pair,2)'):block.index('partStates.set')]
 s=s[:a]+block[block.index(' customPaths='):].replace(statecheck,'')+s[b:]
 k=' ;({w,target,mode,rate,zone}=clone(b));'
 replace(k,paths+""" if(b.states!=null&&!Array.isArray(b.states))throw Error()
 for(const pair of b.states||[]){"""+statecheck+"""}
 if(checkOnly)return
"""+k)
 start=s.index('function importCode(){')
 end=s.index('function removeSave(',start)
 s=s[:start]+(src/'import.js').read_text()+s[end:]
 replace('在「我的配装」中粘贴配装码即可。','点击「导入配装」粘贴配装码即可。')
 replace("JSON.parse(atob(location.hash.slice(1)))","decodeBuild(location.hash)")
 return s
