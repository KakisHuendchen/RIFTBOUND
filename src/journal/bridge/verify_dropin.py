"""One-shot HunterPie v2.14.0.475 extension check, without starting the Windows app.

Run with the official source ZIP, release ZIP and a writable scratch directory.
Requires an existing .NET 10 SDK. Never writes to an installed HunterPie folder.
"""
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile


def checked(path, expected):
    if sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError(f"Unexpected ZIP digest for {path.name}. Review this release separately.")
    return ZipFile(path)


def run(*args, cwd=None, check=True):
    result = subprocess.run(args, cwd=cwd, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if check and result.returncode:
        raise RuntimeError(result.stdout)
    return result


def sdk_paths():
    sdks = re.findall(r'^(10\.\S+) \[(.+)\]', run('dotnet', '--list-sdks').stdout, re.M)
    if not sdks:
        raise ValueError("Requires an existing .NET 10 SDK")
    version, root = sdks[-1]
    compiler = Path(root) / version / 'Roslyn/bincore/csc.dll'
    packs = Path(root).parent / 'packs/Microsoft.NETCore.App.Ref'
    references = max(packs.glob('10.0.*/ref/net10.0'), key=lambda p: int(p.parents[1].name.split('.')[-1]))
    return compiler, sorted(references.glob('*.dll'))


host = """
using System;
using System.Reflection;
using HunterPie.DI;
public static class Check {
    public static void Main(string[] args) {
        // Only the control run explicitly loads the inert test assembly.
        if (args.Length == 1) Assembly.LoadFrom(args[0]);
        DependencyProvider.LoadModules();
        Console.WriteLine("discovery-complete");
    }
}
"""

module = """
using System;
using HunterPie.DI;
using HunterPie.DI.Module;
public sealed class SampleModule : IDependencyModule {
    public void Register(IDependencyRegistry registry) => Console.WriteLine("sample-registered");
}
"""

plugin = """
using System;
using HunterPie.Core.Game;
using HunterPie.Core.Plugins;
using HunterPie.Core.Settings;
public sealed class SamplePlugin : IPlugin {
    public string Name => "Sample";
    public string Description => "";
    public string Author => "Test";
    public Version Version => new Version(1,0);
    public ISettings Config => null;
    public IContext Context { get; set; }
    public void Initialize() {}
    public void OnLoad() {}
    public void OnUnload() {}
    public void OnEnable() {}
    public void OnDisable() {}
}
"""


def verify(src, binaries, work):
    prefix = 'HunterPie-1fa919b7706624dc1a956e9e6e113183b001ce1f/'
    files = [n for n in src.namelist() if n.endswith('.cs')]
    symbols = re.compile(rb'\b(?:IPlugin|PluginsPath|AssemblyLoadContext|LoadFromAssemblyPath)\b|Assembly\.Load\w*\(')
    matches = [(n[len(prefix):], i) for n in files for i, line in
               enumerate(src.read(n).splitlines(), 1) if symbols.search(line)]
    print('C# files:', len(files), 'plugin declarations and loading references:', matches)
    if sorted(matches) != [('HunterPie.Core/Client/ClientInfo.cs', 23), ('HunterPie.Core/Plugins/IPlugin.cs', 7)]:
        raise ValueError('Review plugin declarations and loading references')
    app = work / 'app'
    modules = app / 'Modules'
    modules.mkdir(parents=True)
    for name in ['HunterPie.Core.dll', 'HunterPie.DI.dll', 'Newtonsoft.Json.dll']:
        (app / name).write_bytes(binaries.read(name))
    (work / 'DependencyProvider.cs').write_bytes(src.read(prefix + 'HunterPie/DI/DependencyProvider.cs'))
    (work / 'Check.cs').write_text(host)
    (work / 'SampleModule.cs').write_text(module)
    (work / 'SamplePlugin.cs').write_text(plugin)
    compiler, refs = sdk_paths()
    command = ['dotnet', compiler, '-nologo', '-noconfig', '-nostdlib',
               *['-r:' + str(f) for f in refs + sorted(app.glob('*.dll'))]]
    attempt = run(*command, '-target:library', 'SamplePlugin.cs', cwd=work, check=False)
    print('Third-party IPlugin compilation:', attempt.returncode, attempt.stdout.strip())
    if not attempt.returncode or set(re.findall(r'CS\d+', attempt.stdout)) != {'CS9044'} or 'IPlugin.Context' not in attempt.stdout:
        raise RuntimeError('Unexpected IPlugin compilation result. Review the public API.')
    run(*command, '-target:library', 'SampleModule.cs', cwd=work)
    run(*command, '-target:exe', '-out:app/Check.dll', 'Check.cs', 'DependencyProvider.cs', cwd=work)
    (app / 'Check.runtimeconfig.json').write_text(json.dumps({'runtimeOptions': {
        'tfm': 'net10.0', 'framework': {'name': 'Microsoft.NETCore.App', 'version': '10.0.0'}
    }}))
    # Fresh processes isolate the provider's static Lazy cache.
    package = work / 'SampleModule.dll'
    for label, folder, preload in [('root', app, False), ('Modules', modules, False),
                                  ('positive control', modules, True)]:
        placed = folder / package.name
        placed.write_bytes(package.read_bytes())
        args = [placed] if preload else []
        output = run('dotnet', 'Check.dll', *args, cwd=app).stdout.splitlines()
        placed.unlink()
        count = output.count('sample-registered')
        print(label, 'registrations:', count)
        if count != int(preload) or 'discovery-complete' not in output:
            raise RuntimeError('Discovery result changed. Review the release.')


if __name__ == '__main__':
    source, release, scratch = (Path(s).resolve() for s in sys.argv[1:])
    with checked(source, '958f1d339644f6f4773b074bab70a719344baa1e5968b82651bd88f3f8c4073f') as src, \
         checked(release, 'e538be92660db10ecd484bf8650fbe398e00c0dcbbb04c7d7b0346cdaf527fca') as binaries, \
         TemporaryDirectory(dir=scratch, prefix='hunterpie-discovery-') as folder:
        verify(src, binaries, Path(folder))
