# R50 原三岛泊位木构与触水

木色各 32×32 样本来自本项目早已留存的 `quay-near-pbr.glb` 内，同一作者的板材和桩材原漫反射图，不增加外部请求或贴图采样。作者：Rico Cilliers；Poly Haven [Modular Wooden Pier](https://polyhaven.com/a/modular_wooden_pier)；[CC0](https://polyhaven.com/license)。早期 GLB 的供料与照片模式用法记录在同目录 `sources.json`；本轮的程序木构不复制该 GLB 型面，重新排布承重关系与旧接缝，痕迹只依据本地动浪、同一支承坐标和天空方向。没有使用参考视频图片或专有游戏素材。

- 旧砖箱不再可见；主平台、过渡窄段和旧踏步平面、走姿、艇控与安全条件不改。水线下支承贴合原始海床高度，没有变化浮舟、可行区域、潜深或玩法。
- 旧土和水下判定不更新。只在原三岛海面 shader 的已存在通道内做在桩和踏板附近的局部遮光与轻破水。原独立港区摄影、水体回退选项和影子趟数照旧。
- 材质烘制：`python3 tools/r50-timber/bake-r50-timber.py`（Pillow；游戏及 JS 构建无需 Python 或 Pillow，带已烘小表）。板材资料完整哈希见烘制脚本，执行只读取现有 GLB。
- 结构关系的非游戏素材参考：[WBDG / UFM Waterfront Construction](https://www.wbdg.org/dod/ufc/ufm-4-151-10)；光学参考：[Epic Single Layer Water](https://dev.epicgames.com/documentation/en-us/unreal-engine/single-layer-water-shading-model-in-unreal-engine)。未复刻推荐图或参考视频画面，也不声称使用这些引擎的渲染器。
