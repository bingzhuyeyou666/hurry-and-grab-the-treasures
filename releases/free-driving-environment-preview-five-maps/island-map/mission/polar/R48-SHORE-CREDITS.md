# 极夜灯湾沿岸积雪与石棚
本轮只涉及出隧道后下山转向码头及入水起航的两个岸脚。既有隧道、检修廊、灯塔、船灯形状、海面、水碰撞、路面和原护栏不变。
 
- Rob Tuytel，[Poly Haven Snow 02](https://polyhaven.com/a/snow_02)，[CC0](https://polyhaven.com/license)。使用官方 1K 漫反射亮度、表面高度与 OpenGL 法线 XY，缩为 512×512 合并四通道；可按源码 `tools/polar-r48/` 重建。原地材 Rocky Terrain 02 继续沿用。
- Dario Barresi / Rico Cilliers，[Poly Haven Rock Face 02](https://polyhaven.com/a/rock_face_02)，CC0。六个短岩棚复用 R34 已随游戏提供的 `ravine-toe-heightfield.json` 扫描衍生标高。依原三角地形形成的裙边埋入地下，不复制其他游戏的地图或材质。
- 研究：[Epic 关于基于表面朝向的分层材料](https://dev.epicgames.com/documentation/unreal-engine/creating-layered-materials-in-unreal-engine)、[Epic 地形材质的基于高度过渡](https://dev.epicgames.com/documentation/unreal-engine/landscape-materials-in-unreal-engine)、[Unity Terrain Lit Material Inspector](https://docs.unity.cn/Packages/com.unity.render-pipelines.high-definition%4017.6/manual/terrain-lit-material-inspector-reference.html)。借用世界坐标、坡向及相对覆盖高度相结合的原则。本作未改用上述引擎，不复制示例资产；也不推断用户提供视频的引擎或实现。
 
局部作用于原地形材料的雪粒、表面起伏及透出的碎露岩。新石棚使用同一地材和现有灯雾，与原土相交；不是在屏幕上贴滤镜。只加入一组岩棚几何，不加渲染趟，不改变既有背光或扫灯设定。本轮未作帧率、帧时或硬件测试。
