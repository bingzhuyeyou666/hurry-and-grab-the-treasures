# 群岛追缉 第⑬轮：原三岛桥头进城的三处真实门面

保留开车体验、原三岛桥、HF 修造铺和其它地图。仅在原模拟格点 (510,350)、(525,345)、(540,370) 分别替换处于真实追尾/驾驶窗前的三座占位盒。三件是两个合法包的真实窗、檐、墙围和卷闸组合，不是大面积重新上色。复用原三岛天气；首次解码未完成或失败时画原三座占位，其他所有地块 RNG 顺序、原影图、车道/物理、道具/护栏不变。

### 运行时

只复制 candidate/island-map/mission/urban 中：
- hf-near-street.mjs, assets/hf-street-three.glb
- HF-STREET-CREDITS.md, street-fit.json, street-placement.json（后两份只用于验收，运行不加载）

在 R12 原三岛 island-map/land.js 应用 hf-three-lots.patch；若主线已有其它改动，请合并，不要覆盖整文件。动作、声和地图协议无需新增项。原三岛图的 build 返回 nearStreet，异步资源应以 await nearStreet.ready 或 nearStreet.stats().phase 已 ready 才取新图。保持晴天、时间、车眼位、窗口尺寸，和旧 R12 真实对图。失效时保三旧盒并返回 fallback，现场不消失。

最终 GLB (2,033,884 B)： d7a7d061ef38209ba3d72c7fe49317c29117afee1d5949a7b673102e1b19d4a3。20,935三角，以原网格约138,941三角做主为共面减面（85%）。1材质/两嵌入JPEG/3绘制单位（439,344 和 545,028 B），原真实法线8张。实际门槛按正立面前方旧表面 +.027u，高程依次 2.7070、2.7362、2.5770u。三个变换后完整包络对原路连线+宽度的保守净距 2.095u、2.235u、1.691u；与既有 HF 修造铺台最窄 >1.166u。实际普通车窗受原车 A 柱遮挡；不是全城更新。

### 可复现

项目机器此前保存 r26-city-bridge-reuse/intake 的官方文件，目录不在手时手动运行 python prepare-originals.py 可根据这里的官方两份 hash manifest 拉回精确 CC0 图片和网格（文本/二进制/图片；不运行任何第三方脚本）。或者 HF_SOURCE_SNAPSHOT 指向对应目录。运行：

1. python author.py 产生原组合、原始中间 NPZ。
2. blender -b -t 5 -P reduce.py（使用 Blender 4.3.2）局部共面和纹理边缘保护减面。
3. python author.py --polished 重组高压缩的真实两图集GLB。
4. python verify.py 自原R12导出的 site-probe.json 与同路眼位 baseline-poses.json 检验，或 node probe.cjs 从同一R12项目重建场景原标高；检查GLB和零干涉。无脚本自动浏览器。
5. 可编辑三件在 HF-Street-Editable.blend（两图已嵌入）。render.py 产生三个确实可见凹窗、砖和卷门的隔离图，不等于游戏性能。最终真实图、5个地图和性能回归由主线完成。
