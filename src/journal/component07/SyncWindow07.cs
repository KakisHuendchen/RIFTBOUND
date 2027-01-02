// SPDX-License-Identifier: GPL-3.0-or-later
#nullable enable
using System;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Threading;
using HunterPie.DI;
using HunterPie.DI.Module;

namespace HunterPie.UI.Overlay.Widgets.Damage.Controllers;

// Registered by HunterPie's existing dependency loader, as part of HunterPie.UI.
// This does not load external assemblies or replace HunterPie's main program.
internal sealed class SyncModule07 : IDependencyModule
{
    private static readonly HttpClient Http = new(new HttpClientHandler {
        AllowAutoRedirect=false, UseCookies=false, UseDefaultCredentials=false
    }) { Timeout=TimeSpan.FromSeconds(12), MaxResponseContentBufferSize=65536 };
    private static Relay07? link;
    internal static Relay07? Link => link;
    private static bool shown;
    private static Window? panel;
    private static string unavailable = "同步服务尚未配置。";
    private static readonly byte[] Entropy = "RIFTBOUND-Journal sync 07"u8.ToArray();

    public void Register(IDependencyRegistry registry)
    {
        try
        {
            EventManager.RegisterClassHandler(typeof(Window), FrameworkElement.LoadedEvent, new RoutedEventHandler(Ready));
            EventManager.RegisterClassHandler(typeof(Window), Keyboard.PreviewKeyDownEvent, new KeyEventHandler(OpenSettings));
            var path = Path.Combine(AppContext.BaseDirectory,"RIFTBOUND-07.json");
            using var settings = JsonDocument.Parse(File.ReadAllBytes(path));
            string site = settings.RootElement.GetProperty("site").GetString()!.TrimEnd('/');
            string relay = settings.RootElement.GetProperty("relay").GetString()!.TrimEnd('/');
            if (relay.Length == 0) return;
            var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"RIFTBOUND-Journal","Sync07");
            link = new(site,relay,dir,Http,
                bytes=>ProtectedData.Protect(bytes,Entropy,DataProtectionScope.CurrentUser),
                bytes=>ProtectedData.Unprotect(bytes,Entropy,DataProtectionScope.CurrentUser));
            link.Expired = () => Application.Current?.Dispatcher.BeginInvoke(new Action(()=>{
                if (Application.Current?.MainWindow is { IsVisible:true } main && panel == null)
                    Show(main,false);
            }));
            _ = link.Resume();
        }
        catch { unavailable = "同步配置或配对文件不可用。请检查 RIFTBOUND-07.json 与当前 Windows 用户。"; }
    }
    private static bool Main(object sender) => sender.GetType().FullName == "HunterPie.UI.Main.Views.MainView";
    private static void Ready(object sender, RoutedEventArgs e)
    {
        if (!Main(sender) || shown || !ReferenceEquals(sender,e.OriginalSource)) return;
        shown = true;
        if (link?.Ask != true) return;
        var main = (Window)sender;
        main.Dispatcher.BeginInvoke(DispatcherPriority.ContextIdle,new Action(()=>Show(main,true)));
    }
    private static void OpenSettings(object sender,KeyEventArgs e)
    {
        if (!Main(sender) || e.Key != Key.J || Keyboard.Modifiers != (ModifierKeys.Control|ModifierKeys.Shift)) return;
        e.Handled = true;
        Show((Window)sender,false);
    }
    private static void Show(Window owner,bool open)
    {
        try
        {
            if (panel != null) { panel.Activate(); return; }
            if (link == null)
            {
                MessageBox.Show(owner,unavailable,"RIFTBOUND 07");
                return;
            }
            var win = new SyncWindow07(link,open) { Owner=owner };
            win.Closed += (_,_)=>panel=null;
            panel = win;
            win.Show();
        }
        catch { panel=null; }
    }
}

