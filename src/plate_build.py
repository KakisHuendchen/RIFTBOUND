import json,base64
def add_plates(s,src,offline,dist):
 # The two legacy templates embedded the same sculpture with different loaders.
 # Keep the shared training dummy and user model code, omit the bundled rig.
 def cut(start,end):
  nonlocal s
  i=s.index(start)
  s=s[:i]+s[s.index(end,i):]
 cut('let rig\n','function scaleTexture()')
 cut(' if(hero===rig&&rig)',' sketch(n,name,zones)')
 cut(' let embedded=meta.asset?.generator=', ' disposeLocal(savedModels.get(name));savedModels.set')
 cut(" $('status').classList.toggle('external',!!localModel||!ground)", " $('notice').textContent=groups[target]")
 s=s.replace("if(view.classList.contains('calling'))entrance.stop();yaw=hero===rig?-.72:.39","yaw=.39")
 s=s.replace('entrance.stop();','').replace('entrance.frame(ms),','')
 s=s.replace('hero===rig&&!localModel?rig.children.filter(o=>o.isMesh):parts','parts')
 s=s.replace('Arkveld.stl','部位示意图').replace('王锁使用已提供的模型，其余','全部怪物').replace('模型分区是示意','部位标记是示意')
 stale=[k for k in ['stlMesh','loadArk()', 'entrance.frame(', 'makeSculpture()', 'hero===rig'] if k in s]
 assert not stale,stale
 pts=json.loads((src/'hitpoints.json').read_text().strip())
 assets={}
 for name,(_,pins,_,_) in pts.items():
  svg=diagram(pins)
  uri='data:image/svg+xml;base64,'+base64.b64encode(svg.encode()).decode('ascii')
  assets[name]=[uri,pins,300,250]
 code=(src/'plates.js').read_text().replace('PLATE_ASSETS',json.dumps(assets,ensure_ascii=False,separators=(',',':')))
 code=code.replace('PLATE_THUMBS',"''")
 s=s.replace('const rift=(()=>{',code+'\nconst rift=(()=>{')
 s=s.replace('drawAudit();rift.sync();','drawAudit();rift.sync();plates.sync();rift.fitTitle();reportUI.sync();phoneUI.sync();')
 s=s.replace(' let kick=Math.max(0,1-(t-hit)*2.7)'," if(view.classList.contains('artMode'))return\n let kick=Math.max(0,1-(t-hit)*2.7)")
 s=s.replace('let pal=palette[n].map','if(plates.available(name)){mapped={};return}let pal=palette[n].map')
 s=s.replace('示例计时与体型示意仅供试算','示例计时和部位标注仅供试算').replace('点击模型或选择下方部位','点击图上标记或选择下方部位')
 return s


def diagram(positions):
    """Connect nearest points with a tree. Geometry denotes markers, not hitboxes."""
    nodes = list(positions.values())
    hub = min(nodes, key=lambda p: (p[0]-150)**2 + (p[1]-125)**2)
    tree = [hub]
    rest = [p for p in nodes if p != hub]
    edges = []
    while rest:
        _, a, b = min(((x-u)**2 + (y-v)**2, [x, y], [u, v])
                      for x, y in tree for u, v in rest)
        edges.append(f'M{a[0]} {a[1]} L{b[0]} {b[1]}')
        tree.append(b)
        rest.remove(b)
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 250" width="600" height="500">']
    x, y = hub
    for radius in (60, 90, 116):
        svg.append(f'<circle cx="{x}" cy="{y}" r="{radius}" fill="none" stroke="#282522" stroke-opacity=".33" stroke-width=".6" stroke-dasharray="2 3"/>')
    for width, color in [(25, "#332e29"), (22, "#f1e8d8"), (20, "#443e37"), (11, "#252421"), (1, "#cbbea5")]:
        svg.append(f'<path d="{" ".join(edges)}" fill="none" stroke-linecap="round" stroke-width="{width}" stroke="{color}"/>')
    for x, y in tree:
        for radius, color in [(15, "#312f2b"), (14, "#efe8d8"), (13, "#242320"), (10, "#413a32")]:
            svg.append(f'<circle cx="{x}" cy="{y}" r="{radius}" fill="{color}"/>')
    return "".join(svg) + "</svg>"
