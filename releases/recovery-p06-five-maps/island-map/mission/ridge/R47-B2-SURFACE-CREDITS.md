# 云脊水库 B2 · 坡面与根际的光影
- 用户参考 15–20 秒可见裸岩转折和树下形成分开的亮暗层，没把整座坡一并压暗。只参考构图/体积，不复用其资产、推断其管线或分发私有视频。
- Epic [Bent Normal Maps](https://dev.epicgames.com/documentation/en-us/unreal-engine/bent-normal-maps-in-unreal-engine) 和 Google [Filament 间接照明／AO](https://google.github.io/filament/Filament.md.html)：区分主灯与局部间接遮蔽。本轮没有照搬这两套引擎：根据现有三角高度场的局部坡向、面对地形的地平线以及实有冠层/根际尺度，减弱当地间接光。
- [Aerial Rocks 02](https://polyhaven.com/a/aerial_rocks_02) · Rob Tuytel · [Poly Haven CC0](https://polyhaven.com/license)。使用原 1K Diffuse、GL normal、ARM 的 AO/roughness。转码并打包服务现有物理材质。未用位移图或改变地形几何。官方源与摘要在 tools/ridge-r47，不需要线上访问才可运行。
- 局部待保留原岩土与草，范围外仍走旧光照。每顶点四个归一化数据字节，只在目标坡面加两次本地材料采样；少数已有树在原组拆分，沿用同一网格与矩阵、同一LOD分组中心，参与既有主灯阴影图；没有新的光源、全景阴影趟或后处理。不改阳光、雾、色调、已有草树与模型位置、道路标线护栏、水流、艇尾和引擎规则。
