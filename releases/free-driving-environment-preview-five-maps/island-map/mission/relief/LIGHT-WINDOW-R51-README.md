# AS 出桥 / 谷坡的天空开口与地材连续性
程序样板来自关卡原 terrain(x,z)，不借用参考视频的图像、场景或专有资产。在 20 个方向重建地表与上方约 8 个单位的可见天空，区分直射、天光与地面反光。旧阴影图继续给出遮挡，不改太阳轨迹、相机、能见天气选择或增加全屏/阴影趟次。将已有砂土/风化岩材按实际坡度与暴露高度连续衔接，不更改模型碰撞、车辆与护栏。纹理沿用仓库已有 CC0 公开来源。
 
从项目根执行 `node tools/r51-sky/bake-sky-window.mjs` 可烘制原地势证据与同一 small atlas；生产构建直接读取已验入的表。
 
参考：[EA Frostbite 光照、天空与材质分离](https://media.contentapi.ea.com/content/dam/eacom/frostbite/files/course-notes-moving-frostbite-to-pbr-v2.pdf#page=38)、[Frostbite Terrain Tools](https://www.ea.com/able/news/frostbite-presents-at-gdc-2023)。取方法不复制示例。
