"""Run once with an existing .NET 10 SDK, HunterPie v2.14.0.475 ZIP and scratch directory."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import hashlib
import shutil
import subprocess
import sys

fixture = r'''
using System.Text.Json.Nodes;
using HunterPie.Core.Client.Configuration.Enums;
using HunterPie.Core.Client.Configuration.Overlay;
using HunterPie.Core.Json;
using Riftbound;

static void Check(bool value) { if (!value) throw new Exception("Preference check failed"); }
var original = Directory.CreateDirectory("original").FullName;
var copy = Directory.CreateDirectory("copy").FullName;
var cfg = Path.Combine(copy,"config.json");
var acct = Path.Combine(copy,"internal","account_config.json");
var source = Path.Combine(original,"config.json");
var sample = """
    {"Version":4,"Client":{"EnableAutoUpdate":true,"SupporterSecretToken":"secret","Themes":["secret"],
      "Language":"en-us.xml","EnableSeamlessStartup":true},"Overlay":{"ToggleDesignMode":"secret","HideWhenUnfocus":true},
     "Wilds":{"Overlay":{"$type":"secret","DamageMeterWidget":{"ShowOnlySelf":true,"Initialize":false,"Enabled":false,
       "ShouldBlurNames":true,"DpsCalculationStrategy":2,"PlotLineSmoothing":144,"Scale":1.7,"Opacity":0.55,
       "Position":{"X":-300,"Y":241,"Other":"secret"},"PlayerSelf":{"Value":"#AABBCCDD","Other":"secret"}},
       "BossesWidget":{"Position":{"X":12,"Y":19},"IsHealthBarEnabled":false,"Orientation":"Vertical"}}}}
    """;
File.WriteAllText(source,sample);
Preferences.Prepare(original,copy);
Check((string?)JsonNode.Parse(File.ReadAllText(cfg))!["Client"]!["Language"]=="zh-cn.xml");
File.Delete(cfg);
File.WriteAllText(Path.Combine(original,"HunterPie.exe"),"inert test marker");
Preferences.Prepare(original,copy);
Check(File.ReadAllText(source)==sample && !Directory.Exists(Path.Combine(original,"internal")));
var text=File.ReadAllText(cfg);
Check(!text.Contains("secret") && !text.Contains("EnableSeamlessStartup") && !text.Contains("PlotLineSmoothing"));
var config=JsonNode.Parse(text)!;
Check((string?)config["Client"]!["Language"]=="en-us.xml" && !(bool)config["Client"]!["EnableAutoUpdate"]!);
Check((bool)config["Overlay"]!["HideWhenUnfocus"]!);
var privacy=JsonNode.Parse(File.ReadAllText(acct))!;
Check(!(bool)privacy["IsHuntUploadEnabled"]! && !(bool)privacy["IsBackupEnabled"]!);
var overlay=config["Wilds"]!["Overlay"]!;
var panel=overlay["DamageMeterWidget"]!;
var meter=new DamageMeterWidgetConfig();
JsonProvider.Populate(panel.ToJsonString(),meter);
Check(meter.Initialize.Value && !meter.Enabled.Value && meter.ShowOnlySelf.Value && meter.ShouldBlurNames.Value);
Check(meter.DpsCalculationStrategy.Value==DPSCalculationStrategy.RelativeToFirstHit);
Check(meter.Scale.Current==1.7 && meter.Opacity.Current==0.55 && meter.Position.X==-300 && meter.Position.Y==241);
Check(meter.PlayerSelf.Value=="#AABBCCDD");
Check(!(bool)overlay["BossesWidget"]!["IsHealthBarEnabled"]!);
panel["ShowOnlySelf"]=false;
panel["Initialize"]=false;
panel["Position"]!["X"]=590;
config["Client"]!["EnableAutoUpdate"]=true;
File.WriteAllText(cfg,config.ToJsonString());
File.WriteAllText(acct,"""{"IsBackupEnabled":true,"IsHuntUploadEnabled":true}""");
Preferences.Prepare(original,copy);
var next=JsonNode.Parse(File.ReadAllText(cfg))!;
var p=next["Wilds"]!["Overlay"]!["DamageMeterWidget"]!;
Check(!(bool)p["ShowOnlySelf"]! && (bool)p["Initialize"]! && (int)p["Position"]!["X"]! ==590);
Check(!(bool)next["Client"]!["EnableAutoUpdate"]! && !File.ReadAllText(acct).Contains("true"));
File.WriteAllText(cfg,"invalid");
try { Preferences.Prepare(original,copy); throw new Exception("damaged copy"); } catch (InvalidDataException) { }
Check(File.ReadAllText(cfg)=="invalid");
try { Preferences.Prepare(original,original); throw new Exception("same folder"); } catch (IOException) { }
Check(File.ReadAllText(source)==sample);
foreach(string bad in new[]{"invalid","""{"Version":4,"Client":{"Language":"../../secret.xml"}}""","""{"Version":4,"Wilds":2}"""}){
    File.WriteAllText(source,bad);
    File.Delete(cfg);
    Preferences.Prepare(original,copy);
    var safe=JsonNode.Parse(File.ReadAllText(cfg))!;
    Check((string?)safe["Client"]!["Language"]=="zh-cn.xml");
    Check(!(bool)safe["Wilds"]!["Overlay"]!["DamageMeterWidget"]!["ShowOnlySelf"]!);
}
File.Delete(source);
File.Delete(cfg);
Preferences.Prepare(original,copy);
Check(File.Exists(cfg) && !File.Exists(source));
Console.WriteLine("PASS 2.14 meter, display settings, privacy, re-launch, original isolation, corrupt and missing configs");
'''

release, scratch = map(Path, sys.argv[1:])
assert hashlib.sha256(release.read_bytes()).hexdigest() == 'e538be92660db10ecd484bf8650fbe398e00c0dcbbb04c7d7b0346cdaf527fca'
with TemporaryDirectory(dir=scratch, prefix='preferences-check-') as folder:
    work = Path(folder)
    shutil.copyfile(Path(__file__).with_name('Preferences.cs'), work/'Preferences.cs')
    with ZipFile(release) as z:
        for name in ['HunterPie.Core.dll','HunterPie.DI.dll','Newtonsoft.Json.dll']:
            (work/name).write_bytes(z.read(name))
    (work/'Program.cs').write_text(fixture)
    (work/'Check.csproj').write_text('''<Project Sdk="Microsoft.NET.Sdk">
<PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework>
<ImplicitUsings>enable</ImplicitUsings><Nullable>enable</Nullable></PropertyGroup>
<ItemGroup><Reference Include="HunterPie.Core"/><Reference Include="HunterPie.DI"/>
<Reference Include="Newtonsoft.Json"/></ItemGroup></Project>''')
    subprocess.run(['dotnet','run','--project','Check.csproj','-p:NuGetAudit=false',
                    '-p:RestoreSources=' + str(work.resolve()),'-p:UseSharedCompilation=false'],cwd=work,check=True)
