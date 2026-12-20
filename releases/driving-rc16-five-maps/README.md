# 群岛追缉 · 驾驶 RC16（五图联航）

此版从 P06 起累积经过验证的驾驶修正，不含尚未验收的候选。原三岛皮卡刹停后不自动倒车，停稳并松油才接受掉头；艇起步、滑行、低速转向更连贯；码头短按换乘有效，过场前方向键不会在登艇时突然转向；首段飞机横移平滑回正。潮汐货港飞机在油门与刹车同按时，保持原本刹车力度，并可同时转向；松刹即可恢复加速。

五图、空陆海换乘、既有追捕规则及旧档保留。先在旧版导出存档，再在新版导入。浏览器不会自动共享两个不同本地文件位置的进度。

## 离线构建

用 Node.js 24，在本仓库根目录运行：

    cd releases/driving-rc16-five-maps
    npm ci --ignore-scripts
    npm run prepare:terrain
    npm run test:mission
    npm run test:parking
    npm run build:mission

用桌面 Chrome 或 Edge 打开 `island-map/群岛追缉-五图联航.html`。生成 HTML 的 SHA-256：

    cdc00435f189ab1332be2d05ccdf1659f3cfee3ae7e01a907b9a353f993afe54

地形来自本仓库根目录 `island-map/assets` 的 46 个已有原件（另核对原来源说明）；`prepare:terrain` 也可接收原件文件夹的显式位置。预计地形 SHA-256 为：

    288b522449362074dfdc1d875db143e668a1320b15ec2c87baaa5da82ea6e3a4

许可证与素材出处见 [licenses/](licenses/) 及各自资源说明。本版不跟踪生成的 HTML、地形、依赖、录像或测试结果。五图与旧档通过受控流程回归；普通离线入口无调试钩子验证到潮港空段（实际按 W、S，松刹恢复加速），不等于五图都以普通方式通关。未测试帧率。
