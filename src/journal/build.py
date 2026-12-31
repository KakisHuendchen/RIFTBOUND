"""Stage the optional local journal without exposing the hub on a static website."""
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
base = root / 'src/journal'
out = Path(sys.argv[1]).resolve()
app = out / 'RIFTBOUND-Journal'
web = app / 'web'
web.mkdir(parents=True, exist_ok=False)
subprocess.run([sys.executable, '-B', '-X', 'utf8', 'src/build.py'], cwd=root, check=True)
for name in ('server.cjs', 'archive.js', 'tls.cjs'):
    shutil.copyfile(base / name, app / name)
for name in ('LICENSE', 'NOTICE.md'):
    shutil.copyfile(root / name, app / name)
qr = app / 'QRCode'
qr.mkdir()
for file in sorted((root / 'vendor/qr').glob('*.js')):
    shutil.copyfile(file, qr / file.name)
shutil.copyfile(root / 'vendor/THIRD_PARTY.txt', qr / 'THIRD_PARTY.txt')
shell = ['/']
version = hashlib.sha256()
for name in ('index.html', 'scan.js', 'lab.js', 'studio.js', 'shared.js'):
    data = (root / 'dist' / name).read_bytes()
    (web / name).write_bytes(data)
    version.update(data)
    if name != 'index.html':
        shell.append('/' + name)
worker = (base / 'sw.js').read_text(encoding='utf-8')
(web / 'sw.js').write_text(worker.replace('BUILDID', version.hexdigest()[:16]).replace('SHELLFILES', json.dumps(shell)), encoding='utf-8')
print('Local companion ready at', app)
