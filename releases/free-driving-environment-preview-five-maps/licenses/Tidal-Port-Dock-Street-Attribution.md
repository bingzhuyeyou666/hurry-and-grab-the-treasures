# 潮汐货港 B2 码头街视觉样板 · 第三方署名

## 港仓体量（4 栋 LoD 2.2）

3DBAG by 3D geoinformation research group (TU Delft) and 3DGI.
官方数据及授权：https://3dbag.nl/ ，https://docs.3dbag.nl/en/copyright/
许可证：Creative Commons Attribution 4.0 International，https://creativecommons.org/licenses/by/4.0/
来源：3DBAG 官方 Waalhaven bbox="89210,432640,89730,433045"，EPSG:7415。
查询：https://api.3dbag.nl/collections/pand/items?bbox=89210,432640,89730,433045&limit=10
本次上游响应大小 74,093 B，SHA-256 c03e3ca6f2bbd618b424cd2509201021f50586e865be51d60f32b15ddd341d6f。

选件：NL.IMBAG.Pand.0599100000098808、NL.IMBAG.Pand.0599100000765591、
NL.IMBAG.Pand.0599100000688120、NL.IMBAG.Pand.0599100000271754。

变更：抽取 LoD 2.2 各建筑外壳，高程转游戏坐标，相似比例适配、部分旋转、三角化、
重做屋面和墙材质、追加自制装卸门造型。未复制真实路网、商品、商标或使用私人资料。
合并资产中这四个源模型的衍生仍按 CC BY 4.0；本署名不把游戏其它源码和资源改许可。
未使用 3DBAG 的服务端或渲染器代码。

## 近景厂房与物理岸面

新增三处近景厂房为项目已有的本地网格复用，保留真实门、窗、卷帘和既有贴图。
上游为 James Ray Cock / Poly Haven 的 Modular Factory Facade，
https://polyhaven.com/a/modular_factory_facade ，CC0 1.0 Universal，https://polyhaven.com/license 。
既有来源/改作细节见 Tidal-Port-Warehouses-CC0-Attribution.md。样板不同地段使用不同屋体
与朝向，沿原有地块没有新增车辆可碰撞或可进入路线。
装卸铺面和新钢板材料的细粒纹基于项目已有 Concrete Floor 03 线性标记纹：
Matterfield（摄影）、Rob Tuytel（处理），https://polyhaven.com/a/concrete_floor_03 ，CC0；
抽既有 R49 红通道、裁调色并重组钢板接缝。钢板花纹不是独立实扫钢板。

五图 Ultra-Water 的许可证、第三方署名与原游戏已知限制都保留。此样板未动游戏水面 FFT、
岸线动力、真实塘/场站/甲板碰撞、坡道、原合法泊位或任务。

## B2 路面与真实岸墙细化

- Asphalt 02 原本是潮港沥青的底纹；改进区域在原道路同一批三角网上按材质分组，不复制路面。另取项目已收录 R45 纹理：Rob Tuytel，Aerial Asphalt 01，https://polyhaven.com/a/aerial_asphalt_01；Dimitrios Savva，Road Damaged Clean，https://polyhaven.com/a/road_damaged_clean。均 Poly Haven CC0 1.0。取已发布 R45 图集中真实扫描骨料与原 Asphalt 02 混合，做颜色与粗糙度并行渐入渐出；新增微法线是由该源图推导，不是现场轮胎物理或地面起伏。
- 岸墙来源：Charlotte Baglioni（摄影）、Dario Barresi（处理），Concrete Wall 008，https://polyhaven.com/a/concrete_wall_008，CC0 1.0。从项目已保留的原三岛合法 quay-near-pbr.glb 取 Concrete Wall 008 漫射与切线法线，裁减并制四种水线区调色。模型压顶、凹缝、护舷、梁边均原创、沿原东岸真实实体范围 x=80.5–123.5 / 站号 213.5–300.5。低位与水线碰撞外侧同 x=80.5；上方结构向包围内退，不在水中外加约束。没有改变海床、FFT、水物理或浮力。
- 陆地装卸台仅放在既有不可驶入的铺面、仓房保护侧和栏杆以外；两种主通行面、B2 入口及转艇坡道保持相同。
- 连续的三处原创钢结构雨棚有屋面、旧建筑锚点、实际横梁、雨水边和柱脚；其方案按实车视线
  选择，均在原实体护栏之外，不给玩家新的可行驶碰撞体。模型独立生成且作为视觉候选。
