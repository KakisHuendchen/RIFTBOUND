// SPDX-License-Identifier: GPL-3.0-or-later
// Compiled in HunterPie.UI. No process access or timer. Only Finish may submit.
#nullable enable
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using HunterPie.Core.Game;
using HunterPie.Core.Game.Entity.Enemy;
using HunterPie.Core.Game.Entity.Game.Quest;
using HunterPie.Core.Game.Entity.Party;
using HunterPie.Core.Game.Entity.Player;
using HunterPie.Core.Game.Enums;
using HunterPie.Core.Game.Events;
using HunterPie.Integrations.Datasources.MonsterHunterWilds.Entity.Enemy;
using HunterPie.Integrations.Datasources.MonsterHunterWilds.Entity.Game;

namespace HunterPie.UI.Overlay.Widgets.Damage.Controllers;

internal sealed class Riftbound
{
    private static readonly string Session = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "RIFTBOUND-Journal", "hunterpie-session.json");
    private static readonly HttpClient Client = new(new HttpClientHandler
    {
        AllowAutoRedirect = false, UseProxy = false, UseCookies = false
    }) { Timeout = TimeSpan.FromSeconds(4) };
    private readonly object gate = new();
    private IContext? context;
    private IQuest? quest;
    private string? token;
    private readonly HashSet<string> weapons = new();
    private readonly Dictionary<string,int> starts = new();
    private readonly Dictionary<string,List<int[]>> intervals = new();
    private readonly Dictionary<IMonster,string> targets = new();
    private readonly HashSet<IMonster> watched = new();
    private readonly HashSet<IMonster> completed = new();
    private DamageTrace? trace;
    // Only the local player's existing HunterPie counter is observed. The quest
    // clock and state intervals share the same origin. No sampling loop or I/O.
    private sealed class DamageTrace(IContext ctx, IPartyMember self) : IDisposable
    {
        // SmartEvent holds its own lock during callbacks. Never hook/unhook
        // events under this lock or acquire the outer quest lock from a callback.
        private readonly object sync = new();
        private readonly List<int> seconds = new();
        private int lastMs, total;
        private bool invalid;

        public void Attach()
        {
            ctx.Game.OnTimeElapsedChange += Clock;
            ctx.Game.Player.Party.OnMemberLeave += Leave;
            self.OnDamageDealt += Damage;
            lock (sync)
            {
                if (self.Damage != 0 || !Advance(ctx.Game.TimeElapsed) || lastMs >= 1000)
                    invalid = true;
            }
        }
        public void Dispose()
        {
            self.OnDamageDealt -= Damage;
            ctx.Game.Player.Party.OnMemberLeave -= Leave;
            ctx.Game.OnTimeElapsedChange -= Clock;
        }
        private void Leave(object? sender, IPartyMember member)
        {
            if (ReferenceEquals(member, self)) lock (sync) invalid = true;
        }
        private bool Advance(float elapsed)
        {
            if (invalid) return false;
            if (elapsed is >= 0 and <= 36000)
            {
                int ms = (int)Math.Round(elapsed * 1000.0);
                if (ms >= lastMs)
                {
                    lastMs = ms;
                    return true;
                }
            }
            invalid = true;
            return false;
        }
        private void Clock(object? sender, TimeElapsedChangeEventArgs e)
        {
            lock (sync)
            {
                if (e.IsTimerReset) invalid = true;
                else Advance(e.TimeElapsed);
            }
        }
        private void Damage(object? sender, IPartyMember member)
        {
            lock (sync)
            {
                if (!Advance(ctx.Game.TimeElapsed)) return;
                int next = member.Damage;
                if (!ReferenceEquals(member, self) || !member.IsMyself ||
                    member.Type != MemberType.Player || next < total)
                {
                    invalid = true;
                    return;
                }
                // (t-1s, t], with a possible hit at zero in the first bin.
                int i = Math.Max(0, lastMs - 1) / 1000;
                while (seconds.Count <= i) seconds.Add(0);
                seconds[i] += next - total;
                total = next;
            }
        }
        public int[]? Complete(int ms, int? reported)
        {
            lock (sync)
            {
                if (invalid || lastMs > ms || !self.IsMyself || self.Type != MemberType.Player ||
                    self.Damage != total || reported != total) return null;
                int[] bins = new int[(ms + 999) / 1000];
                seconds.CopyTo(bins);
                return bins;
            }
        }
    }
    private static readonly string[] WeaponNames = {
        "大剑","片手剑","双剑","太刀","大锤","狩猎笛","长枪","铳枪",
        "斩斧","盾斧","操虫棍","弓","重弩","轻弩"
    };
    // HunterPie Wilds species IDs. Normalize independently of the overlay language.
    private static readonly string[] Species = ("雌火龙 火龙 护火龙 铠龙 怪鸟 毒怪鸟 桃毛兽王 雪狮子王 海龙 影蜘蛛 黑蚀龙 千刃龙 巨戟龙 泡狐龙 护雷颚龙 护凶爪龙 辟兽 护辟兽 沙海龙 缠蛙 炎尾龙 刺花蜘蛛 沼喷龙 煌雷龙 波衣龙 狱焰蛸 赫猿兽 锁刃龙 护锁刃龙 风铗龙 冻峰龙 暗器蛸 白炽龙 木桩 游星欧米茄").Split(' ');
    // HunterPie prefixes the XML id with its group before raising the event.
    // Keep the short form for recordings that already removed the prefix.
    private static string? Skill(string id)
    {
        const string prefix = "Skills_";
        if (id.StartsWith(prefix, StringComparison.Ordinal)) id = id[prefix.Length..];
        return id switch
        {
            "Skills.111" => "counter", "Skills.116" => "evade",
            "Skills.64" => "latent", "Skills.115" => "burst",
            "Skills.18" => "polish", "Skills.29" => "guard",
            "Skills.30" => "draw", "Skills.114" => "coal", "Skills.117" => "ambush",
            "Skills.156" => "revolt", "Skills.164" => "absorb",
            "Skills.165" => "convert", "Skills.152" => "might",
            "Skills.168" => "vigor", "Skills.150" => "pulse",
            "Skills.184" => "protection", "Skills.159-1" => "cry1",
            "Skills.159-2" => "cry2", "Skills.67" => "leather",
            "Skills.154" => "cover", "Skills.213" => "fury",
            "Skills.230" => "stone", "Skills.234" => "darkside",
            _ => null
        };
    }
    internal static string Tier(VariantType flags)
    {
        if (flags.HasFlag(VariantType.ArchTempered)) return "历战王";
        if (flags.HasFlag(VariantType.Tempered)) return "历战";
        if (flags.HasFlag(VariantType.Frenzy)) return "狂龙";
        return flags == VariantType.Normal ? "普通" : "未知";
    }
    private int Now => Math.Max(0, (int)Math.Round((context?.Game.TimeElapsed ?? 0) * 1000.0));
    private void Weapon(int index)
    {
        if (index >= 0 && index < WeaponNames.Length) weapons.Add(WeaponNames[index]);
    }
    // HunterPie may invoke handlers while holding the event lock. Never wait on
    // our lifecycle lock from a callback while a quest is being detached.
    private void During(Action action)
    {
        if (!System.Threading.Monitor.TryEnter(gate)) return;
        try { if (context != null) action(); }
        finally { System.Threading.Monitor.Exit(gate); }
    }
    private void Change(object? sender, WeaponChangeEventArgs e)
    {
        During(() => Weapon((int)e.NewWeapon.Id));
    }
    private void Toggle(string? key, bool on, int now)
    {
        if (key == null || context == null) return;
        if (on) starts.TryAdd(key, now);
        else if (starts.Remove(key, out int start) && start < now)
        {
            if (!intervals.ContainsKey(key)) intervals[key] = new();
            intervals[key].Add(new[] {start, now});
        }
    }
    private void Activated(object? s, IAbnormality e) { During(() => Toggle(Skill(e.Id), true, Now)); }
    private void Ended(object? s, IAbnormality e) { During(() => Toggle(Skill(e.Id), false, Now)); }
    private void Identify(IMonster m)
    {
        if (m is not MHWildsMonster w || !w.RiftTarget || targets.ContainsKey(m)) return;
        string tier = Tier(w.Variant);
        string name = w.Id >= 0 && w.Id < Species.Length ? Species[w.Id] : w.RiftName;
        if (!System.Text.RegularExpressions.Regex.IsMatch(name, @"^[\p{L}\p{N}· -]{1,48}$"))
            name = "Monster " + w.Id;
        targets[m] = name + " / " + tier;
    }
    private void Observe(object? sender, IMonster m)
    {
        During(() =>
        {
            if (context == null || !watched.Add(m)) return;
            m.OnCapture += Complete;
            m.OnDeath += Complete;
            m.OnEnrageStateChange += Enrage;
            Identify(m);
            if (targets.ContainsKey(m) && m.IsEnraged) Toggle("rage", true, Now);
        });
    }
    private void Complete(object? s, EventArgs e)
    {
        if (s is IMonster m) During(() =>
        {
            Identify(m);
            if (targets.ContainsKey(m)) completed.Add(m);
        });
    }
    private void Enrage(object? s, EventArgs e)
    {
        if (s is IMonster m) During(() =>
        {
            Identify(m);
            if (targets.ContainsKey(m)) Toggle("rage", m.IsEnraged, Now);
        });
    }
    private static string? ReadSession()
    {
        if (!File.Exists(Session)) return null;
        using var doc = JsonDocument.Parse(File.ReadAllText(Session));
        if (doc.RootElement.GetProperty("port").GetInt32() != 48672) return null;
        var key = doc.RootElement.GetProperty("upload").GetString();
        return key != null && key.Length == 64 && key.All(Uri.IsHexDigit) ? key : null;
    }
    public void Start(IContext ctx, IQuest q)
    {
        lock (gate)
        {
            Cancel();
            try
            {
                if (ctx.Game is not MHWildsGame || (token = ReadSession()) == null) return;
                context = ctx;
                quest = q;
                var p = ctx.Game.Player;
                // Wilds refreshes its party before OnQuestStart. Missing or
                // ambiguous baselines must not prevent the usual summary.
                try
                {
                    var self = p.Party.Members.SingleOrDefault(m => m.IsMyself && m.Type == MemberType.Player);
                    if (self != null && self.Damage == 0 && ctx.Game.TimeElapsed is >= 0 and < 1)
                    {
                        trace = new DamageTrace(ctx, self);
                        trace.Attach();
                    }
                }
                catch (Exception) { trace?.Dispose(); trace = null; }
                Weapon((int)p.Weapon.Id);
                p.OnWeaponChange += Change;
                p.OnAbnormalityStart += Activated;
                p.OnAbnormalityEnd += Ended;
                foreach (var effect in p.Abnormalities) Activated(p,effect);
                ctx.Game.OnMonsterSpawn += Observe;
                foreach (var m in ctx.Game.Monsters) Observe(null,m);
            }
            catch (Exception) { Cancel(); }
        }
    }
    public void Cancel()
    {
        lock (gate)
        {
            trace?.Dispose();
            trace = null;
            if (context != null)
            {
                var p = context.Game.Player;
                p.OnWeaponChange -= Change;
                p.OnAbnormalityStart -= Activated;
                p.OnAbnormalityEnd -= Ended;
                context.Game.OnMonsterSpawn -= Observe;
                foreach (var m in watched)
                {
                    m.OnCapture -= Complete;
                    m.OnDeath -= Complete;
                    m.OnEnrageStateChange -= Enrage;
                }
            }
            context = null; quest = null; token = null;
            weapons.Clear(); starts.Clear(); intervals.Clear();
            targets.Clear(); watched.Clear(); completed.Clear();
        }
    }
    public void Finish(QuestEndEventArgs e, int? damage, double? dps)
    {
        lock (gate)
        {
            if (context == null || token == null || !ReferenceEquals(e.Quest, quest)) return;
            try
            {
                if (ReadSession() != token) return;
                string id = Guid.NewGuid().ToString("N");
                if (e.Status is not (QuestStatus.Success or QuestStatus.Fail or QuestStatus.Quit)) return;
                bool success = e.Status == QuestStatus.Success;
                string result = success ? "success" : e.Status == QuestStatus.Fail ? "failed" : "abandoned";
                string payload;
                try
                {
                    int ms = (int)Math.Round(e.TimeElapsed.TotalMilliseconds);
                    int? duration = ms is > 0 and <= 36000000 ? ms : null;
                    if (damage < 0) damage = null;
                    if (dps is not (>= 0 and <= int.MaxValue)) dps = null;
                    if (e.Quest.Type == QuestType.Delivery) return;
                    foreach (var m in watched) Identify(m);
                    // An unfinished hunt can still show its targets, but none count as kills.
                    var names = (success && completed.Count > 0 ? completed.Select(m=>targets[m]) : targets.Values.AsEnumerable()).ToArray();
                    if (success && (duration == null || damage == null || names.Length == 0)) return;
                    var states = new Dictionary<string,int[][]>();
                    if (duration != null)
                    {
                        foreach (var key in starts.Keys.ToArray()) Toggle(key,false,ms);
                        foreach (var (key,spans) in intervals)
                        {
                            if (key == "rage" && targets.Count != 1) continue;
                            var valid = spans.Where(p=>p[0]<ms).Select(p=>new[]{p[0],Math.Min(ms,p[1])}).ToArray();
                            if (valid.Length is > 0 and <= 3000) states[key] = valid;
                        }
                    }
                    var damage1s = success && duration.HasValue ? trace?.Complete(ms, damage) : null;
                    var at = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                    payload = damage1s == null
                        ? JsonSerializer.Serialize(new { v=2, id, result, source="hunterpie", at, duration,
                            weapons=weapons.ToArray(), targets=names, total=damage, dps, states })
                        : JsonSerializer.Serialize(new { v=3, id, result, source="hunterpie", at, duration,
                            weapons=weapons.ToArray(), targets=names, total=damage, dps, states, damage1s });
                }
                catch (Exception) when (!success)
                {
                    // If the game already discarded a detail, still signal the confirmed result.
                    payload = JsonSerializer.Serialize(new {id, result});
                }
                _ = Submit(token, payload);
            }
            catch (Exception) { /* Keep the overlay independent of local sync. */ }
            finally { Cancel(); }
        }
    }
    private static async Task Submit(string key,string message)
    {
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post,"http://127.0.0.1:48672/api/finish");
            request.Headers.Authorization = new("Bearer",key);
            request.Content = new StringContent(message,Encoding.UTF8,"application/json");
            using var response = await Client.SendAsync(request).ConfigureAwait(false);
            response.EnsureSuccessStatusCode();
        }
        catch (Exception) { System.Diagnostics.Trace.WriteLine("RIFTBOUND: local settlement was not delivered."); }
    }
}
