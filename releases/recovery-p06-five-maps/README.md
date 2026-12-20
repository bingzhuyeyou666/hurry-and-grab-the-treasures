# 群岛追缉 · P06 恢复版（五图联航）

这是最后能从既有源包逐字节复建的 P06，不是 H21，也不含后续未验的驾驶候选。保留五张地图、空陆海换乘和旧档。P06 改善云脊水库 B2 离车登艇时的路牌遮挡；此前已收录的追捕规则、交接及维修可见反馈正常保留。先在旧版导出进度，再在新生成的离线页面导入；不要依赖不同文件路径的浏览器本地记录共享。

## 在桌面浏览器离线运行

使用 Node.js 24。从仓库根目录进入本版，然后安装锁定的依赖、从仓库原始素材生成地形，再构建：

    cd releases/recovery-p06-five-maps
    npm ci --ignore-scripts
    npm run prepare:terrain
    npm run test:mission
    npm run test:parking
    npm run build:mission

用桌面 Chrome 或 Edge 直接打开 island-map/群岛追缉-五图联航.html，无需联网。该 HTML 的 SHA-256 为

    eebef791c6a38271e6c12e2970e0990f1077756e8e83bfb9020b2929eb1c0b93

地形由仓库根目录的 island-map/assets 下既有 46 个原件生成（另含 1 份原来源说明参与核对），其 SHA-256 为

    288b522449362074dfdc1d875db143e668a1320b15ec2c87baaa5da82ea6e3a4

可向 npm run prepare:terrain 显式传入完整的源素材目录。第三方许可和来源见 [licenses/](licenses/)，专项素材另见同目录内的来源/署名说明。仓库不附生成的 HTML、地形、依赖、录像、私人资料或运行记录。本次已复查源码回归、原停车规则和普通离线云脊入口，未测试帧率。
