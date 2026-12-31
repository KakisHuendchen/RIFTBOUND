# HunterPie 接入与修改说明

感谢 [HunterPie](https://github.com/HunterPie/HunterPie) 作者 [Haato](https://github.com/haato3o) 和所有贡献者。RIFTBOUND 06 是独立的非官方构建，由本项目维护，与 HunterPie 官方没有隶属关系。请将 RIFTBOUND 的问题反馈给本仓库。

上游基于 [v2.14.0.475](https://github.com/HunterPie/HunterPie/releases/tag/v2.14.0.475)，源码锁定在 [1fa919b](https://github.com/HunterPie/HunterPie/tree/1fa919b7706624dc1a956e9e6e113183b001ce1f)，原许可为 [Apache-2.0](Apache-2.0.txt)。

## 这份副本改了什么

- `DamageMeterControllerV2.cs` 接入开始、结束和解绑事件。仅从本人玩家行读取伤害和 DPS，不改变面板显示队友的偏好。
- `MHWildsMonster.cs` 增加任务目标识别和基础怪物名称。无法识别个体时保留「未知」。
- `MHWildsCurrentQuestInformation.cs` 对上游传回的明确失败状态补齐结果。断线或任务消失不能单独推断失败。
- `Riftbound.cs` 使用 HunterPie 事件聚合本人武器、目标和可用状态区间，在狩猎结束时把单场结果发往本机。无配对授权时没有接收凭证。接收端的成功记录入库，失败及中途退出只在内存显示。

`apply.py` 先验证干净源码版本，再应用上述改动。修改后的两个模块一起进入独立副本，不会替换原安装目录里的模块。构建和校验步骤见[本机档案开发说明](../README.md)。

## 第三方组件

| 组件 | 许可 |
| --- | --- |
| [DiscordRichPresence 1.0.175](https://github.com/Lachee/discord-rpc-csharp) | [MIT](notices/DiscordRPC.txt) |
| [LiveCharts 与 LiveCharts.Wpf 0.9.7](https://github.com/Live-Charts/Live-Charts) | [MIT](notices/LiveCharts.txt) |
| [Newtonsoft.Json 13.0.1](https://github.com/JamesNK/Newtonsoft.Json) | [MIT](notices/Newtonsoft.Json.txt) |
| [Work Sans](https://github.com/weiweihuanghuang/Work-Sans) | [SIL OFL 1.1](notices/WorkSans.txt) |
| [.NET 应用宿主](https://github.com/dotnet/runtime) | [MIT](notices/Dotnet.txt) |
| [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/) | 许可与依赖说明随运行时保存在 `runtime/LICENSE` |
