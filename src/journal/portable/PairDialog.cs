// SPDX-License-Identifier: GPL-3.0-or-later
namespace Riftbound;

internal sealed class PairDialog : Form
{
    private readonly LocalHost host;
    private readonly TextBox code = new();
    private readonly Label status = new();
    private bool submitting;
    private static readonly Color Red = Color.FromArgb(179, 53, 27);

    internal PairDialog(LocalHost host)
    {
        this.host = host;
        SuspendLayout();
        Text = "RIFTBOUND  ·  首次配对";
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScaleDimensions = new SizeF(96, 96);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = true;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(249, 247, 240);
        ForeColor = Color.FromArgb(36, 35, 31);
        Font = new Font("Microsoft YaHei UI", 10);
        ClientSize = new Size(412, 344);
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        Controls.Add(new Label { Text = "RIFTBOUND     /     06", AutoSize = true, Left = 25,
            Top = 22, ForeColor = Red, Font = new Font("Segoe UI", 10, FontStyle.Bold) });
        Controls.Add(new Label { Text = "输入网页上的 6 位配对码", AutoSize = true, Left = 23,
            Top = 54, Font = new Font(Font.FontFamily, 16, FontStyle.Bold) });
        Controls.Add(new Label { Text = "配对后自动启动 HunterPie，以后不用再输入。", AutoSize = true,
            Left = 25, Top = 100 });
        code.SetBounds(28, 137, 356, 52);
        code.Font = new Font("Consolas", 24, FontStyle.Bold);
        code.MaxLength = 6;
        code.TextAlign = HorizontalAlignment.Center;
        code.AccessibleName = "网页上的六位配对码";
        code.TabIndex = 0;
        code.TextChanged += CheckCode;
        Controls.Add(code);
        status.SetBounds(25, 193, 364, 31);
        status.ForeColor = Red;
        status.Text = "输完自动确认，也可以直接粘贴。";
        Controls.Add(status);
        Controls.Add(new Label { Text = "输入即同意在本机自动接收本人战报。可在网页「数据与设备」解除。使用非官方独立副本，保留原版文件。",
            Left = 25, Top = 229, Width = 362, Height = 64, ForeColor = Color.FromArgb(89, 83, 73) });
        var open = new LinkLabel { AutoSize = true, Left = 25, Top = 302, LinkColor = Red,
            Text = "重新打开本机配对网页", TabIndex = 1 };
        open.LinkClicked += (_, _) => Program.OpenPage();
        Controls.Add(open);
        FormClosing += (_, e) => { if (submitting && e.CloseReason == CloseReason.UserClosing) e.Cancel = true; };
        Shown += (_, _) =>
        {
            var area = Screen.FromControl(this).WorkingArea;
            Location = new Point(Math.Max(area.Left, area.Right - Width - 20), Math.Max(area.Top, area.Bottom - Height - 18));
            Program.OpenPage();
            Activate();
            code.Focus();
        };
        ResumeLayout(true);
    }

    private async void CheckCode(object? sender, EventArgs args)
    {
        if (submitting || code.Text.Length != 6) return;
        if (!code.Text.All(char.IsAsciiDigit))
        {
            status.Text = "请输入 6 位数字。";
            code.SelectAll();
            return;
        }
        submitting = true;
        code.ReadOnly = true;
        status.Text = "正在配对…";
        try
        {
            var error = await host.Pair(code.Text);
            submitting = false;
            if (error == null)
            {
                DialogResult = DialogResult.OK;
                return;
            }
            code.ReadOnly = false;
            code.Clear();
            code.Focus();
            status.Text = error;
        }
        catch
        {
            submitting = false;
            Program.Explain("本机配对中断，请重新打开 RIFTBOUND。");
            DialogResult = DialogResult.Cancel;
        }
    }
}
