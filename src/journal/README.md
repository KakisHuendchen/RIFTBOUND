# 狩猎档案 07 开发说明

[Windows 使用与停用](component07/README.md) · [中转接口与数据保留](relay07/README.md) · [第三方许可](bridge/README.md)

07 在独立的 HunterPie 里接入既有任务事件。配对码在官网出现，玩家只在客户端输入一次。成功战报先作本地断网保护，交给中转后由配对浏览器自动收取。网页仅在 IndexedDB 事务提交成功后确认删除。未配对的普通静态页和离线版不会发起同步请求。

## 单场 DPS 曲线

打开「狩猎档案 → 单场战报」，选一场后点结算卡的「DPS 曲线」。从「成长曲线」选场也可直接跳入，再返回原来的点。技能覆盖率中的名称可把记录到的状态区间叠在图上。时间重合不能说明技能造成了多少额外伤害。

- 图表以任务时钟为准。每秒伤害为上一整秒边界之后、当前边界及之前收到的本人伤害增量之和，开场零时刻的事件归入首秒。选择 5、10、30 秒时，滚动值只计算完整的整秒窗口。最后不足一秒的伤害计入全程平均和个人总伤害。原 HunterPie 面板 DPS 单独保留，起算点可能不同。
- 曲线反映 HunterPie 的伤害更新时刻。同一秒的多次更新合并，无法单凭曲线还原招式、命中部位或停手原因。无伤害时段按连续零伤害区间统计，包含开场和结尾。
- 成功战报 v3 在 v2 基础上增加 `damage1s`。其长度为任务毫秒数除以 1000 后向上取整，逐项为非负整数，总和必须等于 `total`。仅全程记录且可核对时生成。中途加入、基线不明、成员离开、时间重置或数值不符时保留 v2。旧记录不补算。失败和退出仍走原临时通道。
- 07 沿用现有事件和结算后一次发送。自建环境应先更新中转和网页，再升级组件。含 v3 的备份需在新版网页读取。

## 构建与验证网页

Python 3.9+，Node.js 24+，在仓库根目录运行。

```sh
python3 -B -X utf8 src/build.py
node --test src/journal/test.cjs src/journal/backup-test.cjs src/journal/chart-test.cjs src/journal/portable/host-test.cjs src/journal/relay07/test.cjs src/journal/dps-test.cjs src/journal/relay07/owner-test.cjs
```

已安装 Playwright 和 Chromium 时，下列命令使用临时回环地址、合成战报与一次性浏览器环境。按需设置 `NODE_PATH` 和指向 Chromium 的 `CHROME`。检验本地写入失败、重复投递、分页、在线推送、断开、撤销和原配装保留。将测试输出目录放在公开站点之外。

```sh
mkdir -p build/browser-check
PREVIEW="$PWD/build/RIFTBOUND.html" node --test src/journal/dps-test.cjs
node src/journal/relay07/owner-web-test.cjs dist
node src/journal/relay07/web-test.cjs dist build/browser-check
node src/journal/protection-test.cjs build/browser-check
node src/journal/storage-test.cjs dist
node src/journal/advice-test.cjs dist
node src/journal/motion-test.cjs dist
T="$PWD/build/browser-check" node src/journal/trial-review.cjs dist
```

## 备份与恢复

普通静态站和离线版默认不连接中转。示例和刚导入的预览会在刷新后消失。确认合并后，成功战报会保存到当前浏览器内的离线试用库，与已配对浏览器和 06 电脑档案分开。切换浏览器、文件位置或清除站点数据可能导致离线试用库不可用，请另行备份。

从「狩猎档案 → 数据与设备」导出战报。单文件沿用 `riftbound-2`，超过 64 MB 时按字节自动分卷，格式为 `riftbound-2-parts`。恢复时选齐同批分卷，核对校验结果、可新增、重复和冲突的数量，再确认合并。06 电脑端的大备份按卷确认。导出的 JSON 是明文，仅含成功战报，配装与装备另行备份。请勿将玩家备份提交到仓库。

合并备份时保留本机记录，跳过重复或冲突的编号。07 在线收取同编号且内容不同的战报时，会另存冲突副本，供单独导出或移除。常规统计、备份和清空操作均不包含这些副本。删除的编号会在当前配对期间保留，防止延迟重投。确认清空期间如果有其他页面写入，操作会中止，请核对后再试。

## 从源码构建 Windows 07 独立副本

