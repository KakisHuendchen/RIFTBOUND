"""Assemble immutable portable payload. Work and upstream inputs stay outside the repo."""
import hashlib, io, json, sys, zipfile
from pathlib import Path, PurePosixPath

here=Path(__file__).resolve().parent
stage=Path(sys.argv[1]).resolve()
upstream=Path(sys.argv[2]).resolve()
site=stage.parent/'RIFTBOUND-Journal'
def sha(data):
    return hashlib.sha256(data).hexdigest()
def checked(file,expected):
    if sha(file.read_bytes())!=expected:
        raise ValueError('Review new upstream input before packaging '+file.name)
    return zipfile.ZipFile(file)

manifest={}
with zipfile.ZipFile(stage/'payload.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6) as package:
    def add(name,content):
        p=PurePosixPath(name)
        assert str(p)==name and '..' not in p.parts and '\\' not in name and ':' not in name and not p.is_absolute()
        assert name not in manifest and not name.endswith(('.db','.sqlite','.key','.pfx','.log','.pem','/config.json','/account_config.json','session.json'))
        manifest[name]=sha(content)
        package.writestr(name,content)
    with checked(upstream/'node.zip','97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc') as node:
        for item in ['LICENSE','node.exe']:
            add('runtime/'+item,node.read('node-v24.24.0-win-x64/'+item))
    with checked(upstream/'official.zip','e538be92660db10ecd484bf8650fbe398e00c0dcbbb04c7d7b0346cdaf527fca') as stock, \
         zipfile.ZipFile(stage/'HunterPie-RIFTBOUND-Windows.zip') as components:
        for name in sorted(stock.namelist()):
            if name.endswith('/'):continue
            private=name in ('HunterPie.UI.dll','HunterPie.Integrations.dll')
            add('HunterPie/'+name,components.read('HunterPie-RIFTBOUND/modules/'+name) if private else stock.read(name))
        add('HunterPie/Apache-2.0.txt',components.read('HunterPie-RIFTBOUND/Apache-2.0.txt'))
        add('source/HunterPie-RIFTBOUND-Windows.zip',(stage/'HunterPie-RIFTBOUND-Windows.zip').read_bytes())
    for item in ['server.cjs','tls.cjs','archive.js','LICENSE','NOTICE.md']:
        add('journal/'+item,(site/item).read_bytes())
    for folder in ['web','QRCode']:
        for item in sorted((site/folder).rglob('*')):
            if item.is_file() and not item.name.startswith('.'):
                assert not item.is_symlink()
                add('journal/'+item.relative_to(site).as_posix(),item.read_bytes())
    add('host.cjs',(here/'host.cjs').read_bytes())
    # Package only reviewed source files, never a whole developer worktree.
    source = io.BytesIO()
    root = here.parents[2]
    with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED) as z:
        for name in (here.parent/'source-files.txt').read_text().splitlines():
            file = root/name
            assert file.resolve() == file and root in file.parents and file.is_file()
            z.write(file,name)
    add('source/RIFTBOUND-source.zip', source.getvalue())
    for name in ('DiscordRPC.txt','LiveCharts.txt','WorkSans.txt','Newtonsoft.Json.txt','Dotnet.txt'):
        add('notices/'+name,(here.parent/'bridge/notices'/name).read_bytes())
    add('notices/HunterPie.md',(here.parent/'bridge/README.md').read_bytes())
    assert b'jrLocalCode' in (site/'web/lab.js').read_bytes()
    for key in ['HunterPie/HunterPie.exe','HunterPie/HunterPie.UI.dll','HunterPie/HunterPie.Integrations.dll','runtime/node.exe','host.cjs','journal/web/index.html','journal/web/studio.js']:
        assert key in manifest
(stage/'files.json').write_text(json.dumps(manifest,ensure_ascii=False,sort_keys=True))
with zipfile.ZipFile(stage/'payload.zip') as z:
    assert z.testzip() is None and {f:sha(z.read(f)) for f in z.namelist()}==manifest
print('Verified',len(manifest),'resources,', (stage/'payload.zip').stat().st_size,'bytes')
