# R47 B2 CC0 岩材复建
现成的 768×768 游戏图已经嵌在项目中，正常试玩和构建完全离线。若要重做图集，从 raw.json 的 Poly Haven 官方 CDN 取三份 1K 源并存为所列 local 名，随后执行 python bake-maps.py RAW_DIR OUTPUT_DIR（需 Pillow、NumPy）。脚本先核每份原始文件的长度和 SHA-256，再转码 Diffuse、GL normal 的 XY 与 ARM 的 AO/roughness，不使用位移或金属通道。作者 Rob Tuytel、Aerial Rocks 02，许可 CC0，正式来源见关卡中的 R47-B2-SURFACE-CREDITS.md。
audit-field.cjs 和 prove-tree-ledger.cjs 分别用于审核现有高程／根部遮蔽和旧/新放置台账；它们不是构建依赖。普通复建不安装 Python 图像工具，也不需要下载贴图。
