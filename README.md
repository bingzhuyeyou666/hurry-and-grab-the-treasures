# 群岛追缉

当前开发版本位于 island-map。完成构建后，打开 island-map/山谷公路.html 可直接进入晴天山林。按 H 隐藏界面。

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
