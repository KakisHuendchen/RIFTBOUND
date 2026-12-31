// SPDX-License-Identifier: GPL-3.0-or-later
using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace Riftbound;

internal sealed class LocalHost : IDisposable
{
    private readonly Process service;
    public bool Paired { get; private set; }
    public Task Ended { get; }
    private sealed record Response(string state, bool paired, string? message);
    internal const string Address = "http://127.0.0.1:48672/?hunts";

    internal LocalHost(string root, string node, string local)
    {
        var psi = new ProcessStartInfo(node)
        {
            WorkingDirectory = root,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            StandardInputEncoding = new UTF8Encoding(false),
            StandardOutputEncoding = new UTF8Encoding(false)
        };
        psi.ArgumentList.Add(Path.Combine(root, "host.cjs"));
        psi.Environment["LOCALAPPDATA"] = local;
        psi.Environment.Remove("NODE_OPTIONS");
        psi.Environment.Remove("NODE_PATH");
        psi.Environment["NODE_NO_WARNINGS"] = "1";
        service = Process.Start(psi) ?? throw new InvalidOperationException("无法启动本机网页。");
        service.BeginErrorReadLine();
        Ended = service.WaitForExitAsync();
        try
        {
            var startup = Read().GetAwaiter().GetResult();
            if (startup.state != "ready") throw new InvalidDataException("本机服务启动失败。");
            Paired = startup.paired;
        }
        catch { Dispose(); throw; }
    }

    private async Task<Response> Read()
    {
        var line = await service.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(15)).ConfigureAwait(false);
        var response = line == null ? null : JsonSerializer.Deserialize<Response>(line);
        if (response == null || response.state == "error")
            throw new InvalidOperationException(response?.message ?? "本机档案服务已退出。请重新运行 RIFTBOUND。");
        return response;
    }

    public async Task<string?> Pair(string code)
    {
        await service.StandardInput.WriteLineAsync(JsonSerializer.Serialize(new {code})).ConfigureAwait(false);
        var response = await Read().ConfigureAwait(false);
        if (response.state == "retry") return response.message ?? "请核对网页上的配对码。";
        if (response.state != "paired") throw new InvalidDataException("配对未完成。");
        Paired = true;
        return null;
    }

    public void Dispose()
    {
        try
        {
            if (!service.HasExited)
            {
                service.StandardInput.WriteLine("{\"stop\":true}");
                service.StandardInput.Close();
                service.WaitForExit(3000);
            }
        }
        catch (IOException) { }
        catch (InvalidOperationException) { }
        finally { service.Dispose(); }
    }
}
