// SPDX-License-Identifier: GPL-3.0-or-later
// One request per settlement. Retry pending successes only on startup or another settlement.
// No timer, process watcher, dependency on a local listener, or HunterPie account access.
#nullable enable
using System;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace HunterPie.UI.Overlay.Widgets.Damage.Controllers;

internal sealed class Relay07
{
    private readonly string folder, site, relay;
    private readonly Func<byte[],byte[]> protect, unprotect;
    private readonly HttpClient http;
    private readonly SemaphoreSlim sending = new(1);
    private readonly object gate = new();
    private volatile string? token;
    private string? ticket, pendingToken;
    private bool needsPrompt;
    private volatile bool blocked;
    public string? Token => blocked ? null : token;
    public bool HasPair => token != null;
    public bool Blocked => blocked;
    public string Relay => relay;
    public string Site => site;
    public bool Ask => needsPrompt;
    public string Status { get; private set; } = "未配对";
    public Action? Expired;
    public int Pending => Directory.Exists(folder) ? Directory.EnumerateFiles(folder, "*.pending").Count() : 0;
    public int Rejected => Directory.Exists(folder) ? Directory.EnumerateFiles(folder, "*.rejected").Count() : 0;
    private string Auth => Path.Combine(folder, "writer.dat");
    private string Disabled => Path.Combine(folder, "paused");
    private string BlockedFile => Path.Combine(folder, "check-pair");
    private const string ReviewMessage = "授权未获确认，已暂停接收新战报。待发记录已保留，请检查网络和官网配对后重试。";
    private static string Secret() => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
    private static bool SecretIsValid(string s) => s.Length == 64 && s.All(c=>char.IsAsciiDigit(c)||c is >= 'a' and <= 'f');
    private static bool IsOrigin(string s, out bool test, bool prefix = false)
    {
        test = false;
        if (!Uri.TryCreate(s, UriKind.Absolute, out var u) || s != (prefix ? u.GetLeftPart(UriPartial.Path).TrimEnd('/') : u.GetLeftPart(UriPartial.Authority)) ||
            !u.AbsolutePath.All(c => char.IsAsciiLetterOrDigit(c) || c is '/' or '-' or '_' or '.') ||
            u.AbsolutePath.Contains("//") ||
            u.UserInfo.Length != 0 || u.Host.Length == 0) return false;
        test = u.Host == "127.0.0.1" && u.Scheme == "http";
        return u.Scheme == "https" || test;
    }

