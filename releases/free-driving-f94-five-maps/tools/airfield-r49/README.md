# 原三岛 A 跑道材质复建
普通运行与源码构建已经带成品，不必联网。可用 raw.json 的官方 CDN 项目、对应文件名与校验 SHA 下载，仅需这两份输入，Python/Pillow 运行：
 
```
python tools/airfield-r49/bake-r49.py /your/official-inputs island-map/mission/relief/assets/a-concrete-scan-r49.png
```
 
RGB 分别是漫反射灰阶、真实粗糙度及 AO。下载及重制素材均为 CC0，作者见 `island-map/mission/relief/AIRFIELD-R49-CREDITS.md`。不触旧地表碰撞或航线坐标。
