"""Use only on a fresh HunterPie 1fa919b source tree, never on an installed game."""
from pathlib import Path
import hashlib,sys,shutil
root=Path(sys.argv[1])
controller=root/'HunterPie.UI/Overlay/Widgets/Damage/Controllers/DamageMeterControllerV2.cs'
monster=root/'HunterPie.Integrations/Datasources/MonsterHunterWilds/Entity/Enemy/MHWildsMonster.cs'
info=root/'HunterPie.Integrations/Datasources/MonsterHunterWilds/Definitions/Quest/MHWildsCurrentQuestInformation.cs'
dest=controller.with_name('Riftbound.cs')
def checked(p,sha):
 s=p.read_text(encoding='utf-8-sig')
 if hashlib.sha256(s.encode()).hexdigest()!=sha:raise SystemExit('源码不匹配，已停止。请使用 HunterPie 1fa919b 的干净副本。')
 return s
def before(s,at,content):
 if s.count(at)!=1:raise ValueError(at)
 return s.replace(at,content+'\n'+at)
def hook(s,at,content):
 tag=at+'\n    {'
 if s.count(tag)!=1:raise ValueError(at)
 return s.replace(tag,tag+'\n'+content)
if dest.exists():raise SystemExit('已有同步组件，停止以避免覆盖。')
c=checked(controller,'988da119de0ccff0de6906f5ea8ec9ad9ada767eeb51f7c052826aa900019f01')
m=checked(monster,'0b3add791701d6560bbe06a1be621a9eda9dec592f8dd960990650cd53a3292a')
q=checked(info,'fed06efca2bbded84b1ea3d1d3e85102970781460c4bb813e1763c0126539448')
# GetQuestAsync can emit its only end event as soon as FailureState changes.
# Honour the explicit result if present. Never infer failure from a missing quest.
q=hook(q,'    public QuestStatus ToQuestStatus()',"""        // RIFTBOUND: time up, wipe or killed capture target before SuccessState updates.
        if (SuccessState == 0 && FailureState is 1 or 2 or 3)
            return QuestStatus.Fail;
""")
m=before(m,'    private int _targetKey;',"""    public bool RiftTarget => _targetKeyManager.IsQuestTarget(_targetKey);
    public string RiftName => _nameService.GetName(Id, VariantType.Normal).Trim();
""")
# Leave HunterPie's row and chart visibility controlled by its own settings.
c=before(c,'    private readonly IContext _context;','    private readonly Riftbound _rift = new();')
c=hook(c,'    public void UnhookEvents()','        _rift.Cancel();')
c=hook(c,'    private void OnQuestStart(object? sender, IQuest e)','        _rift.Start(_context, e);')
c=hook(c,'    private void OnQuestEnd(object? sender, QuestEndEventArgs e)',"""        var local = _members.FirstOrDefault(pair => pair.Key.IsMyself && pair.Key.Type == MemberType.Player);
        var meter = local.Value?.ViewModel;
        _rift.Finish(e, meter?.Damage, meter?.DPS);
""")
shutil.copyfile(Path(__file__).with_name('Riftbound.cs'),dest)
controller.write_text(c,encoding='utf-8-sig')
monster.write_text(m,encoding='utf-8-sig')
info.write_text(q,encoding='utf-8-sig')
print('Patched',controller,monster,info,dest,sep='\n')
