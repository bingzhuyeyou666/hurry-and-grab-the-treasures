# R45 中近景路面烘焙
正常复建直接使用源码内的小型 PNG，不需联网。若要重新生成，创建独立工作目录，从官方链接取四个 1K JPG，把本工具同目录的 raw-sha.json 复制到该目录。运行：python bake-road.py /path/to/raw /path/to/staged/as-pavement-r45.png 。需 NumPy 与 Pillow。脚本校验所有源，不改原图。游戏运行中不会自动下载。
- [Aerial Asphalt 01](https://polyhaven.com/a/aerial_asphalt_01)，Rob Tuytel、CC0，官方清单 https://api.polyhaven.com/files/aerial_asphalt_01
- [Road Damaged Clean](https://polyhaven.com/a/road_damaged_clean)，Dimitrios Savva、CC0，官方清单 https://api.polyhaven.com/files/road_damaged_clean
- 成品新增的一张数据图由四份实际扫描烘焙，保存路面颜色、粗糙度和微凹部参数。
- 图集前 1776 行保存沿路的长幅材料，末 256 行是真扫描的可重复骨料（含边缘扩展）。可分别编辑粗尺度的补铺/车轮印以及高频真骨料。
