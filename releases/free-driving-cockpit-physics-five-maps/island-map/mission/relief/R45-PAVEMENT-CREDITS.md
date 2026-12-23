# 原三岛 · 山谷公路 R45 沥青面
现有 AS 路网从 d331 到 d422 的原车道表面。原三角点和写入高度逐个保留，不加工路肩、不改行车宽度、摩擦、护栏、黄白线和箱障。两端平滑回接，驶出影响范围的路面使用原版。近处用真实颗粒、车轮带的磨光和少量老修补；补片跟原路弯向走，颜色和粗糙度一起变而不假装是真坑。原太阳、雾色、路灯和水面不改。
材质使用来自官方清单的 [Aerial Asphalt 01 / Rob Tuytel](https://polyhaven.com/a/aerial_asphalt_01) 与 [Road Damaged Clean / Dimitrios Savva](https://polyhaven.com/a/road_damaged_clean)；均 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。取两份的 Diffuse、Rough 1K 扫描，不用来源网页照片。真实源混合两级纹理，一张 RGB 图保存漫反射取值、粗糙度和微凹陷。一处材质路径，没有新的几何/渲染趟；不是宣称完整 PBR 或物理改造。原署名保留；见源码 tools/pavement-r45 的烘焙和 SHA 簿。
- [FHWA 沥青铺装表面识别](https://www.fhwa.dot.gov/publications/research/infrastructure/pavements/ltpp/13092/001.cfm)：维修补片、骨料磨光与沿轮带疲劳不是一回事；本游戏只表现表面观感，不模拟坑槽。
- [Epic 物理材质粗糙度](https://dev.epicgames.com/documentation/unreal-engine/physically-based-materials-in-unreal-engine) 与 [地表材质远近](https://dev.epicgames.com/documentation/unreal-engine/landscape-materials-in-unreal-engine)：粗糙度调反光的集中程度，远近用不同尺度读取。
- 私有参考原片 15–18 秒仅用于观察远近材质组织，没有直接拍公路。视频、同业游戏图与专有资产均没进游戏。

同一图集底部保留一块可重复的原始碎骨料微层，使用真实世界尺度且只在近处读第二次；两天气沿用原灯光和雾。
