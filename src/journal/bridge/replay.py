"""Compile the adapter against synthetic events with an in-memory transport."""
from pathlib import Path
import sys,subprocess,json,shutil
d=Path(sys.argv[1])
d.mkdir(parents=True,exist_ok=True)
# Optional file of ids from the release's AbnormalityRepository. No game needed.
ids=Path(sys.argv[2]).read_text().splitlines() if len(sys.argv)>2 else ["Skills_Skills.111","Skills_Skills.115"]
assert len(ids)==len(set(ids)) and "Skills_Skills.111" in ids and "Skills_Skills.115" in ids
(d/'Input.cs').write_text('class Input { public static string[] Ids = new string[]{'+','.join(json.dumps(s) for s in ids)+'}; }')
settle=''
if len(sys.argv)>3:
 hp=Path(sys.argv[3])
 root=hp/'HunterPie.Integrations/Datasources/MonsterHunterWilds/Definitions'
 for rel in ['Quest/MHWildsCurrentQuestInformation.cs','Crypto/MHWildsEncryptedInteger.cs']:
  shutil.copyfile(root/rel,d/Path(rel).name)
 controller=(hp/'HunterPie.UI/Overlay/Widgets/Damage/Controllers/DamageMeterControllerV2.cs').read_text(encoding='utf-8-sig')
 # Both initial visibility and live toggles must still follow the upstream setting.
 assert 'bool isVisible = !_config.ShowOnlySelf || member.IsMyself;' in controller
 assert 'bool shouldHideOthers = _config.ShowOnlySelf.Value;' in controller
 assert 'it.ViewModel.IsVisible = it.ViewModel.IsUser || !shouldHideOthers;' in controller
 assert 'it.Plots.Visibility = it.ViewModel.IsVisible' in controller
 assert 'HideOtherHunters' not in controller
 # Run the actual settlement hook, stopping before WPF clears the meter.
 start=controller.index('    private void OnQuestEnd(object? sender, QuestEndEventArgs e)')
 begin=controller.index('{',start)+1
 settle=controller[begin:controller.index('_viewModel.UIThread.BeginInvoke',begin)].strip()
 assert settle.count('_rift.Finish(')==1
