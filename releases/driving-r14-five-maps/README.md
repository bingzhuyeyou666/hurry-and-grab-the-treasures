# 群岛追缉 · 驾驶第 14 轮（五图）

这是已经验收的驾驶第 14 轮源代码快照，保留同一项目的原目录、历史和旧快照。
这版新增云脊水库三处回头弯的提前提示与实体路牌修正；原碰撞、计时、积分与档案不改。
它包含之前的原三岛驾驶镜头、潮港 ATV 和反制、无奖励换艇练习、末段回收提示及桥后街景。
不含尚未验收的山谷道路拓宽和摩托美术替换。

## 离线复建

在仓库的 `releases/driving-r14-five-maps` 目录使用 Node.js 24：

```sh
npm ci
npm run prepare:terrain
npm run test:mission
npm run test:parking
npm run build:mission
```

地形准备默认读取同一个仓库根目录的 `island-map/assets`。如果原料放在别处，用
`npm run prepare:terrain -- "/path/to/original/island-map/assets"`。
该脚本只读取输入：接受相同 SHA-256 的旧 `valley.json`，否则从已跟踪的原扫描与材质重建并检验，未通过不会覆盖原件。
离线 HTML、生成地形、依赖、存档与验收输出均未提交。安装 npm 依赖需联网，游戏运行不需联网。

生成的游戏入口为 `island-map/群岛追缉-五图联航.html`，已验 SHA-256：
`cfbb0bdc8e103aa508211b5ff15403409f69b28ecafeb1a2323483c6386c263d`。旧档若因离线路径不同未自动出现，请从旧版导出再在此版合并。
第三方许可、模型溯源和删减说明见 [licenses/](licenses/README.md)，没有对项目原创内容新增授权。
