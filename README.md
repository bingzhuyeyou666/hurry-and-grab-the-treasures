# 群岛追缉

当前版本：**R33 五图联航**。原三岛海域、潮汐货港、云脊水库、白礁泻湖和极夜灯湾都可从同一备战界面出发，每张地图包含空、陆、海三段。

- [R33 源码目录与玩法说明](releases/r33-five-maps/README.md)
- [R26 源码存档](releases/r26-five-maps/README.md)
- [R21 源码存档](releases/r21-five-maps/README.md)
- [第三方素材与依赖许可](releases/r33-five-maps/licenses/)

本版包含原三岛的新桥塔、港城街角、外湾浪形和尾迹，以及新码头和近岸水光学。想看新港区，在「标准」或「清晰」下勾选「原三岛 · 新港区与水光学（试验）」；轻量回退保留。白礁水面、潮汐货港可选反制及原有五图规则均保留。

## 构建当前版本

使用 Node.js 24，在仓库根目录运行：

```sh
cd releases/r33-five-maps
npm ci
npm run prepare:terrain
npm run test:mission
npm run test:parking
npm run build:mission
```

构建完成后，在桌面 Chrome 或 Edge 打开 `releases/r33-five-maps/island-map/群岛追缉-五图联航.html` 离线试玩。生成后的 HTML、依赖和 ZIP 不提交到仓库。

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
