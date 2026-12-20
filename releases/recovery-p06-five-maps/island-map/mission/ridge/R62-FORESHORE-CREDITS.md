# R62 云脊水库东岸
用户私有样片 27.30 秒：近处真实岩台和植被背后还能分别辨认中距离坡壁、远崖和空气。35.75 秒：岸壁体积在经过时由侧面拉开，自身水线／雾线并非覆盖整片。只观测，不推断原片技术，不复刻其地图或资产。
R61 锁版用真实键盘走观景线、登艇、转向顺流线，海站号 171/207/233/254/270/286/304/327/362，原东侧在拱桥前后的右岸常由长绿坡直接切入水——水线以上没有侵蚀台和前后可分的岩体。其对照实际全画幅存 evidence。
[USGS Fern Ridge Lake 水库地貌](https://pubs.usgs.gov/publication/dr1215/full) 区分水库岸坡、岸线与沉积区域，水位变化和波浪影响岸脚。
[美国陆军工程兵团 Lower Snake River，附录 N](https://www.nww.usace.army.mil/Portals/28/docs/library/2002%20LSR%20study/Appendix_N.pdf?ver=2019-05-03-132615-310#page=42) 以侵蚀坦台、岩裂与波浪/坡脚作用校正东岸的剖面关系，并未复制实地特征。
[Epic Mesh Terrain](https://dev.epicgames.com/documentation/unreal-engine/mesh-terrain-in-unreal-engine) 的地形形体应先于纹理；本项目仍用已有 Three.js 场景。R62 V1 现有授权扫描罩上岸坡，在实航画面出现过亮壳与边缘悬空；明确拒收，改为取真扫描埋入同一连续网格，所有水流物理和地图规则不变。
[Rock Face 02](https://polyhaven.com/a/rock_face_02) 原作 Dario Barresi、处理 Rico Cilliers，[Poly Haven CC0](https://polyhaven.com/license)。既有游戏资产本地 SHA e56b2d26635a2690b73eff0a3a3b5ed52f0c9e847f475233084240c730030168。没有再下载、引入图片或增加运行时第三方。

最终本没有覆盖在旧地表上、也无新增模型。以 Rock Face 02 扫描的三角深度生成一张仅供 CPU 的 76×61 形体数据，并将两段斜切岸面并入原三角地貌。第一张整体方案在水面视角悬空且过浅白；第二张仅几何台能落地但发黑，均未收录。最终绑定原样本光雾，并复用已加载的 [Aerial Rocks 02](https://polyhaven.com/a/aerial_rocks_02)（Rob Tuytel，Poly Haven CC0）色/法线/粗糙度。真有新坡面和暗侧，不是水光滤镜；保持北桥墩的空隙。原两航路、航标和一切碰撞物穏定；水深、浪、尾迹和时间参数未改。岩面近看仍可见网格尺度和纹理重复，本轮不宣称达到参考片细节或真实水蚀模拟。未测帧率。
