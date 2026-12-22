# 群岛追缉

当前可构建试玩：**五图累计预览**（非正式版）。已发布的**自由驾驶 F94**继续保留。原三岛海域、潮汐货港、云脊水库、白礁泻湖和极夜灯湾，共用备战入口，各含空、陆、海三段。

- [五图累计试玩预览：源码、启动与验证边界](releases/free-driving-preview-five-maps/README.md)
- [F94 源码、构建与验证说明](releases/free-driving-f94-five-maps/README.md)
- [F91 自由驾驶存档](releases/free-driving-f91-five-maps/README.md)
- [F66 自由驾驶存档](releases/free-driving-f66-five-maps/README.md)
- [RC16 驾驶迭代存档](releases/driving-rc16-five-maps/README.md)
- [P06 恢复版源码存档](releases/recovery-p06-five-maps/README.md)
- [A02 源码存档](releases/interaction-a02-five-maps/README.md)
- [A01 源码存档](releases/interaction-a01-five-maps/README.md)
- [第 50 轮源码存档](releases/driving-r50-five-maps/README.md)
- [第 40 轮源码存档](releases/driving-r40-five-maps/README.md)
- [第 30 轮源码存档](releases/driving-r30-five-maps/README.md)
- [第 20 轮源码存档](releases/driving-r20-five-maps/README.md)
- [第 14 轮源码存档](releases/driving-r14-five-maps/README.md)
- [R33 源码存档](releases/r33-five-maps/README.md)
- [R26 源码存档](releases/r26-five-maps/README.md)
- [R21 源码存档](releases/r21-five-maps/README.md)
- [第三方素材与依赖许可](releases/free-driving-f94-five-maps/licenses/)

F94 继续保留五图自由驾驶，修正白礁隐藏的选路键影响下一段皮卡路线，以及原三岛皮卡撞停后点击切视角会吞掉重启键。皮卡重启通过普通练习和正式校准时钟实键对照；未完成本版普通原速整局，未测帧率。飞机鼠标自由视角候选未纳入。

F91 保留五张地图的 17 个正式载具组合，修正改道后沿用首选路线、部分飞行信标无法绕回补穿、部分水域绕过已停目标被提前判负，以及原三岛点击切换驾驶视角后漏接换艇快捷键等问题。真实按键的正式分支测试部分使用校准游戏时钟，未验完普通原速全程，未测帧率。独立飞机键位和 ATV 车把握持候选未纳入。

F66 在五张地图的 17 个载具组合中实现了正式自由驾驶，并修正了刹停、换乘输入与极夜灯湾的手动后视。五图 20 条真实输入回归结果保持一致；专项使用受控游戏时钟，未完成全部普通原速关卡、未测帧率。原测试套件保留结果 382/397，另有 15 项未通过。

RC16 在 P06 上加入已验收的驾驶改动，包括皮卡制动与驾驶视角、摩托艇滑行和换乘接管、原三岛飞机的渐进横移，以及潮汐货港飞机的刹车优先。不含 RC17 ATV 候选。五图旧档及原有追捕胜负条件已回归，未测帧率。

P06 恢复了五图版本截至云脊水库换乘视线修正的已验收源码。该版本可精确重建原 P06，不包含 H21 驾驶改动或 H22/H23 候选。

A02 补上目标皮卡从断电到尾板变形停稳的损毁动画，以及原扫描器的绕行方向和剩余时间提示。不改变追缉规则。

A01 加入目标艇失力、宝物回收、维修包使用和上艇动作，保留原追缉规则与存档。未包含后续画质候选。

第 41–50 轮打磨了云脊下水点与艇尾泡沫、白礁岸岩、极夜暖灯和雪岸、潮汐装卸场，以及原三岛的柏油、跑道接驳和木桩栈台。五图、旧档和离线入口已回归，本阶段未测试帧率。

## 构建当前版本

使用 Node.js 24，在仓库根目录运行：

```sh
cd releases/free-driving-f94-five-maps
npm ci --ignore-scripts
npm run prepare:terrain
npm run build:mission
```

构建完成后，在桌面 Chrome 或 Edge 打开 `releases/free-driving-f94-five-maps/island-map/群岛追缉-五图联航.html` 离线试玩。生成的 HTML、依赖、发布 ZIP 不提交到仓库。

## 原山谷场景与早期原型

以下保留的是原项目目录及其独立构建方式，不是当前五图试玩的入口。

原山谷场景位于 island-map。完成构建后，打开 island-map/山谷公路.html 可直接进入晴天山林。按 H 隐藏界面。

| 目录 | 内容 |
| --- | --- |
| island-map | 当前三维地图、模型、天气和路线巡游 |
| design/01-群岛追缉 | 已确认的概念图、首关设计和路线图 |
| art/concepts | 美术方案，包含早期备选图 |
| prototype | 早期追逐原型，独立运行 |

## 首次构建

在项目根目录用 Node.js 24 和 npm 运行以下命令。

```sh
npm ci
npm ci --prefix island-map/tools
npm run build:map
```

地图依赖的模型原件已包含在 [素材目录](island-map/assets/来源.md)。构建后保留山谷公路.html 和群岛追缉-3D地图.html 在同一目录。运行 npm run build 可以单独生成 prototype/追风海岸.html。

## 验证

安装 Python Playwright 和 Chrome 后，运行 npm run test:map 检查地图，运行 npm test 检查早期原型。截图分别写入对应的 screenshots 目录。

## 版本管理

从 game1 根目录使用 Git 提交。依赖、生成的离线网页、打包后的 valley.json、测试截图、ZIP、第二份地图快照和 .local 目录仅在本地保留。Git 忽略规则不会过滤网页手动上传的文件。