code=Path(__file__).with_name('Riftbound.cs').read_text()
# Leave every event, lifetime and payload branch intact. Replace only I/O.
a=code.index('    private static string? ReadSession')
b=code.index('    public void Start',a)
code=code[:a]+'    private static string? ReadSession() => "test";\n'+code[b:]
code=code[:code.index('    private static async Task Submit')]+"""
    public static List<string> Messages=new();
    private static Task Submit(string key,string message) { Messages.Add(message); return Task.CompletedTask; }
}
"""
(d/'Riftbound.cs').write_text(code)
(d/'Test.csproj').write_text('<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net10.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><NoWarn>0067</NoWarn></PropertyGroup></Project>')
(d/'Replay.cs').write_text("""using HunterPie.Core.Game;
using HunterPie.Core.Game.Entity.Game.Quest;
using HunterPie.Core.Game.Entity.Player;
using HunterPie.Core.Game.Entity.Enemy;
using HunterPie.Core.Game.Events;
using HunterPie.Integrations.Datasources.MonsterHunterWilds.Entity.Enemy;
using HunterPie.Integrations.Datasources.MonsterHunterWilds.Entity.Game;
using HunterPie.UI.Overlay.Widgets.Damage.Controllers;
using System.Text.Json;
namespace HunterPie.Core.Game {
 public class IContext { public MHWildsGame Game=new(); }
}
namespace HunterPie.Core.Game.Entity.Game.Quest {
 public enum QuestStatus { None,InProgress,Success,Fail,Quit }
 public enum QuestType { Hunt,Delivery }
 public class IQuest { public QuestType Type=QuestType.Hunt; }
}
namespace HunterPie.Core.Game.Entity.Player {
 public record IAbnormality(string Id);
 public record Arm(int Id);
 public class Player {
  public Arm Weapon=new(11);
  public List<IAbnormality> Abnormalities=new();
  public event EventHandler<WeaponChangeEventArgs> OnWeaponChange;
  public event EventHandler<IAbnormality> OnAbnormalityStart, OnAbnormalityEnd;
  public void Swap()=>OnWeaponChange?.Invoke(this,new(new(3)));
  public void On(string id)=>OnAbnormalityStart?.Invoke(this,new(id));
  public void Off(string id)=>OnAbnormalityEnd?.Invoke(this,new(id));
 }
}
namespace HunterPie.Core.Game.Entity.Enemy {
 [Flags] public enum VariantType { Normal=1,Frenzy=2,Tempered=4,ArchTempered=8 }
 public class IMonster {
  public bool IsEnraged=false;
  public event EventHandler<EventArgs> OnDeath,OnCapture,OnEnrageStateChange;
  public void Defeat()=>OnDeath?.Invoke(this,EventArgs.Empty);
 }
}
namespace HunterPie.Core.Game.Events {
 public record WeaponChangeEventArgs(Arm NewWeapon);
 public record QuestEndEventArgs(IQuest Quest,QuestStatus Status, TimeSpan TimeElapsed);
}
namespace HunterPie.Integrations.Datasources.MonsterHunterWilds.Entity.Enemy {
 public class MHWildsMonster:IMonster {
  public bool RiftTarget=true; public VariantType Variant=VariantType.Normal|VariantType.ArchTempered;
  public string RiftName="Arkveld"; public int Id=27;
 }
}
namespace HunterPie.Integrations.Datasources.MonsterHunterWilds.Entity.Game {
 public class MHWildsGame {
  public float TimeElapsed;
  public Player Player=new();
  public List<IMonster> Monsters=new(){new MHWildsMonster(),new MHWildsMonster{RiftTarget=false}};
  public event EventHandler<IMonster> OnMonsterSpawn;
 }
}
public class Replay {
 static void Check(bool v){if(!v)throw new Exception("Unexpected transmission");}
#if REAL_STATUS
 enum MemberType { Player,Companion,Pet }
 record Member(bool IsMyself,MemberType Type);
 record Meter(int Damage,double DPS);
 record Entry(Meter ViewModel);
 static void SettleParty(Riftbound _rift,QuestEndEventArgs e,bool withSelf){
  var _members=new List<KeyValuePair<Member,Entry>>{
    new(new Member(false,MemberType.Player),new Entry(new Meter(88888,888.8))),
    new(new Member(false,MemberType.Companion),new Entry(new Meter(77777,777.7))),
    new(new Member(true,MemberType.Pet),new Entry(new Meter(66666,666.6)))
  };
  if(withSelf)_members.Add(new(new Member(true,MemberType.Player),new Entry(new Meter(12345,205.75))));
  // SETTLEMENT_HOOK
 }
#endif
 public static void Main(){
  var r=new Riftbound(); var ctx=new IContext();var game=ctx.Game;var p=game.Player;
  Check(Riftbound.Tier(VariantType.Normal|VariantType.Tempered)=="历战");
  Check(Riftbound.Tier(VariantType.Normal|VariantType.Frenzy)=="狂龙");
  Check(Riftbound.Tier(VariantType.Normal)=="普通");
  Check(Riftbound.Tier(0)=="未知");
  foreach(var status in new[]{QuestStatus.Success,QuestStatus.Fail,QuestStatus.Quit}){
   var q=new IQuest();int before=Riftbound.Messages.Count;
   game.TimeElapsed=0;r.Start(ctx,q);game.TimeElapsed=6;
   foreach(string id in Input.Ids) p.On(id);
   p.On("Consumables.10");p.On("Songs_Skills.115");
   game.TimeElapsed=36;
   foreach(string id in Input.Ids) if(id!="Skills_Skills.115") p.Off(id);
   game.TimeElapsed=44;p.Swap();game.TimeElapsed=60;
   if(status==QuestStatus.Success) game.Monsters[0].Defeat();
   Check(Riftbound.Messages.Count==before);
   var end=new QuestEndEventArgs(q,status,TimeSpan.FromSeconds(60));
   r.Finish(end,12000,208.4); r.Finish(end,12000,208.4);
   Check(Riftbound.Messages.Count==before+1);
   using var json=JsonDocument.Parse(Riftbound.Messages.Last());var o=json.RootElement;
   {
     Check(o.GetProperty("dps").GetDouble()==208.4 && o.GetProperty("weapons").GetArrayLength()==2);
     Check(o.GetProperty("targets").GetArrayLength()==1 && o.GetProperty("targets")[0].GetString()=="锁刃龙 / 历战王");
     Check(o.GetProperty("states").GetProperty("counter")[0][1].GetInt32()==36000);
     Check(o.GetProperty("states").GetProperty("burst")[0][1].GetInt32()==60000);
     Check(o.GetProperty("states").EnumerateObject().Count()==Input.Ids.Length);
     Console.WriteLine("Matched "+Input.Ids.Length+" skill states");
     string result=status==QuestStatus.Success?"success":status==QuestStatus.Fail?"failed":"abandoned";
     Check(o.GetProperty("result").GetString()==result);
     File.WriteAllText(Path.Combine(AppContext.BaseDirectory,status==QuestStatus.Success?"result.json":result+".json"),Riftbound.Messages.Last());
   }
   Console.WriteLine(status+"  during=0  after=1  duplicate=0");
  }
  var empty=new IQuest();game.Monsters.Clear();game.TimeElapsed=0;r.Start(ctx,empty);
  r.Finish(new(empty,QuestStatus.Fail,TimeSpan.Zero),null,double.NaN);
  using var partial=JsonDocument.Parse(Riftbound.Messages.Last());var x=partial.RootElement;
  Check(x.GetProperty("result").GetString()=="failed" && x.GetProperty("targets").GetArrayLength()==0);
  foreach(string key in new[]{"dps","total","duration"}) Check(x.GetProperty(key).ValueKind==JsonValueKind.Null);
#if REAL_STATUS
  foreach(float timer in new[]{0f,60000f}){
   foreach(var (success,failure,expected) in new[]{
     (0,1,"failed"),(0,2,"failed"),(0,3,"failed"),(3,0,"failed"),(4,2,"failed"),
     (1,0,"abandoned"),(2,0,"success"),(2,2,"success"),(1,2,"abandoned"),(0,0,""),(0,9,"")}){
    var raw=new HunterPie.Integrations.Datasources.MonsterHunterWilds.Definitions.Quest.MHWildsCurrentQuestInformation{
     SuccessState=success,FailureState=failure,Timer=timer};
    var q=new IQuest();var status=raw.ToQuestStatus();int before=Riftbound.Messages.Count;
    game.Monsters.Clear();game.Monsters.Add(new MHWildsMonster());r.Start(ctx,q);
    var end=new QuestEndEventArgs(q,status,TimeSpan.FromSeconds(60));
    r.Finish(end,11000,180);r.Finish(end,11000,180);
    Check(Riftbound.Messages.Count==before+(expected==""?0:1));
    if(expected!=""){
     using var json=JsonDocument.Parse(Riftbound.Messages.Last());
     Check(json.RootElement.GetProperty("result").GetString()==expected);
    }
   }
  }
  Console.WriteLine("Passed 22 raw HunterPie status combinations");
  foreach(bool withSelf in new[]{true,false}){
   foreach(var status in new[]{QuestStatus.Success,QuestStatus.Fail,QuestStatus.Quit}){
    var q=new IQuest();int before=Riftbound.Messages.Count;
    game.Monsters.Clear();game.Monsters.Add(new MHWildsMonster());r.Start(ctx,q);
    var end=new QuestEndEventArgs(q,status,TimeSpan.FromSeconds(60));
    SettleParty(r,end,withSelf);SettleParty(r,end,withSelf);
    if(!withSelf&&status==QuestStatus.Success){
     Check(Riftbound.Messages.Count==before);
     continue;
    }
    Check(Riftbound.Messages.Count==before+1);
    using var json=JsonDocument.Parse(Riftbound.Messages.Last());
    var total=json.RootElement.GetProperty("total");var dps=json.RootElement.GetProperty("dps");
    if(withSelf)Check(total.GetInt32()==12345&&dps.GetDouble()==205.75);
    else Check(total.ValueKind==JsonValueKind.Null&&dps.ValueKind==JsonValueKind.Null);
   }
  }
  Console.WriteLine("Passed party selection: teammate first, NPC/pet excluded, no fallback without self");
#endif
 }
}
""".replace('// SETTLEMENT_HOOK',settle))
args=['dotnet','run','--project',str(d/'Test.csproj'),'-p:UseSharedCompilation=false','-p:NuGetAudit=false']
if len(sys.argv)>3:args.append('-p:DefineConstants=REAL_STATUS')
subprocess.run(args,check=True)