准备 .NET 10 SDK、Python 3、Node.js 和 POSIX shell。使用官方输入的本地路径，不在玩家安装目录编译。`HP_SOURCE` 对应 [HunterPie 1fa919b 源码 ZIP](https://github.com/HunterPie/HunterPie/archive/1fa919b7706624dc1a956e9e6e113183b001ce1f.zip)，`HP_RELEASE` 对应 [2.14.0.475 发布 ZIP](https://github.com/HunterPie/HunterPie/releases/tag/v2.14.0.475)。脚本检查两个 SHA-256，见 `integrate.py` 和 `package.py`。`PACKAGES` 指向本地 NuGet 包源。本次使用 SDK 10.0.405，Microsoft.WindowsDesktop.App.Ref 10.0.16、LiveCharts 和 LiveCharts.Wpf 0.9.7、Newtonsoft.Json 13.0.1。命令中的绝对路径请替换为自己的目录。

```sh
export HP_SOURCE=/path/to/hunterpie-source.zip
export HP_RELEASE=/path/to/official.zip
export PACKAGES=/path/to/nuget
export STAGE="$PWD/build/windows07"
export OUTPUT="$PWD/build/release07"
sh src/journal/component07/build.sh
```

使用空的 `STAGE` 和 `OUTPUT`。默认未配置中转，开发构建不会自动配对。要复现公开版连接方式，可在构建前设置 `RB_RELAY=https://api.mykaki.com.cn/riftbound`。该端点用于官方站，勿用于测试或压力模拟。从 Beta 9 开始，官网与 GitHub 共用经过校验的 07 ZIP。构建会去除本机调试路径，附第三方许可并核对三份上游源码的修改声明。Windows 组件未签名。回放验证代替不了实际 Windows 游戏验收。

## 自建环境

先按[中转部署说明](relay07/README.md)部署独立 HTTPS 服务并限制允许的精确来源。将受信任的中转基址放在自建 Web 包 `index.html` 的 `<head>` 中，例如 `<meta name="rb-relay" content="https://sync.example.org/riftbound">`。地址末尾不加斜杠。保持与公网配装站独立，不复用正式站的授权或凭据。

自建站需同时在 `component07/configure.py` 的 `SITE`、`component07/Relay07.cs` 和 `Check.cs` 的站点检查样例及使用说明中设置自己的官网来源，再编译。网页要提供配套下载时，设置 `rb-component` 元数据为 `./downloads/07/RIFTBOUND-07-HunterPie-win-x64.zip` 并部署该 ZIP 和同名 `.sha256` 文件。不要将数据库或服务端工作目录放进静态站。

## 06 本地档案与旧版构建

[玩家使用说明](portable/README.md) · [上游版本、修改和致谢](bridge/README.md)

06 的电脑库使用本地接收端，手机副本从已配对的电脑获取。升级到 07 时，可将 06 的成功战报导出，再在 07 的「数据与设备」中预览并合并。旧档案不会自动上传。

本机接收端使用 Node 内置 SQLite。只有首次输入本机页面的配对码后才会建立持续授权，重启不必重复确认。HunterPie 的结算事件触发一次发送，页面使用事件流接收。失败和退出不上历史。局域网功能默认关闭，在可信网络中手动开启后才可为设备配对。

## 测试网页和模拟结算

在仓库根目录运行。构建静态站只需 Python 3.9+。测试接收端请使用 Node.js 24.24.0 或兼容版本。

```sh
python3 -B -X utf8 src/build.py
node --test src/journal/test.cjs src/journal/portable/host-test.cjs
python3 -B -X utf8 src/journal/build.py build/check
node build/check/RIFTBOUND-Journal/server.cjs --demo
```

使用空的 `build/check` 目录。手动打开 [本机示例](http://127.0.0.1:48672/?hunts)，按 Ctrl+C 停止。测试不会启动游戏。示例数据库和个人战报库分开。

## 从源码构建 Windows x64 便携版

需 .NET 10 SDK、Node.js、Python 3、Playwright、无界面 Chromium，以及支持 POSIX 脚本的开发环境。脚本在 macOS 交叉编译。不要在玩家安装目录里构建或覆盖文件。以下环境变量均使用绝对路径。

- `V` 指向新的工作目录。`F` 是准备好两份压缩包的目录。`SOURCE` 是锁定的 HunterPie 源码 ZIP。脚本校验每个输入的 SHA-256，摘要见 `bridge/build_modules.py` 和 `portable/pack.py`。
- `PACKAGES` 指向本地 NuGet 包源。本次使用 SDK 10.0.405、Microsoft.WindowsDesktop.App.Ref 与 Microsoft.NETCore.App.Host.win-x64 10.0.16、LiveCharts 及 LiveCharts.Wpf 0.9.7、Newtonsoft.Json 13.0.1。
- `CHROME` 指向 Chromium 可执行文件。确保 Node 能加载 `playwright`，需要时设置 `NODE_PATH`。构建过程包含临时本机回环测试，开始前请退出正在运行的档案。
- 官方输入包括 [HunterPie 源码](https://github.com/HunterPie/HunterPie/archive/1fa919b7706624dc1a956e9e6e113183b001ce1f.zip)、[HunterPie v2.14.0.475 发行压缩包](https://github.com/HunterPie/HunterPie/releases/tag/v2.14.0.475) 和 [Node.js Windows x64 ZIP](https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip)。后两者分别在 `F` 下命名为 `official.zip` 和 `node.zip`。

```sh
sh src/journal/portable/build.sh
```

输出为 `$V/publish/RIFTBOUND.exe`。`source-files.txt` 是嵌入源码的白名单。维护者新增文件后应检查并按需更新清单。程序缓存放在 `%LOCALAPPDATA%\RIFTBOUND-Journal\portable\06-open`，与官网版分开。授权和个人库沿用同一用户的档案目录。

脚本检查程序集、内置资源、缓存修复、首次配对、重复启动、撤销和模拟结算。还需在 Windows 真机核对启动器、托盘、游戏识别、伤害读数、技能区间以及任务成功、失败和中途退出。请勿把模拟结果当成实机验收。
