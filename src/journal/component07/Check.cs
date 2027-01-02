// SPDX-License-Identifier: GPL-3.0-or-later
using HunterPie.UI.Overlay.Widgets.Damage.Controllers;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;

static void Check(bool valid) { if (!valid) throw new InvalidOperationException("Assertion failed"); }
string site=args[0], root=args[1];
var handler = new Network();
using var api = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(5) };
// The test reads only the first event of each endless SSE response.
using var browser = new HttpClient(new SocketsHttpHandler{MaxResponseDrainSize=0,UseProxy=false}) { Timeout = TimeSpan.FromSeconds(5) };
string reader = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
string id() => Guid.NewGuid().ToString("N");
Relay07 New(string? remote=null, string? web=null) => new(web??site,remote??site,root,api,x=>x,x=>x);
Relay07 client = New();
Check(client.Ask && client.Token==null);
_ = New("https://host.example/riftbound-sync", "https://jolly-oasis-9ppt.here.now");
foreach(string invalid in new[] { "http://remote.example","https://x/?foo=1","https://a.b#x","file:///tmp","https://a@b" })
{
    try { _=New(invalid,"https://jolly-oasis-9ppt.here.now"); Check(false); }
    catch(InvalidDataException) { }
}
string url = client.Link(), ticket = url.Split('=')[1];
Check(url==site+"/?hunts#rbpair="+ticket && ticket.Length==64);
var pair = await browser.PostAsJsonAsync(site+"/v1/pair",new { ticket,reader });
var code = (await pair.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString()!;
Check(!await client.Pair(code=="123456"?"654321":"123456"));
Check(await client.Pair(code));
string token=client.Token!;
Check(token!=ticket && token!=reader && token.Length==64);
var newEndpoint=New(site+"/other");
Check(newEndpoint.Token==null && newEndpoint.Ask);
browser.DefaultRequestHeaders.Authorization = new("Bearer",reader);
async Task<JsonElement[]> Snapshot()
{
    using var response = await browser.GetAsync(site+"/v1/events",HttpCompletionOption.ResponseHeadersRead);
    response.EnsureSuccessStatusCode();
    using var stream = new StreamReader(await response.Content.ReadAsStreamAsync());
    Check((await stream.ReadLineAsync())=="event: records");
    using var message = JsonDocument.Parse((await stream.ReadLineAsync())![6..]);
    return message.RootElement.GetProperty("items").EnumerateArray().Select(e=>e.Clone()).ToArray();
}
async Task Ack(string id)
{
    var response=await browser.PostAsJsonAsync(site+"/v1/ack",new {ids=new[] {id}});
    response.EnsureSuccessStatusCode();
}
string success(string tag) => JsonSerializer.Serialize(new {
    id=tag,source="hunterpie",result="success",v=2,
    at=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),duration=555000,
    weapons=new[]{"弓"},targets=new[]{"锁刃龙 / 历战王"},total=104118,dps=187.6,
    states=new {counter=new[]{new[]{123,54321}}}
});
int before=handler.Calls;
client=New();
await client.Resume();
Check(handler.Calls==before && !client.Ask && client.Token==token);
handler.Outage=true;
string first=id();
await client.Finish(token,success(first));
Check(client.Pending==1 && handler.Calls==before+1);
handler.Outage=false;
client=New();
await client.Resume();
Check(client.Pending==0);
var records=await Snapshot();
Check(records.Length==1 && records[0].GetProperty("id").GetString()==first);
await Ack(first);
Check((await Snapshot()).Length==0);
var curveId=id();
await client.Finish(token, JsonSerializer.Serialize(new {
    id=curveId, source="hunterpie", result="success", v=3,
    at=DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(), duration=5150,
    weapons=new[]{"弓"}, targets=new[]{"锁刃龙 / 历战王"}, total=240, dps=46.6,
    states=new {}, damage1s=new[]{100,73,29,0,0,38}
}));
var curve=(await Snapshot()).Single();
Check(curve.GetProperty("id").GetString()==curveId &&
    curve.GetProperty("damage1s").EnumerateArray().Select(n=>n.GetInt32()).SequenceEqual(new[]{100,73,29,0,0,38}));
