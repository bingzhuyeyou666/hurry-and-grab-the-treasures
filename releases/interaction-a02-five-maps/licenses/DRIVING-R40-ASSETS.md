# 驾驶五图 · 第31–40轮第三方素材和改动

先前许可与清单见[第21–30轮](DRIVING-R30.md)。这些记录不会另外许可项目人物、代码或原创美术；第31–40轮无其他游戏截图、音频、地图、专有素材或参考影片进入源树。

| 轮次／用途 | 实际素材与原作者 | 本品改动与范围 |
|---|---|---|
| 31、32 城区基座及真实海雾 | 继承 [Modular Urban Apartments Facade](https://polyhaven.com/a/modular_urban_apartments_facade) 和 [Modular Factory Facade](https://polyhaven.com/a/modular_factory_facade)，James Ray Cock / Poly Haven [CC0](https://polyhaven.com/license) | 新基座为原创，继承原建筑门窗檐口及贴图；同色域海雾，不改市政道路。见[基座](../island-map/mission/urban/HF-GROUND-R31-CREDITS.md)、[立面雾](../island-map/mission/urban/HF-FOG-R32.md) |
| 33 原三岛玩家摩托艇舷体近景 | [vinish.dev Jet Ski](https://vinish.dev/free-3d-models/boats)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，[原GLB](https://models.vinish.dev/boats/jet-ski.glb) | 抽取原外壳采样剖面，拟合项目旧艇鼻，移除来源品牌，复用原涂装材质，保原眼位、水线及操控；[原文件SHA、改动、署名](../island-map/mission/fleet/WATER-SKI-R33-CREDITS.md)。原作者未背书。 |
| 34 短桥岩脚、35 林缘 | [Rock Face 02](https://polyhaven.com/a/rock_face_02)，原作者 Dario Barresi，Rico Cilliers 处理扫描，[Poly Haven CC0](https://polyhaven.com/license)；继承 Fir Sapling、Island Tree 02、Fern 02、Grass Medium 01、Shrub 02 | 从现有扫描高度场重排地表，重新定位既有植被锚。见[岩脚](../island-map/mission/relief/BRIDGE-BANK-R34-CREDITS.md)与[林缘](../island-map/mission/relief/WOODLINE-R35-CREDITS.md) |
| 36 空间薄雾、37 短桥沟槽 | 自有视觉实现；复用原授权材质 | 局部大气与真实高程着地的排水槽，保既有原件、规则、水和道宽 |
| 38 码头作业端墙与隔离 | Amal Kumar / [Concrete Road Barrier 02](https://polyhaven.com/a/concrete_road_barrier_02)，[Poly Haven CC0](https://polyhaven.com/license) | 原始几何和UV漫反射派生成顶点色，减面、缩放适配泊位。见[原GLTF/BIN/漫反射hash](../island-map/mission/harbor/port-barrier-r38-source.json)、[完整改动](../island-map/mission/harbor/R38-port-approach-CREDITS.md)，可用 [原件重制脚本](../tools/bake-barrier-r38.py) |
| 39 远岬、40 岩脚光材 | 继承 [USGS 3DEP](https://www.usgs.gov/3d-elevation-program) 公共领域高程；Amal Kumar / [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) [Poly Haven CC0](https://polyhaven.com/license) | 原数字高程裁片在虚构坐标中重组连续远岸；R40 用原材质和严格按局部坡面计算的接触图。见[远岸](../island-map/mission/relief/R39-COAST-CREDITS.md)和[坡脚](../island-map/mission/relief/R40-SLOPE-CREDITS.md) |

[原 USGS 裁片记录](assets/USGS-原始裁片记录.txt) 保留。构建沿用仓库根 47 项既有原始地貌/材质输入，不重复提交预制地形大文件。原三岛桥梁沿用 vinish.dev [Suspension Bridge](https://vinish.dev/free-3d-models/bridges)（CC BY 4.0），取原塔墩、缩放重立/锚点适配；[原完整署名](../island-map/mission/urban/ASSET-CREDITS.md)。其他许可随原模型及源码保留。
