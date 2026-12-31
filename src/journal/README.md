# 狩猎档案 Beta 开发说明

[玩家使用说明](portable/README.md) · [上游版本、修改和致谢](bridge/README.md)

公共站和离线版只在当前标签页展示示例或导入的个人战报。无需登录，也不会主动连接游戏电脑。关闭标签页或刷新会清除预览。备份格式是 `riftbound-2`，只接受成功记录，按编号去重。请勿将玩家备份提交到仓库。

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
