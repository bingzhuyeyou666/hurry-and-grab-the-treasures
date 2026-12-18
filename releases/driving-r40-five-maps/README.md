# 群岛追缉 · 驾驶第 40 轮（五图联航）

五张完整地图可体验空、陆、海追缉。换路径后若旧档未出现，可先从旧版导出，再在新版导入。试玩在浏览器里离线运行，无需外部服务。

第31–40轮：原三岛首街有实物挡墙，三处建筑的门窗在雾里仍可辨；玩家摩托艇鼻部沿原握位和水线更新；跨桥两侧补实形岩脚、林缘过渡、局部空间雾和低坡出水槽；港端素墙改为真实分层，作业隔离件保旧路肩；首航远岸从整片跳出改为连续可见的岬湾和山脊。第40轮是出桥岩脚与原坡沙土的光材接点。原道路、沟、航线、环境光、计时和胜负规则保留。未测帧率，未宣称达到参考视频整体画质。

## 从源离线构建入口

在 releases/driving-r40-five-maps 用 Node 24 依次运行：

    npm ci --ignore-scripts
    npm run prepare:terrain
    npm run test:mission
    npm run test:parking
    npm run build:mission

地形读取仓库根 island-map/assets 的47项已核原料。外置原料可通过 npm run prepare:terrain -- "/path/to/original/island-map/assets" 指定。
验收生成地形 SHA-256：288b522449362074dfdc1d875db143e668a1320b15ec2c87baaa5da82ea6e3a4。

打开生成的 island-map/群岛追缉-五图联航.html。正式 HTML SHA-256：
e3d8be7e02c0131788b46bfe896250df5366f81af5cd19b7d47747c78205373c。

生成HTML、预制地形、依赖、测试记录、影像与试玩包不在源快照。依赖安装可需联网，构建后游戏不需联网。素材来源及改动：[本批](licenses/DRIVING-R40-ASSETS.md)、[前批](licenses/DRIVING-R30.md)。
