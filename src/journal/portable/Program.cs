// SPDX-License-Identifier: GPL-3.0-or-later
using System.Diagnostics;

namespace Riftbound;

internal static class Program
{
    private const string Title = "RIFTBOUND · 狩猎档案 06 开源版";

    [STAThread]
    private static void Main()
    {
        ApplicationConfiguration.Initialize();
        using var single = new Mutex(true, @"Local\RiftboundJournalPortable06", out var first);
        try
        {
            if (!first)
            {
                if (MessageBox.Show("便携版已经在运行。要打开本机战报吗？", Title,
                    MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes) OpenPage();
                return;
            }
            // A one-time preflight only. Never stop or replace an existing HunterPie.
            var running = Process.GetProcessesByName("HunterPie");
            foreach (var item in running) item.Dispose();
            if (running.Length > 0)
            {
                Explain("请先退出正在运行的 HunterPie（包括托盘），然后只启动 RIFTBOUND.exe。");
                return;
            }
            var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrEmpty(local)) throw new InvalidOperationException("无法访问当前用户的本地数据目录。");
            var cache = Payload.Prepare(Path.Combine(local, "RIFTBOUND-Journal"));
            var hp = Path.Combine(cache, "HunterPie");
            Preferences.Prepare(AppContext.BaseDirectory, hp);
            using var host = new LocalHost(cache, Path.Combine(cache, "runtime", "node.exe"), local);
            if (!host.Paired)
            {
                using var dialog = new PairDialog(host);
                if (dialog.ShowDialog() != DialogResult.OK || !host.Paired) return;
            }
            if (host.Ended.IsCompleted) throw new InvalidOperationException("本机服务已关闭，请重新启动。");
            using var hunter = Process.Start(new ProcessStartInfo(Path.Combine(hp, "HunterPie.exe"))
            {
                WorkingDirectory = hp,
                UseShellExecute = false
            }) ?? throw new InvalidOperationException("HunterPie 启动失败。");
            RunTray(host, hunter);
        }
        catch (Exception ex)
        {
            Explain(ex is InvalidOperationException or InvalidDataException ? ex.Message :
                "无法启动便携版。请检查磁盘空间、文件完整性和本机权限。请勿关闭安全防护。");
        }
        finally { if (first) single.ReleaseMutex(); }
    }

    private static void RunTray(LocalHost host, Process hunter)
    {
        using var ui = new ApplicationContext();
        using var dispatcher = new Control();
        _ = dispatcher.Handle;
        using var menu = new ContextMenuStrip();
        menu.Items.Add("打开我的战报", null, (_, _) => OpenPage());
        menu.Items.Add("结束本次接收", null, (_, _) => ui.ExitThread());
        using var ico = Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        using var icon = new NotifyIcon {
            Icon = ico ?? SystemIcons.Application, Visible = true, ContextMenuStrip = menu,
            Text = "RIFTBOUND · 双击查看战报"
        };
        icon.DoubleClick += (_, _) => OpenPage();
        var gameEnd = hunter.WaitForExitAsync();
        // Event-driven lifetime. No process scanning after startup, no scheduled work.
        _ = Task.WhenAny(host.Ended, gameEnd).ContinueWith(finished =>
        {
            try
            {
                dispatcher.BeginInvoke((Action)(() =>
                {
                    if (finished.Result == host.Ended && !gameEnd.IsCompleted)
                        Explain("本机接收意外结束。HunterPie 可以继续使用，但本次不会再收到新战报。");
                    else if (hunter.HasExited && hunter.ExitCode != 0)
                        Explain("HunterPie 未正常退出。请确认已具备原版所需的 .NET 10 桌面运行时，并保留已有战报。");
                    ui.ExitThread();
                }));
            }
            catch (InvalidOperationException) { /* The user already closed this session. */ }
        }, TaskScheduler.Default);
        Application.Run(ui);
        icon.Visible = false;
    }

    internal static void OpenPage()
    {
        try { using var browser = Process.Start(new ProcessStartInfo(LocalHost.Address) { UseShellExecute = true }); }
        catch { Explain("请用浏览器打开 " + LocalHost.Address); }
    }

    internal static void Explain(string message) =>
        MessageBox.Show(message, Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
}
