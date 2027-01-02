"""Package only an independent copy. Never writes to any installed program."""
import argparse,hashlib,zipfile,sys
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here))
from configure import SITE,write
p=argparse.ArgumentParser()
p.add_argument('hp',type=Path)
p.add_argument('official_zip',type=Path)
p.add_argument('output',type=Path)
p.add_argument('--relay',default='')
p.add_argument('--site',default=SITE)
args=p.parse_args()
hp=args.hp
if hashlib.sha256(args.official_zip.read_bytes()).hexdigest()!='e538be92660db10ecd484bf8650fbe398e00c0dcbbb04c7d7b0346cdaf527fca':
    raise SystemExit('Use HunterPie 2.14.0.475 official.zip')
binary=hp/'HunterPie.UI/bin/Release/net10.0-windows7.0'
changes=hp/'HunterPie.UI/Overlay/Widgets/Damage/Controllers'
for src in ('Relay07.cs','SyncWindow07.cs'):
    assert (here/src).read_bytes()==(changes/src).read_bytes()
with zipfile.ZipFile(args.official_zip) as official:
    files={p:official.read(p) for p in official.namelist() if not p.endswith('/')}
    for name in ('HunterPie.UI.dll','HunterPie.Integrations.dll'):
        files[name]=(binary/name).read_bytes()
        assert files[name]!=official.read(name)
    for key in ('HunterPie.UI.dll','HunterPie.Integrations.dll'):
        assert not any(v in files[key] for v in (b'/Users/',b'/Volumes/',b'.pdb'))
    assert [x for x in files if x.lower().endswith('.exe')]==['HunterPie.exe']
    assert files['HunterPie.exe']==official.read('HunterPie.exe')
    assert b'SyncModule07' in files['HunterPie.UI.dll'] and b'get_RiftTarget' in files['HunterPie.Integrations.dll']
    for label in ['MainView','HunterPie.UI.Main.Views','DependencyProvider']:
        assert label.encode() in files['HunterPie.dll']
    print('Original HunterPie.exe intact',hashlib.sha256(files['HunterPie.exe']).hexdigest())
files['config.json']=b'''{
    "Version":4,
    "Client":{"Language":"zh-cn.xml","DefaultGameType":"Wilds","LastConfiguredGame":"MonsterHunterWilds",
              "MinimizeToSystemTray":false,"EnableSeamlessStartup":false,"EnableAutoUpdate":false},
    "Wilds":{"RichPresence":{"EnableRichPresence":false},"Overlay":{
        "DamageMeterWidget":{"Initialize":true,"Enabled":true,"ShowOnlySelf":false,"ShouldShowDPS":true}}}
}'''
files['internal/account_config.json']=b'{"IsBackupEnabled":false,"IsHuntUploadEnabled":false}'
files['使用说明.txt']=(here/'README.md').read_text().replace('\n','\r\n').encode('utf-8-sig')
files['Apache-2.0.txt']=(hp/'LICENSE').read_bytes()
files['GPL-3.0.txt']=(Path('LICENSE')).read_bytes()
# Do not include private data or unrelated artifacts left in developer folders.
for name in ('WorkSans.txt','DiscordRPC.txt','Dotnet.txt','LiveCharts.txt','Newtonsoft.Json.txt'):
    files['notices/'+name]=(here.parent/'bridge/notices'/name).read_bytes()
files['NOTICE.txt']=(here/'NOTICE.txt').read_bytes()

def bridge_notes(root):
    text = (here.parent/'bridge/README.md').read_text(encoding='utf-8')
    text = text.replace('](Apache-2.0.txt)', ']('+root+'Apache-2.0.txt)')
    text = text.replace('](notices/', ']('+root+'notices/')
    text = text.replace('](../README.md)', '](https://github.com/KakisHuendchen/RIFTBOUND/tree/v0.3.0-beta.11/src/journal)')
    return text.encode('utf-8')

files['notices/HunterPie.md']=bridge_notes('../')
for folder, names in {
    'component07': 'Check.cs Relay07.cs SyncWindow07.cs configure.py integrate.py verify-client.cjs build.sh package.py README.md NOTICE.txt',
    'bridge': 'skills.txt apply.py replay.py verify_dropin.py Riftbound.cs README.md',
    'relay07': 'server.cjs owner.cjs owner-test.cjs owner-web-test.cjs test.cjs loadtest.cjs web-test.cjs nginx-downloads.conf nginx-download-location.conf README.md'
}.items():
    for name in names.split():
        file=here.parent/folder/name
        assert file.is_file() and not file.is_symlink()
        files['source/'+folder+'/'+name]=file.read_bytes()
files['source/bridge/README.md']=bridge_notes('../../')
files['source/archive.js']=(here.parent/'archive.js').read_bytes()
for project in ['HunterPie.Core','HunterPie.UI','HunterPie.Integrations','HunterPie.DI']:
    for f in sorted((hp/project).rglob('*')):
        rel=f.relative_to(hp)
        if not f.is_file() or set(rel.parts)&{'bin','obj','.git'} or f.name.startswith('.') or 'wpftmp' in f.name:continue
        if f.is_symlink() or f.suffix.lower() not in ('.cs','.csproj','.xaml','.resx','.props','.targets'):continue
        files['source/HunterPie/'+rel.as_posix()]=f.read_bytes()
assert [p for p in files if p.endswith('.exe')]==['HunterPie.exe']
assert not any(p.endswith(('.dat','.pending','.rejected','.sqlite','.log','.pfx','.key','.db','.pem')) for p in files)
# Reject missing notices even when packaging a previously compiled source tree.
modified = {'DamageMeterControllerV2.cs', 'MHWildsMonster.cs', 'MHWildsCurrentQuestInformation.cs'}
checked = set()
for name, contents in files.items():
    if name.startswith('source/HunterPie/') and Path(name).name in modified:
        header = contents.decode('utf-8-sig').splitlines()[:3]
        if len(header)!=3 or not header[0].startswith('// Modified by the RIFTBOUND project') or 'Apache-2.0' not in header[1] or not header[2].startswith('// Change: '):
            raise ValueError('Missing change notice: '+name)
        checked.add(Path(name).name)
if checked != modified or not files['NOTICE.txt'].strip():
    raise ValueError('Incomplete HunterPie notices')
write(files,args.output,args.site,args.relay)
