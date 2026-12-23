# 原三岛 R66：旧树冠空间厚度和受光

真键驾驶 AS366–450，风挡外靠右是一排已有模型，旧叶材把几何法线朝光两侧基本等价处理：细叶能看见，但外边、冠内和枝头受光相近。参考私人视频 15–18 秒：同一片林坡里冠顶、新梢、树冠内部和地表阴影不是一层贴图。只比较这一层关系，不照搬任何模型、画面、地图或引擎实现。

R66 为两份现有树冠网格（山路原 Poly Haven 针叶、岛树叶部分）及相同旧树的近远 LOD 编译一份紧凑的冠面方向／厚度顶点信息。26 个高度层取自原模型横截面，内部透光较弱，薄的外缘透光增加，粗漫反射和原叶法线继续在同一材质上；都按照原场景太阳方向与原阴影可见度评估，没增加投影、反射或全屏渲染。这是近似光学，不是每片叶子的物理光程。第一版共享着色让旧岩坡出现错误浅条，拒收；第二版把原地形完全隔离，但对亮暗的帮助局限在薄叶，亦未当作成品。第三版另外从已有扫描树的真实根位和冠幅提取受光截面，给现有坡面补低频的接地暗部和长短方向投影，压低已有阴影处的额外直射扣减，避免叠黑；只在受保护道路以外，公路、护栏和水面不取样。它不是实时几何投影。树根、叶片剪影、枝条、实例位置、能见范围、路宽、天气、天空、水面及所有判定不改。

- [Guerrilla 真实开发分享：Between Tech and Art / The Vegetation of Horizon Zero Dawn](https://www.gdcvault.com/play/1025066/Between-Tech-and-Art-The)，借光线与林冠空间层次的思路。
- [NVIDIA / SpeedTree 主创 GPU Gems 3 章节](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-4-next-generation-speedtree-rendering) 和 [Epic 的 Two Sided Foliage 文档](https://dev.epicgames.com/documentation/en-us/unreal-engine/shading-models)，只参考薄叶受透光、不对厚物同样着色，以及粗枝冠方向与近景法线细节分开。
- 仅复用已打包的 [Island Tree 02](https://polyhaven.com/a/island_tree_02) 与 [Fir Sapling](https://polyhaven.com/a/fir_sapling)，原作者 Rico Cilliers、Rob Tuytel，CC0。没有新下载资产；近远模型剪影没有重建，因此与私人原片的密度、地面阴影细节仍有差距。帧率未测，仅做视觉、可玩和逐字节复建。

第四版在原针叶根位上有限改变植株轮廓，已真实到 AS450 探查；底部稀疏杆状轮廓与第三版几乎不能区分，不合入。通过范围只到第三版实拍可辨的坡脚及树底落影；不称从根本上改了林区剪影。
