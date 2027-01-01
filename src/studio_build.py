"""Bundle the optional studio for the website."""
from pathlib import Path
import base64, json, re
from fast_build import version
from portable import portable
folder=Path('src/studio')
nm=Path('vendor')
def source(name):
    return (folder/name).read_text()
def line_icons(text):
    # Render action marks independently of mobile fonts and emoji selection.
    text=text.replace("b.textContent=on?'返回测伤':'⛶'", "b.innerHTML=on?'返回测伤':'⛶'")
    for char,d in [('↗','M5 19 19 5M5 5h14v14'),('⛶','M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6'),('▶','M6 4 20 12 6 20Z'),('✓','M4 12l5 5L20 6')]:
        fill='currentColor' if char=='▶' else 'none'
        svg=f'<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" style="vertical-align:-.18em;width:1.06em;height:1.06em;flex:none" fill="{fill}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="{d}"/></svg>'
        if char=='✓':
            text=text.replace('✓　完成',svg+' 完成').replace('完成　✓','完成 '+svg)
        else:
            text=text.replace(char,svg)
    return text
def libs():
    files={'pako':nm/'pako.js','jsQR':nm/'jsQR.js'}
    for f in sorted((nm/'qr').glob('*.js')):
        files['qr/'+f.stem]=f
    return files
def licenses():
    return (nm/'THIRD_PARTY.txt').read_text()
def web(dist,offline):
    lab=dist/'lab.js'
    script=lab.read_text()
    engine=portable(script,shared_catalog=True)
    # The two browser templates now delegate to one isolated search engine.
    def section(s,start,end):
        a=s.index(start)
        return s[a:s.index(end,a)]
    def strip_search(s):
        old=section(s,'const foundations=[','function takeBest(i)')
        old+=s[s.index('function takeBest(i)'):].splitlines()[0]
        return s.replace(old,'\n'*old.count('\n'))
    decorate=section(script,'const foundations=[','function recommend()')
    candidates=section(script,' function candidates(i,key,initial){',' return {current,makeArt,statsFor,error,ammunition')
    marker='return {current,makeArt,statsFor,error,ammunition,validRolls,rollName,gearName,describe,focus,table'
    assert engine.count(marker)==1
    engine=engine.replace(marker,candidates+marker.replace('focus,table','focus,candidates,table'))
    engine+='\n'+decorate+'\n'+source('optimize.js')
    files={key:f.read_text() for key,f in libs().items()}
    # QR recognition is needed only after choosing a poster, never for normal
    # imports, exports, inventory or comparisons. Keep offline support inline.
    reader=dist/'scan.js'
    decoder=files.pop('jsQR')
    reader.write_text('/* '+(nm/'THIRD_PARTY.txt').read_text().replace('*/','* /')+' */\n'
                      ';(()=>{const module={exports:{}},exports=module.exports;\n'
                      +decoder+'\nwindow.RBDecodeQR=module.exports;})();\n')
    files.update({k:source(k+'.js') for k in ['icons','model','session','poster','web']})
    files['engine']=engine
    css=source('theme.css')+'\n'+source('responsive.css')
    logo='data:image/svg+xml;base64,'+base64.b64encode((folder/'logo.svg').read_bytes()).decode('ascii')
    files['web']=files['web'].replace('RB_CSS',json.dumps(css,ensure_ascii=False)).replace('RB_LOGO',json.dumps(logo))
    # All imports resolve locally, no evaluation of user supplied text or fetch of shared URLs.
    bundle="/* Third-party notices\n"+licenses().replace('*/','* /')+'\n*/\n;(()=>{\nconst modules={\n'
    for key,data in files.items():
        data=re.sub(r'require\([\'"]\./([^\'"]+)[\'"]\)',lambda m:'grab('+json.dumps(('qr/' if key.startswith('qr/') else '')+m[1])+')',data)
        bundle+=json.dumps(key)+':function(module,exports,grab){\n'+data+'\n},\n'
    bundle+="""
    },cache={}
    function grab(k){if(!cache[k]){const m={exports:{}};cache[k]=m;modules[k](m,m.exports,grab)}return cache[k].exports}
    const boot=grab('web')
    window.RBStudio=(api,k,raw)=>boot(api,k,raw,grab('engine'))
    window.RBStudio.trial=(...args)=>grab('engine').studio.trial(...args)
    window.RBStudio.importBuild=raw=>grab('model').create(grab('engine'),{read:()=>null,builds:()=>[]},grab('pako')).parse(raw)
    OPTIMIZER_RUNNER
    })();
    """
    bundle=bundle.replace('OPTIMIZER_RUNNER',source('optimizer-runner.js'))
    chunk=dist/'studio.js'
    chunk.write_text(bundle.replace('RB_READER_URL',version(reader)))
    bundle=reader.read_text()+bundle
    ui=source('gateway.js').replace('STUDIO_URL',version(chunk))
    ui=ui.replace(' window.riftTrial=async',source('optimizer-view.js')+'\n window.recommend=theory.start;window.takeBest=theory.apply\n window.riftTrial=async')
    assert 'window.recommend=theory.start' in ui
    style='<style>.rbShort{display:flex;gap:7px;margin:12px 0;flex-wrap:wrap}.rbShort button{flex:1;white-space:nowrap;font-weight:700;color:#bc321b!important;border:1px solid #bd8b78!important;padding:9px 6px!important;font-size:13px!important}#rbMore{white-space:nowrap}body:has(#rbStudio[open]) #toast{display:none}</style>'
    def preview(s):
        k="restore(location.hash?decodeBuild(location.hash):store('last'))"
        assert k in s
        return s.replace(k,"restore(store('last'))").replace("if(location.hash)toast('无法读取分享链接，已使用默认配置')",'')
    f=dist/'index.html'
    # The offline reader can paint the controls while still parsing the large
    # inline data blocks. Expose them only when the handlers are installed.
    def pending(html):
        assert html.count('<body>')==1
        return html.replace('<body>','<body inert>')
    t=pending(f.read_text());offline=pending(offline)
    old=version(lab)
    style+='<style>'+source('optimizer.css')+'</style>'
    lab.write_text(line_icons(preview(strip_search(script)))+'\n'+ui)
    f.write_text(line_icons(t.replace(old,version(lab))).replace('</head>',style+'</head>'))
    offline=line_icons(preview(strip_search(offline))).replace('</head>',style+'</head>')
    i=offline.rindex('</script>')
    return offline[:i]+'\n'+bundle.replace('</script','<\\/script')+'\n'+ui+'\n'+offline[i:]