internal sealed class SyncWindow07 : Window
{
    private readonly Relay07 relay;
    private readonly StackPanel stack = new() { Margin=new Thickness(28,24,28,24) };
    private readonly TextBlock state, heading;
    private readonly TextBlock? queue;
    private readonly TextBox code = new() {
        MaxLength=6, FontSize=30, FontWeight=FontWeights.Bold, Padding=new Thickness(12,8,12,8),
        HorizontalContentAlignment=HorizontalAlignment.Center, Margin=new Thickness(0,14,0,0)
    };
    private static Brush Colour(byte r,byte g,byte b) => new SolidColorBrush(Color.FromRgb(r,g,b));
    private readonly Brush ink = Colour(32,33,31), red = Colour(193,50,23);
    private bool busy, issued;
    private TextBlock Label(string text,double size,Brush brush,bool bold=false)
    {
        var line = new TextBlock { Text=text, TextWrapping=TextWrapping.Wrap, Foreground=brush, FontSize=size,
            FontWeight=bold?FontWeights.Bold:FontWeights.Normal, Margin=new Thickness(0,5,0,5) };
        stack.Children.Add(line);
        return line;
    }
    private void ActionButton(string name,RoutedEventHandler action)
    {
        var b = new Button { Content=name, Background=red, Foreground=Brushes.White, BorderThickness=new Thickness(0),
            Padding=new Thickness(12,8,12,8), FontSize=15, FontWeight=FontWeights.Bold, Margin=new Thickness(0,10,0,0) };
        b.Click+=action;stack.Children.Add(b);
    }
    public SyncWindow07(Relay07 link,bool auto):base()
    {
        relay=link;
        Title="RIFTBOUND 07 · 狩猎档案";
        Width=480; SizeToContent=SizeToContent.Height; MaxHeight=Math.Max(320,SystemParameters.WorkArea.Height-40);
        ResizeMode=ResizeMode.NoResize; WindowStartupLocation=WindowStartupLocation.CenterOwner;
        FontFamily=new FontFamily("Microsoft YaHei UI");
        Background=Colour(241,238,229);
        Content=new ScrollViewer { Content=stack, VerticalScrollBarVisibility=ScrollBarVisibility.Auto };
        Label("RIFTBOUND   /   狩猎档案 Beta",17,red,true);
        heading=Label(!link.HasPair ? "输入官网上的六位码":link.Blocked ? "同步已暂停":"自动同步已开启",26,ink,true);
        Label("结算时发送本人任务结果、武器、怪物、伤害、用时、DPS 和技能时段。成功且记录完整时含本人每秒伤害。不会发送队友信息。",14,ink);
        Label("官网存入浏览器后，服务器删除已接收的战报。尚未收取的成功战报暂存最多 7 天。断网仅缓存成功战报，下场或下次启动补发。失败和退出仅供临时查看。",14,ink);
        Label("数据接收方  "+relay.Relay,13,ink);
        if (!link.HasPair)
        {
            Label("输完即同意同步。关闭窗口可跳过。",14,red,true);
            stack.Children.Add(code);
            code.TextChanged+=Pair;
            ActionButton("打开官网并获取新码",(_,_)=>Issue());
        }
        else
        {
            queue=Label(QueueSummary(),15,ink,true);
            ActionButton("打开官网查看战报",(_,_)=>Visit(relay.Site+"/?hunts"));
            ActionButton("用原配对重试待发战报",Retry);
        }
        ActionButton(!link.HasPair?"暂不启用，以后不再提示":"停止同步并解除配对",Pause);
        state=Label(link.Status,14,red,true);
        Label("以后在 HunterPie 主窗口按 Ctrl + Shift + J 管理配对。",13,ink);
        Closing+=(_,e)=>{ if (busy) e.Cancel=true; };
        if (auto) ContentRendered+=(_,_)=>Issue();
    }
    private void Visit(string url)
    {
        try { Process.Start(new ProcessStartInfo(url) { UseShellExecute=true }); }
        catch { state.Text="无法启动浏览器，请检查 Windows 默认浏览器设置。"; }
    }
    private void Issue()
    {
        if (busy || relay.HasPair) return;
        string url=relay.Link();
        code.Clear(); issued=true;
        state.Text="请切回这里输入官网显示的六位码。";
        code.Focus();
        Visit(url);
    }
    private void Busy(bool value) { busy=value; stack.IsEnabled=!value; }
    private string QueueSummary() => $"待发送的成功战报 {relay.Pending} 场　已隔离 {relay.Rejected} 场";
    private async void Pair(object sender, TextChangedEventArgs e)
    {
        if (busy || code.Text.Length!=6) return;
        if (!issued) { code.Clear();state.Text="请先打开官网获取新码。";return; }
        Busy(true);
        state.Text="正在配对…";
        bool ok=false;
        try
        {
            ok=await relay.Pair(code.Text);
            if (!ok) state.Text="请核对六位码。若已过期，点击上方按钮重新获取。";
        }
        catch { state.Text="配对未完成，请检查网络与磁盘权限后重试。"; }
        finally { Busy(false); }
        code.Clear();
        if (ok) Close(); else code.Focus();
    }
    private async void Retry(object sender,RoutedEventArgs e)
    {
        if (busy) return;
        Busy(true);
        state.Text="正在重试，请稍候…";
        try
        {
            await relay.Retry();
            heading.Text=relay.Blocked?"同步已暂停":"自动同步已开启";
            if (queue!=null) queue.Text=QueueSummary();
            state.Text=relay.Status;
        }
        catch { state.Text="无法重试，请检查本机文件权限。"; }
        finally { Busy(false); }
    }
    private async void Pause(object sender,RoutedEventArgs e)
    {
        if (busy) return;
        if (relay.HasPair && MessageBox.Show(this,
            "解除后中转会删除尚未领取的战报。本机待发和隔离文件将加密留在原设备，不能转到新配对。浏览器历史保留。确认停止吗？",
            Title,MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)!=MessageBoxResult.Yes) return;
        Busy(true);
        try
        {
            bool ok=await relay.Pause();
            if (!ok) MessageBox.Show(this,"本机已停止。请在官网解除配对，确认服务端清理。",Title);
        }
        catch { MessageBox.Show(this,"停止操作未完全确认。请在官网解除配对，并检查本机文件权限。",Title); }
        finally { Busy(false); }
        Close();
    }
}
