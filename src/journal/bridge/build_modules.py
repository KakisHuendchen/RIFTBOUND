"""Build the two HunterPie modules in a fresh, private staging folder."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import zipfile


pin = '1fa919b7706624dc1a956e9e6e113183b001ce1f'
source, stage, packages = (Path(p).resolve() for p in sys.argv[1:])
if hashlib.sha256(source.read_bytes()).hexdigest() != '958f1d339644f6f4773b074bab70a719344baa1e5968b82651bd88f3f8c4073f':
    raise SystemExit('Expected the pinned HunterPie source ZIP. See README.md.')
hp = stage / ('HunterPie-' + pin)
if hp.exists():
    raise SystemExit('Use a new staging folder, separate from any installed copy.')
with zipfile.ZipFile(source) as z:
    z.extractall(stage)
bridge = Path(__file__).resolve().parent
if (hp / 'LICENSE').read_bytes() != (bridge / 'Apache-2.0.txt').read_bytes():
    raise SystemExit('Unexpected upstream license')
subprocess.run([sys.executable, '-B', bridge / 'apply.py', hp], check=True)
subprocess.run(['dotnet', 'build', hp / 'HunterPie.UI/HunterPie.UI.csproj', '-c', 'Release',
                '-p:EnableWindowsTargeting=true', '-p:UseSharedCompilation=false',
                '-p:DebugType=None', '-p:DebugSymbols=false', '-p:NuGetAudit=false',
                '-p:PathMap=' + str(hp) + '=/src/HunterPie',
                '--source', packages, '--disable-build-servers', '-v:q'], check=True)
subprocess.run([sys.executable, '-B', bridge / 'replay.py', stage / 'replay',
                bridge / 'skills.txt', hp], check=True)
# Include corresponding code, without IDE files, unrelated assets, build caches or machine paths.
binary = hp / 'HunterPie.UI/bin/Release/net10.0-windows7.0'
with zipfile.ZipFile(stage / 'HunterPie-RIFTBOUND-Windows.zip', 'x', zipfile.ZIP_DEFLATED) as z:
    z.write(hp / 'LICENSE', 'HunterPie-RIFTBOUND/Apache-2.0.txt')
    for project in ('HunterPie.Core', 'HunterPie.DI', 'HunterPie.UI', 'HunterPie.Integrations'):
        for f in sorted((hp / project).rglob('*')):
            rel = f.relative_to(hp)
            if not f.is_file() or set(rel.parts) & {'bin', 'obj'} or 'wpftmp' in f.name:
                continue
            if f.suffix.lower() in {'.cs', '.csproj', '.xaml', '.resx', '.props', '.targets'}:
                z.write(f, 'HunterPie-RIFTBOUND/source/' + rel.as_posix())
    for name in ('HunterPie.UI.dll', 'HunterPie.Integrations.dll'):
        data = (binary / name).read_bytes()
        if any(token in data for token in (b'/Users/', b'/Volumes/', os.fsencode(str(stage)))):
            raise SystemExit('Unexpected local path in ' + name)
        z.writestr('HunterPie-RIFTBOUND/modules/' + name, data)
