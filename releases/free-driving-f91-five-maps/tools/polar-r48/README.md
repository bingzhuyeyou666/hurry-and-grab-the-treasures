# Snow 02 双通道野外数据与表面采样包
Rob Tuytel / Poly Haven / CC0。参见源码同地图 `R48-SHORE-CREDITS.md`。
普通打包已包含 512px 结果，不需要联网。
 
要独立重烘资产：从 raw.json 的 Poly Haven 官方 CDN 取三个 JPG，严格使用标注文件名，检查 SHA256，再用项目构建之外的 Python/Pillow 运行：
 
```sh
python tools/polar-r48/bake-snow.py directory-of-originals island-map/mission/polar/assets/snow-drift-r48.png
```
 
RGBA = 雪高度、亮度、原法线X、原法线Y；Three 纹理关闭 sRGB 转换，基于原坐标和坡向调制，不将其当真实雪深场；局外材质原样。
