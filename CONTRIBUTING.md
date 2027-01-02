# 参与校对与开发

## 报告一处差异

先在训练木桩或指定任务中复现，再到 Issues 留下能让其他人重复计算的条件。

- 游戏版本、武器、面板攻击和属性、斩味或瓶种。
- 怪物、任务、人数、怒态、命中部位和部位状态。
- 招式、技能及触发条件。多段攻击请列出命中顺序。
- 期望值、网页显示值、游戏内观察值及可核对的资料。

可附单套配装码。请勿提交整库备份、账号信息、授权文件或无权公开的素材。

## 本地构建和测试

使用 Python 3.9+ 和 Node.js 20+。在仓库根目录执行以下命令。Windows 用户可将 `python3` 换成 `py -3`。

```sh
python3 -X utf8 src/build.py
node tests/example.cjs
node tests/check.cjs
node tests/library.cjs
node tests/compare.cjs
node tests/armor.cjs
node --test src/journal/test.cjs src/journal/backup-test.cjs src/journal/chart-test.cjs src/journal/relay07/test.cjs src/journal/portable/host-test.cjs src/journal/dps-test.cjs src/journal/relay07/owner-test.cjs
```

| 路径 | 用途 |
| --- | --- |
| `data/` | 装备、技能、武器、怪物、部位等基础数据 |
| `src/base/` | 页面模板和基础计算逻辑 |
| `src/*_build.py`、`src/features.py` | 组装各项计算与界面模块 |
| `src/portable.py`、`src/bridge.js` | 提取计算逻辑，供独立对比和测试使用 |
| `src/studio/` | 装备库、配装对比、分享与本地导入 |
| `vendor/` | 离线运行所需的第三方代码和许可 |
| `tests/` | 示例数值、武器招式、部位、配装与备份测试 |

更改基础计算逻辑后，检查 `src/portable.py` 中抽取共享函数的行范围。断言失败时请同步调整对应范围，确认对比页和主界面使用相同算法。改动数据前后各跑一次测试，给受影响的数值补一个可复现的例子。

界面改动请同时核对窄屏和桌面。依次打开战斗分析、切换武器、选择部位、保存配装，再用分享码导入核对。提交源码和测试即可，构建目录由脚本重新生成。

## 网页与离线包回归

完成构建后，使用 Node.js 24 或以上版本、已有的 Playwright 和 Chromium 运行 `node tests/release.cjs`。可用 `CHROME` 指定浏览器可执行文件。脚本使用独立浏览器环境和临时回环地址，覆盖两个包的桌面和手机布局、贯通图、配装副本编辑和备份入口。档案与同步的测试方法见[开发说明](src/journal/README.md)。

用 `node tests/armor.cjs` 检查孔位规则、配装码及备份兼容性。另运行 `node tests/armor-ui.cjs`，用隔离浏览器检查导入、强化、珠子等级、换装、刷新后的自动保存及六种视口。可附加空目录作为参数，保存截图和示例配装码。
