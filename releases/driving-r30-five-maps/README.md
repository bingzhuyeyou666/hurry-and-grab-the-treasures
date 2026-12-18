# 群岛追缉 · 驾驶第 30 轮（五图联航）
本快照包含原三岛、潮汐货港、云脊水库、白礁泻湖和极夜灯湾完整可玩的离线追缉。空、陆、海规则及原五图存档兼容；离线路径换了而旧档未自动出现时，请从旧版导出，在新版导入。

从第 20 轮到本轮：实改桥后街区与货港岸桥；原三岛山谷指定路段实宽双车道并连同路肩护栏调整，潮汐货港原 ATV 窄门仍在；摩托近景、皮卡车头与镜壳、白礁岸屋、原三岛港墙、云脊山脊、极夜隧道、潮汐港水脚、登艇脚步和 AS 岩坡坡脚均有已实玩修改。第 30 轮新增的是可见的护栏外岩脚、排水切沟与和旧草坡的接合，不改变原路线/碰撞及障碍。此版不附性能或硬件跑分，也不等于 GTA VI 画质。

## 从源构建
需要 Node.js 24（精确验收使用 24.24.0）。在仓库的 `releases/driving-r30-five-maps` 目录依次执行：

```sh
npm ci --ignore-scripts
npm run prepare:terrain
npm run test:mission
npm run test:parking
npm run build:mission
```

`prepare:terrain` 从同仓库原根目录 `island-map/assets` 读取 47 项原始扫描与材质文件，不修改这些原件。也可传 `npm run prepare:terrain -- "/path/to/original/island-map/assets"`。本轮继承第 20 轮的规范地形，预期 SHA-256 为
`288b522449362074dfdc1d875db143e668a1320b15ec2c87baaa5da82ea6e3a4`。

打开生成的 `island-map/群岛追缉-五图联航.html` 即可离线玩。
已验 HTML SHA-256：
`c348b4e6a9b02562348173fb8217895113fc3c00806da255c536573723e03876`。
生成 HTML、地形、建成依赖和试玩记录不在仓库源快照里。安装锁定的 npm 依赖需要联网；开游戏不需要联网。

可单独复建 R30 地貌样本：

```sh
python3 tools/rebuild-ravine-field.py island-map/mission/ridge/assets/rock-face-02-cc0.glb /tmp/ravine-toe-heightfield.json
cmp /tmp/ravine-toe-heightfield.json island-map/mission/relief/ravine-toe-heightfield.json
```

素材作者、原始许可证和修改清单：[R30 增量素材](licenses/DRIVING-R30.md)、[继承素材与第三方库](licenses/README.md)。所有原项目路径和采用本轮之前的发布历史均保留。