await Ack(curveId);
await client.Finish(token,success(first));
Check((await Snapshot()).Length==0);
foreach(string result in new[]{"failed","abandoned"}) {
    var tag=id();
    await client.Finish(token,JsonSerializer.Serialize(new { id=tag,result }));
    Check(client.Pending==0 && (await Snapshot()).Single().GetProperty("result").GetString()==result);
    await Ack(tag);
}
string second=id();
handler.Status=429;
await client.Finish(token,success(second));
Check(client.Pending==1);
handler.Status=0;
await client.Finish(token,success(id()));
Check((await Snapshot()).Length==2 && client.Pending==0);
handler.Status=422;
await client.Finish(token,success(id()));
Check(client.Pending==0);
handler.Status=0;
await client.Finish(token,success(id()));
Check((await Snapshot()).Length==3);
foreach (int status in new[]{401,403})
{
    handler.Status=status;
    string waiting=id();
    await client.Finish(token,success(waiting));
    Check(client.HasPair && client.Blocked && client.Pending==1 && client.Token==null);
    handler.Status=0;
    client=New();
    var oldCalls=handler.Calls;
    await client.Resume();
    Check(client.Blocked && handler.Calls==oldCalls && client.Pending==1);
    await client.Retry();
    Check(client.Token==token && client.Pending==0 && !client.Blocked);
    Check((await Snapshot()).Any(r=>r.GetProperty("id").GetString()==waiting));
    await Ack(waiting);
}
var folder=Path.GetDirectoryName(Directory.GetFiles(root,"writer.dat",SearchOption.AllDirectories).Single())!;
Check(client.Rejected==1);
string BrokenPath()=>Path.Combine(folder,"0000000000000000000-"+id()+".pending");
File.WriteAllText(BrokenPath(),"incomplete");
File.WriteAllBytes(BrokenPath(),new byte[]{0xff});
File.WriteAllText(BrokenPath(),success(id())); // Wrong identifier for this file.
bool unavailable=false;
byte[] Decode(byte[] b) => unavailable || b[0]==0xff ? throw new CryptographicException() : b;
client=new Relay07(site,site,root,api,x=>x,Decode);
unavailable=true;
await client.Resume();
Check(client.Pending==3 && client.Rejected==1);
unavailable=false;
var valid=id();
await client.Finish(token,success(valid));
Check(client.Pending==0 && client.Rejected==4 && (await Snapshot()).Any(x=>x.GetProperty("id").GetString()==valid));
handler.Outage=true;
await client.Finish(token,success(id()));
handler.Outage=false;
Check(client.Pending==1);
Check(await client.Pause());
Check(New().Token==null && !New().Ask);
var held=Path.Combine(folder,"held");
Check(Directory.GetFiles(held,"*.pending",SearchOption.AllDirectories).Length==1);
Check(Directory.GetFiles(held,"*.rejected",SearchOption.AllDirectories).Length==4);
Check((await browser.GetAsync(site+"/v1/events")).StatusCode==HttpStatusCode.Unauthorized);
reader=Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
ticket=client.Link().Split('=')[1];
pair=await browser.PostAsJsonAsync(site+"/v1/pair",new {ticket,reader});
code=(await pair.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString()!;
Check(await client.Pair(code));
browser.DefaultRequestHeaders.Authorization = new("Bearer",reader);
await client.Resume();
Check(client.Pending==0 && (await Snapshot()).Length==0);
Check(Directory.GetFiles(held,"*.pending",SearchOption.AllDirectories).Length==1);
Console.WriteLine("OK: pairing, offline restart, ACK, duplicate, 429 retry, 422 isolation, 401/403 hold and explicit retry, corrupt file isolation, DPAPI outage simulation, re-pair without queue transfer");

sealed class Network : DelegatingHandler
{
    public int Calls, Status;
    public bool Outage;
    public Network():base(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,UseProxy=false}) {}
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken cancellationToken)
    {
        Calls++;
        if (Outage) throw new HttpRequestException("offline");
        if (Status!=0) return Task.FromResult(new HttpResponseMessage((HttpStatusCode) Status));
        return base.SendAsync(request,cancellationToken);
    }
}
