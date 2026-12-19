# 群岛追缉 · 交互动画 A01
本版本只在已发布的驾驶第 50 轮上叠加原三岛四项交互表现。五地图、全部旧碰撞、计时、按键和存档规则仍与 R50 相同。不含内部 R51–59 画质改动，也不包含 R60 候选。

- 外湾目标耐久归零时，实际目标艇短暂偏摆后安静停止；只是显示，旧规则仍立即失去动力，不改艇的位置、碰撞或回收距离。
- 原判定回收成功后，以近景展示本局真实 3D 藏品沿两艇后方有净空的路径，从对手的承载锚点移到自己的承载锚点；没有足够空间则直接显示结果。分数入账和收藏按钮没有等待动画；“跳过回收动作”可以立即定格，低动态直接显示结果。不是角色手抓，不增加抢夺操作。
- 成功使用原道具“维修包”才显示真实的耐久增加量，以及前后读数与补入仪表格。满状态拒用、不消耗时不会出现假修复。未替换原扫描器 / 幻影逻辑。
- 在既有的原三岛码头上艇动作里，踩上脚窝到坐稳时，艇稍沉随后复位。演员通过原锚点随同真实船体，原 6 秒及交还操控时间不变。低动态不添加摆动和下沉。

驾驶规则仍相同：在外湾，F 或你自己后设的动作键仅触发游戏内原有虚构失力反馈；失力后 8 米内自动回收，不需要再按 F。不添加真实武器机制、新道具、新奖品、额外计时或失败消耗。

## 离线重建
用 Node.js 24，从完整仓库根进入 releases/interaction-a01-five-maps：

```sh
npm ci --ignore-scripts
npm run prepare:terrain
npm run test:mission
npm run test:parking
npm run build:mission
```

prepare:terrain 用同仓库根的 47 份原始地形素材，生成校验值固定的原 R20 地形。把生成的 island-map/群岛追缉-五图联航.html 用 Chrome 或 Edge 离线打开。路径变化时建议在旧版导出存档、新版导入。

本轮没有新增可分发美术、录像、外部资源或依赖，继承第 50 轮已附的所有许可 / 归属（包括 licenses/、各资产旁 CC0 / CC BY 4.0 / 公共领域文件），不附开发过程。参考了 [Three.js 世界锚点](https://threejs.org/docs/pages/Object3D.html) 和 [W3C Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions) 的可减少动效做法；并不声称 WCAG 整体认证。本轮没有测帧率、帧时或硬件性能。

生产 HTML SHA-256: 9315c3a799053b8c9ea8c2e31053e9ab0c9a82a46e5a2b17d142630d116d11ac
