"""Bounded release test. Exercise the real .NET cache and launcher pipes with an isolated localhost site."""
import os, io, sys, shutil, hashlib, json, struct, subprocess, tempfile, zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
v=Path(sys.argv[1]).resolve()
exe=(v/'publish/RIFTBOUND.exe').read_bytes()
pe=struct.unpack_from('<I',exe,60)[0]
assert exe[pe:pe+6]==b'PE\0\0\x64\x86'
assert struct.unpack_from('<H',exe,pe+24+68)[0]==2  # GUI subsystem
assert b'Microsoft.WindowsDesktop.App' in exe
assert sorted(p.name for p in (v/'publish').iterdir())==['RIFTBOUND.exe']
files=json.loads((v/'stage/files.json').read_text())
for name in ('payload.zip','files.json'):
    raw=(v/'stage'/name).read_bytes()
    assert exe.count(raw)==1
with zipfile.ZipFile(v/'stage/payload.zip') as package:
    assert len(files)==len(package.namelist())
    for name,digest in files.items():
        data=package.read(name)
        assert hashlib.sha256(data).hexdigest()==digest
        for token in (b'/Users/', b'/Volumes/', b'/private/var/folders/'):
            assert token not in data, name
    with zipfile.ZipFile(io.BytesIO(package.read('source/RIFTBOUND-source.zip'))) as source:
        assert source.namelist() == (here.parent/'source-files.txt').read_text().splitlines()
        for filename in source.namelist():
            assert source.read(filename)==(here.parents[2]/filename).read_bytes()
    assert all(name.endswith(('.html','.js')) for name in files if name.startswith('journal/web/'))
    assert b'rbArchive' in package.read('journal/web/lab.js')
    assert package.read('host.cjs')==(here/'host.cjs').read_bytes()
    assert package.read('journal/server.cjs')==(here.parent/'server.cjs').read_bytes()
    assert b'jrLocalCode' in package.read('journal/web/lab.js')
    assert b'RIFTBOUND' in package.read('journal/web/index.html')
print('Windows x64 GUI, single EXE, all',len(files),'embedded resources verified', flush=True)
program=r'''
using Riftbound;
using System.Text.Json;
var local=args[0];
var dir=Path.Combine(local,"RIFTBOUND-Journal");
var root=Payload.Prepare(dir);
var privateFolder=Path.Combine(root,"HunterPie");
Preferences.Prepare(local,privateFolder);
var page=Path.Combine(root,"journal","web","index.html");
var original=File.ReadAllText(page);
File.WriteAllText(page,"damaged test copy");
Payload.Prepare(dir);
if(File.ReadAllText(page)!=original) throw new Exception("cache repair failed");
using(var app=new LocalHost(root,args[1],local)) {
    Console.WriteLine(app.Paired ? "automatic" : "consent");
    while(Console.ReadLine() is string command && command!="stop") {
        if(command=="") continue;
        var result=await app.Pair(command);
        Console.WriteLine(result==null ? "confirmed" : "retry");
    }
}
'''
with tempfile.TemporaryDirectory(prefix='verify-',dir=v) as work:
    d=Path(work)
    for name in ['Preferences.cs','Payload.cs','LocalHost.cs']:
        shutil.copyfile(here/name,d/name)
    for name in ['files.json','payload.zip']:
        shutil.copyfile(v/'stage'/name,d/name)
    (d/'Program.cs').write_text(program)
    (d/'Probe.csproj').write_text('''<Project Sdk="Microsoft.NET.Sdk">
        <PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework>
        <ImplicitUsings>enable</ImplicitUsings><Nullable>enable</Nullable>
        <NuGetAudit>false</NuGetAudit><UseSharedCompilation>false</UseSharedCompilation></PropertyGroup>
        <ItemGroup><EmbeddedResource Include="payload.zip" LogicalName="bundle" />
        <EmbeddedResource Include="files.json" LogicalName="files" /></ItemGroup>
        </Project>''')
    subprocess.run(['dotnet','build','Probe.csproj','--disable-build-servers','-v:q','--source',os.environ['PACKAGES']],check=True,cwd=d)
    subprocess.run(['node',here/'pair-review.cjs',v,d/'bin/Debug/net10.0/Probe.dll',d/'profile'],check=True,cwd=d,timeout=85)
