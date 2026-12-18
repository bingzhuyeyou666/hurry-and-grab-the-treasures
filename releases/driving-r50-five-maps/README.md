# 群岛追缉 · 驾驶第50轮（五图联航，可离线复建）
 
重建原三岛、潮汐货港、云脊水库、白礁泻湖与极夜灯湾。第41–50轮的最终详细改动见验收交接方案；不收录私有录像或测试样片。第三方资产保留项目中的来源与再分发协议（CC0 / CC BY 4.0 / 公共领域，按相应出处注明作者和协作）。
 
R50 的原三岛低泊位换用带实际木桩的开放承重结构；保踏面、楼梯、换乘、航线与旧存档。水面只在泊位桩脚接触处加轻微遮光及动浪破水，海水判定和其它地图不变。R41–49 的下水点/白礁岩入水/极夜检修廊/货港作业轨/山谷柏油/水库尾流和树脚/极夜雪岩/迫降接驳一并保留。

本轮木色采样自 Rico Cilliers 的 [Modular Wooden Pier](https://polyhaven.com/a/modular_wooden_pier)（Poly Haven，CC0）。R50 来源详见 `island-map/mission/harbor/R50-TIMBER-CREDITS.md`。其他既有授权详见 `licenses/` 与对应素材来源，不将外部参考图像视为可分发资产。

从完整 Git 仓库根进入 `releases/driving-r50-five-maps`，用 Node.js 24：
 
```sh
npm ci --ignore-scripts
npm run prepare:terrain
npm run test:mission
npm run test:parking
npm run build:mission
```
 
标准构建使用这个版本目录下的资源与完整仓库根的47份地形原件；脚本验证输入，不依赖人工导入地图、云端或别的版本的生成文件。打开运行产物 `island-map/群岛追缉-五图联航.html`；离线浏览器保存原进度可先从旧版导出、再导入这里。
 
生产 HTML SHA-256: e00fac2a9a81ff898acb3e7700120689a38bfcf5dd464cb143605f7a69288536
 
本阶段未验证帧率、帧时或硬件表现，也不宣称外部参考视频的质量已经达到。未复制任何商业游戏的地图、图像或其他资产。
