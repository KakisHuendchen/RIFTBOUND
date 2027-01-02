# HunterPie 接入与修改说明

感谢 [HunterPie](https://github.com/HunterPie/HunterPie) 作者 [Haato](https://github.com/haato3o) 和所有贡献者。RIFTBOUND 07 和 06 是独立的非官方构建，由本项目维护，与 HunterPie 官方没有隶属关系。请将 RIFTBOUND 的问题反馈给本仓库。

上游基于 [v2.14.0.475](https://github.com/HunterPie/HunterPie/releases/tag/v2.14.0.475)，源码锁定在 [1fa919b](https://github.com/HunterPie/HunterPie/tree/1fa919b7706624dc1a956e9e6e113183b001ce1f)，原许可为 [Apache-2.0](Apache-2.0.txt)。

## 这份副本改了什么

本项目基于原文件修改了三份上游源码。三份文件的开头均注明 RIFTBOUND、日期、上游版本和具体改动，保留原有声明和 Apache-2.0 许可。

- `DamageMeterControllerV2.cs` 接入开始、结束和解绑事件。仅从本人玩家行读取伤害和 DPS，不改变面板显示队友的偏好。
- `MHWildsMonster.cs` 增加任务目标识别和基础怪物名称。无法识别个体时保留「未知」。
- `MHWildsCurrentQuestInformation.cs` 对上游传回的明确失败状态补齐结果。断线或任务消失不能单独推断失败。
- `Riftbound.cs` 使用 HunterPie 事件聚合本人武器、目标和可用状态区间，06 在狩猎结束时将单场结果发送给本机接收端。
- 07 在同一份事件适配代码上接入 `Relay07.cs` 和 `SyncWindow07.cs`。首次通过官网配对，随后仅在结算时发送本人战报。Beta 11 使用任务时钟和本人伤害变化事件记录每秒伤害。只有成功、时间连续且总伤害可核对时才附带序列。断网时暂存成功记录，在下一次启动或结算时补发。失败及退出仅临时显示。原版 HunterPie.exe 保持不变。

**07 发行包**　重新编译 `HunterPie.UI.dll` 与 `HunterPie.Integrations.dll`。新增 `RIFTBOUND-07.json`，预置 `config.json` 和 `internal/account_config.json`。新增的三份 RIFTBOUND 组件源码以各文件的 SPDX 标注为准。随包以 `NOTICE.txt` 汇总署名和许可。

`apply.py` 先验证干净源码版本，再应用上述改动。修改后的两个模块一起进入独立副本，不会替换原安装目录里的模块。构建和校验步骤见[档案开发说明](../README.md)。

## 第三方组件

| 组件 | 许可 |
| --- | --- |
| [DiscordRichPresence 1.0.175](https://github.com/Lachee/discord-rpc-csharp) | [MIT](notices/DiscordRPC.txt) |
| [LiveCharts 与 LiveCharts.Wpf 0.9.7](https://github.com/Live-Charts/Live-Charts) | [MIT](notices/LiveCharts.txt) |
| [Newtonsoft.Json 13.0.1](https://github.com/JamesNK/Newtonsoft.Json) | [MIT](notices/Newtonsoft.Json.txt) |
| [Work Sans](https://github.com/weiweihuanghuang/Work-Sans) | [SIL OFL 1.1](notices/WorkSans.txt) |
| [.NET 应用宿主](https://github.com/dotnet/runtime) | [MIT](notices/Dotnet.txt) |
| [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/) | 仅 06 包含 Node 运行时，许可与依赖说明保存在 `runtime/LICENSE` |


组件文件本身还保留以下署名。LiveCharts 与 LiveCharts.Wpf 标有 Copyright © 2016 Alberto Rodríguez Orozco，Newtonsoft.Json 标有 Copyright © James Newton-King 2008，DiscordRPC 标有 Copyright © 2021。各组件的原始许可文本随包保留。

### 07 构建输入

随包 `source` 目录提供修改后的源文件和相关脚本。完整构建请从对应版本的 RIFTBOUND 仓库根目录运行，另需准备下列上游文件。下表给出 SHA-256。

| 文件 | SHA-256 |
| --- | --- |
| [HunterPie 源码 ZIP](https://github.com/HunterPie/HunterPie/archive/1fa919b7706624dc1a956e9e6e113183b001ce1f.zip) | `958f1d339644f6f4773b074bab70a719344baa1e5968b82651bd88f3f8c4073f` |
| [HunterPie 2.14.0.475 官方发行 ZIP](https://github.com/HunterPie/HunterPie/releases/tag/v2.14.0.475) | `e538be92660db10ecd484bf8650fbe398e00c0dcbbb04c7d7b0346cdaf527fca` |
