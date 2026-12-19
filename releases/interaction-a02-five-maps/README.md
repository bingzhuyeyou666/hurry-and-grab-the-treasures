# 群岛追缉 · 交互动画 A02

本版在已发布的 A01 上，新增原三岛的两项实玩视觉反馈。A01 的海上回收、维修包和上艇动作仍然保留；五地图原玩法与旧档格式不变。本版不包括内测画质 R51–60。

- **目标皮卡损毁**：25% 耐久仍是预警，不触发损毁；原判定耐久为 0 且确实截停后，先失去动力，随后原车尾板分阶段内折，右尾灯熄灭，少量碎屑和淡尘散完，保留受损外观直至本局结束。原车轮、座椅与宝物锚、实际车辆位置/接触、自动回收范围及积分规则均未改变；玩家普通碰撞熄火不会套用目标损毁表现。不是车辆爆炸，也不新增攻击机制。
- **路线扫描器**：已取得并确实使用原扫描器后，原来允许识别的实际障碍牌显示与原提示一致的左右绕行箭头，边框短扫一次，道具槽读条对应原本剩余的 9 秒。不会扫描其他路段，也不扩大旧检测范围；空槽、无法扫描时不会触发。减少动效保留车尾静态损毁、可读箭头和剩余时间，不播放碎屑、淡尘或扫过效果。

## 离线重建

使用 Node.js 24，从完整仓库根进入 releases/interaction-a02-five-maps：

```sh
npm ci --ignore-scripts
npm run prepare:terrain
npm run test:mission
npm run test:parking
npm run build:mission
```

准备地形读取并验证同一仓库根的 47 个原始地形文件。用 Chrome 或 Edge 离线打开生成的 island-map/群岛追缉-五图联航.html；切换目录时可从旧版导出存档再导入新版。

没有新增可分发外部资产、外部依赖或影片；许可与作者名单沿用 A01 及第 50 轮。可选动效参考 [W3C 动效说明](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)，车辆变形使用已有模型与原引擎的 [网格变形权重](https://threejs.org/docs/pages/Mesh.html)。未测帧率、帧时或硬件性能。

生产 HTML SHA-256：35e24b4bdaa529c941eaf1fddd52a0e635589865c944dd8ebb4dc17baf0f36ea