    internal Relay07(string site, string relay, string root, HttpClient http,
        Func<byte[],byte[]> seal, Func<byte[],byte[]> read)
    {
        if (!IsOrigin(site,out var local) || !IsOrigin(relay,out var test,true) || local != test ||
            (!local && site != "https://jolly-oasis-9ppt.here.now"))
            throw new InvalidDataException("未配置可信的官网与同步服务。");
        this.site = site;
        this.relay = relay;
        this.http = http;
        protect = seal;
        unprotect = read;
        // Never forward a previous installation's secrets or queued reports to a different origin.
        folder = Path.Combine(root, Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(site + "\n" + relay))));
        if (File.Exists(Disabled)) return;
        if (File.Exists(Auth))
        {
            string key = Encoding.UTF8.GetString(unprotect(File.ReadAllBytes(Auth)));
            if (!SecretIsValid(key)) throw new InvalidDataException("配对文件无效。");
            token = key;
            blocked = File.Exists(BlockedFile);
            Status = blocked ? ReviewMessage : "已配对";
        }
        else needsPrompt = true;
    }

    public string Link()
    {
        ticket = Secret();
        pendingToken = Secret();
        return site + "/?hunts#rbpair=" + ticket;
    }

    private void Write(string path, string text)
    {
        Directory.CreateDirectory(folder);
        var tmp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            byte[] data = protect(Encoding.UTF8.GetBytes(text));
            using (var f = new FileStream(tmp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                f.Write(data);
                f.Flush(flushToDisk:true);
            }
            File.Move(tmp,path,true);
        }
        finally { File.Delete(tmp); }
    }

    private async Task<HttpResponseMessage> Send(HttpMethod method, string path, string? bearer, string? json)
    {
        using var req = new HttpRequestMessage(method, relay + path);
        if (bearer != null) req.Headers.Authorization = new("Bearer", bearer);
        if (json != null) req.Content = new StringContent(json,Encoding.UTF8,"application/json");
        return await http.SendAsync(req).ConfigureAwait(false);
    }

    public async Task<bool> Pair(string code)
    {
        if (ticket == null || pendingToken == null || code.Length != 6 || !code.All(char.IsAsciiDigit) || token != null)
            return false;
        string writer = pendingToken;
        using var r = await Send(HttpMethod.Post,"/v1/claim",null,JsonSerializer.Serialize(new {ticket,code,writer}));
        if ((int)r.StatusCode != 200) return false;
        using var reply = JsonDocument.Parse(await r.Content.ReadAsByteArrayAsync());
        if (!reply.RootElement.GetProperty("ok").GetBoolean()) return false;
        lock (gate)
        {
            if (pendingToken != writer) return false;
            // Old queue files may survive a crash while unpairing. Never send them to a new pairing.
            RetireQueue();
            Write(Auth,writer);
            File.Delete(Disabled);
            File.Delete(BlockedFile);
            blocked = false;
            token = writer;
            ticket = pendingToken = null;
            needsPrompt = false;
            Status = "已配对";
        }
        return true;
    }

    // A recovered writer must never inherit a previous pairing's queue.
    // Keep old files DPAPI-protected and outside the active send directory.
    private void RetireQueue()
    {
        if (!Directory.Exists(folder)) return;
        string held = Path.Combine(folder,"held",Guid.NewGuid().ToString("N"));
        foreach (string p in Directory.GetFiles(folder).Where(p=>p.EndsWith(".pending") || p.EndsWith(".rejected")))
        {
            Directory.CreateDirectory(held);
            File.Move(p,Path.Combine(held,Path.GetFileName(p)));
        }
    }
    private void StopLocal()
    {
        Directory.CreateDirectory(folder);
        File.WriteAllText(Disabled, "");
        token = null;
        ticket = pendingToken = null;
        needsPrompt = blocked = false;
        Status = "已在本机停用";
        File.Delete(Auth);
        File.Delete(BlockedFile);
        RetireQueue();
    }

    public async Task<bool> Pause()
    {
        string? old;
        lock (gate) { old = token; StopLocal(); }
        if (old == null) return true;
        using var r = await Send(HttpMethod.Delete,"/v1/pair",old,null).ConfigureAwait(false);
        if ((int)r.StatusCode is not (200 or 401)) return false;
        using var reply=JsonDocument.Parse(await r.Content.ReadAsByteArrayAsync().ConfigureAwait(false));
        return reply.RootElement.GetProperty("ok").GetBoolean() == r.IsSuccessStatusCode;
    }

    // Encrypt and persist a successful hunt before returning from the finish callback.
    // Temporary results are deliberately never put on disk.
    public Task Finish(string expected, string payload)
    {
        try
        {
            lock (gate)
            {
                if (Token != expected) return Task.CompletedTask;
                using var doc = JsonDocument.Parse(payload);
                string? result = doc.RootElement.GetProperty("result").GetString();
                var temp = result is "failed" or "abandoned";
                if (!temp)
                {
                    if (result != "success") return Task.CompletedTask;
                    var id = doc.RootElement.GetProperty("id").GetString();
                    if (!Guid.TryParseExact(id, "N", out _)) return Task.CompletedTask;
                    Write(Path.Combine(folder,DateTime.UtcNow.Ticks.ToString("D19") + "-" + id + ".pending"),payload);
                }
                return Drain(expected,temp ? payload : null);
            }
        }
        catch { Status = "本机写入失败，请检查磁盘与权限"; return Task.CompletedTask; }
    }

    public Task Resume() => Token is string key ? Drain(key, null) : Task.CompletedTask;

    public Task Retry()
    {
        lock (gate)
        {
            if (token == null) return Task.CompletedTask;
            File.Delete(BlockedFile);
            blocked = false;
            Status = "已恢复接收，等待下一次结算";
            return Drain(token, null);
        }
    }

    private static void Isolate(string path)
    {
        File.Move(path,path+"."+Guid.NewGuid().ToString("N")+".rejected");
    }

    private string ReadReport(string path)
    {
        var json=Encoding.UTF8.GetString(unprotect(File.ReadAllBytes(path)));
        using var doc=JsonDocument.Parse(json);
        var obj=doc.RootElement;
        if (obj.ValueKind!=JsonValueKind.Object ||
            !obj.TryGetProperty("result",out var result) || result.ValueKind!=JsonValueKind.String || !result.ValueEquals("success") ||
            !obj.TryGetProperty("id",out var id) || id.ValueKind!=JsonValueKind.String ||
            !Guid.TryParseExact(id.GetString(),"N",out _) ||
            !path.EndsWith("-"+id.GetString()+".pending",StringComparison.Ordinal))
            throw new InvalidDataException("待发文件内容异常");
        return json;
    }

    private async Task Drain(string expected, string? temp)
    {
        await sending.WaitAsync().ConfigureAwait(false);
        try
        {
            if (expected != Token) return;
            foreach (var path in Directory.GetFiles(folder, "*.pending").OrderBy(s=>s,StringComparer.Ordinal))
            {
                if (expected != Token) return;
                string payload;
                try { payload=ReadReport(path); }
                catch (Exception e) when (e is CryptographicException or JsonException or InvalidDataException)
                {
                    // A DPAPI outage affects every file. Verify a known good
                    // secret before isolating an individual unreadable report.
                    if (e is CryptographicException &&
                        Encoding.UTF8.GetString(unprotect(File.ReadAllBytes(Auth))) != expected) throw;
                    if (expected != Token) return;
                    Isolate(path);
                    Status = "异常战报已加密隔离，其他战报继续传送";
                    continue;
                }
                if (!await Forward(expected,payload,path).ConfigureAwait(false)) return;
                if (!File.Exists(path)) continue;
                File.Delete(path);
            }
            if (temp != null && expected == Token) await Forward(expected,temp).ConfigureAwait(false);
        }
        catch { if (expected == token) Status = "传送中断，未送达的成功战报会在下场或下次启动时重试"; }
        finally { sending.Release(); }
    }

    private async Task<bool> Forward(string key, string message, string? path=null)
    {
        if (token != key) return false;
        using var r = await Send(HttpMethod.Post,"/v1/finish",key,message).ConfigureAwait(false);
        if (token != key) return false;
        if (r.IsSuccessStatusCode)
        {
            using var body = JsonDocument.Parse(await r.Content.ReadAsByteArrayAsync().ConfigureAwait(false));
            if (!body.RootElement.GetProperty("ok").GetBoolean()) return false;
            Status = "上场战报已送达";
            return true;
        }
        // A malformed or oversized report must not block every subsequent hunt.
        if (path != null && (int)r.StatusCode is 400 or 413 or 422)
        {
            Isolate(path);
            Status = "存在未能发送的战报，已隔离";
            return true;
        }
        if ((int)r.StatusCode is 401 or 403)
        {
            lock (gate)
            {
                if (token != key) return false;
                // An expired writer and a gateway refusal can look identical.
                // Neither is permission to delete an offline queue.
                blocked = true;
                Status = ReviewMessage;
                File.WriteAllText(BlockedFile,"");
            }
            Expired?.Invoke();
        }
        else Status = "服务器未接收（" + (int)r.StatusCode + "），成功战报保留在本机";
        return false;
    }
}
