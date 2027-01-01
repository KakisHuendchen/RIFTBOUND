"""Build 07 on a clean, pinned HunterPie release source. Never edit an installed HunterPie."""
import hashlib, shutil, subprocess, sys, zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
archive, target = map(Path, sys.argv[1:])
if hashlib.sha256(archive.read_bytes()).hexdigest() != '958f1d339644f6f4773b074bab70a719344baa1e5968b82651bd88f3f8c4073f':
    raise SystemExit('Use the HunterPie source from commit 1fa919b7706624dc1a956e9e6e113183b001ce1f')
target.mkdir(exist_ok=False)
with zipfile.ZipFile(archive) as stock:
    stock.extractall(target)
hp = target / 'HunterPie-1fa919b7706624dc1a956e9e6e113183b001ce1f'
subprocess.run([sys.executable, '-B', str(here.parent/'bridge/apply.py'), str(hp)],check=True)
c = hp/'HunterPie.UI/Overlay/Widgets/Damage/Controllers'
f = c/'Riftbound.cs'
s = f.read_text()
s = s[:s.index('    private static readonly string Session')] + s[s.index('    private readonly object gate'):]
s = s[:s.index('    private static string? ReadSession')] + '''    private static string? ReadSession() => SyncModule07.Link?.Token;
''' + s[s.index('    public void Start'):]
s = s[:s.index('    private static async Task Submit')] + '''    private static Task Submit(string key, string message) =>
        SyncModule07.Link?.Finish(key, message) ?? Task.CompletedTask;
}
'''
s = s.replace('independent of local sync', 'independent of sync')
assert '127.0.0.1' not in s and 'hunterpie-session' not in s
f.write_text(s)
for name in ('Relay07.cs','SyncWindow07.cs'):
    shutil.copyfile(here/name,c/name)
