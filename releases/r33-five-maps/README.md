# 群岛追缉 · 出港水面连续版

解压双击《群岛追缉-五图联航.html》。可在「设置」选「标准」或「清晰」，打开原有 **原三岛 · 新港区与水光学（试验）**，到码头换艇后加速驶向外湾。原设置仍默认关闭，不覆盖旧存档；不同解压目录可先在旧版导出，再合并导入。流畅、减少镜头动效和使用轻量海面均保留原画面。

- R32 码头真实倒影、浅底两个本地渲染通道在离港镜头跨过30游戏单位时一齐释放，旧版水色会一帧从浅青灰跳到深蓝。新版在引擎释放之前按镜头距离逐渐把真实水下采样交给同一组浅深吸收、散射和世界波方向；中远海保留逐渐过滤的法线，同一太阳高光不过度闪。原近码头实际倒影仍在，未增加原渲染通道或延长其工作范围。
- 保留原艇、尾迹、岸浪、立体溅水、导航、水深与碰撞，其他四图不改。101组同机位实拍中，切换时固定船侧水域平均RGB跳变 27.27→1.29（0–255 取值；只是该水域的一帧跳变，不是通用画质分）。片中按每0.1游戏秒采集真实帧，不是设备帧率。
- 普通离线入口真实键盘、原关卡真实移动/换乘/暂停、旧存档、同物超时重试与唯一100点收藏通过；130项测试、独立停车和解包后字节级复建通过。流畅、减少动效、轻量海面开/关实拍逐像素一致。0 HTTP/JS/GL错误。SwiftShader只用于本次640×360成本筛选，未测 Windows 硬件。没有全场实时倒影，没有移植引擎，不声称达到 GTA VI。
- 参考 [Rockstar 港口片段](https://www.rockstargames.com/VI/trailer-2) 和[开阔浅海](https://www.rockstargames.com/VI/trailer-1)（分开的公开镜头，不声称原片是一条连续航程或推断其算法）；实现视效根据 [Epic Single Layer Water](https://dev.epicgames.com/documentation/unreal-engine/single-layer-water-shading-model-in-unreal-engine) 的透射、散射和反射分离以及 [Guerrilla SIGGRAPH](https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-Water-Malan.pdf) 波形/岸线层级。未导入参考片或商用资产；既有码头许可随源码保留。
  
## 在同一仓库构建这份 R33 源快照

原根目录与 R21/R26 快照维持不变。R33 依赖同一仓库根下既有的 `island-map/assets/` 原始素材（或经校验的旧地形）。此目录不跟踪生成地形、离线 HTML、依赖、存档或测试结果。
  
在 `releases/r33-five-maps` 中使用 Node.js 24：

```sh
npm ci
npm run prepare:terrain
npm run test:mission
npm run test:parking
npm run build:mission
```

分开存放原始素材时，改用 `npm run prepare:terrain -- "/path/to/original/island-map/assets"`。地形工具只读取原料，从已有 Poly Haven CC0 源扫描和材质在本地复算；校验旧地形或成功复算后才安装，不改写原料。

在桌面 Chrome 或 Edge 打开生成的 `island-map/群岛追缉-五图联航.html`。已验离线入口 SHA-256：
`279c6fb3e86385fee4c74e2b174a34d5b1a10328daf96187891d2813aa6b7b39`。游戏运行无需联网，重装 npm 依赖需连接 npm registry。第三方许可与新增资源来源见 `licenses/`。
