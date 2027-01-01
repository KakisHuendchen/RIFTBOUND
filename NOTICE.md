# 数据来源与第三方声明

项目只提供非官方试算。下表列出整理和交叉核对时用到的部分公开资料。资料会随版本调整，提交勘误时请注明具体版本。

| 内容 | 参考资料 |
| --- | --- |
| 装备、技能与怪物 | [MHDB](https://docs.wilds.mhdb.io/) · [荒野资料站](https://mhws-info.eggtargaryen.com/zh-hans/) |
| 武器招式与补正 | [Kuroyonhon 动作值](https://kuroyonhon.com/mhwilds/memo/) · [技能数据](https://kuroyonhon.com/mhwilds/program/skill.php) |
| 防具极限强化 | [MH Wilds Builds 强化规则](https://mhwildsbuilds.wiki/armor/transcendence/) · [GameWith 防具明细](https://gamewith.jp/mhwilds/536246) · [Monster Hunter Wiki 孔位数据](https://monsterhunterwiki.org/wiki/Module:MHWilds/data/Armor.json) |
| 机械武器 | [MHWilds Builds](https://mhwildsbuilds.wiki/zh-hans/artian-weapons/) · [Monster Hunter Wiki](https://monsterhunterwiki.org/wiki/Gogma_Artian_Weapons) |
| 血量与伤害 | [任务资料](https://mhws-info.eggtargaryen.com/zh-hans/missions/) · [任务血量](https://macarongamemo.com/entry/mhwilds-monster-hp) · [伤害计算](https://macarongamemo.com/entry/mhwilds-damage_calculation) |
| 训练区 | [Monster Hunter Wiki](https://monsterhunterwiki.org/wiki/MHWilds/Training_Area) |
| 弓箭配装思路 | [战羽鹰的计算器介绍](https://www.bilibili.com/video/BV1DvvfBTED5/) |

《怪物猎人：荒野》及相关名称、商标和游戏内容归 CAPCOM 等相应权利人所有。本项目的代码许可证不授予对这些内容或第三方数据的额外权利。请只提交有权公开分享的材料。


| 其他资料 | 参考来源 |
| --- | --- |
| 捏脸码与原出处 | [GameWith](https://gamewith.jp/mhwilds/470446) · [KISMETW](https://kismetw.com/monster-hunter-wilds-face/) · [PC Gamer](https://www.pcgamer.com/games/action/monster-hunter-wilds-character-codes/) |
| 异常与眩晕 | [Kuroyonhon](https://kuroyonhon.com/mhwilds/memo/7.php) |
| 力量解放 | [GameWith](https://gamewith.jp/mhwilds/486677) |

开源版用坐标绘制可点选的部位图，捏脸码按文字标签展示。未打包游戏立绘、任务图标集、捏脸照片、模型或音频。捏脸码由玩家分享，适用版本及可用性请以游戏内验证为准。

## 第三方代码

- [Three.js](https://github.com/mrdoob/three.js) 用于本地模型显示，MIT 许可原文见 [three.js](vendor/three.js) 文件头。
- [pako 1.0.11](https://github.com/nodeca/pako) 提供压缩和解压，使用 MIT 和 zlib 许可。
- [jsQR 1.4.0](https://github.com/cozmo/jsQR) 用于本地解码，使用 Apache-2.0 许可。
- [qrcode-terminal 0.12.0](https://github.com/gtanner/qrcode-terminal) 中的 QRCode 模块用于海报。保留包内 Apache-2.0 声明和 Kazuhiko Arase 的 MIT 署名。

随附的库取自上述版本。构建时会把本地模块引用改写为浏览器包内的调用，许可文本见 [THIRD_PARTY.txt](vendor/THIRD_PARTY.txt)。

## 狩猎档案与 HunterPie 同步版

感谢 [HunterPie](https://github.com/HunterPie/HunterPie) 作者 Haato 与贡献者。07 沿用 HunterPie 2.14.0.475 的官方启动文件，在非官方独立副本内重建 UI 和任务模块。上游采用 [Apache-2.0](src/journal/bridge/Apache-2.0.txt)，改动及其余组件许可见 [HunterPie 接入与修改说明](src/journal/bridge/README.md)。07 ZIP 在 notices 目录附带第三方声明，构建脚本和修改源码在 source 目录。06 便携版附带的 Node.js 许可和依赖声明保留在其运行时目录。带 SPDX 标注的新增源码遵循各文件标注的许可。

开源便携版的配装网页使用本项目的示意图，没有另行加入网站的怪物立绘、图标集、捏脸照片或游戏模型。RIFTBOUND 与 HunterPie、CAPCOM 均无官方隶属关系。
