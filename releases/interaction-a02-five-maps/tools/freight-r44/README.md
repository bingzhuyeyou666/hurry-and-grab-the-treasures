# 可选：重做 R44 用的原创供方资产适配
日常复建直接使用源码已有的小型 GLB，不需网络。这里仅供复做美术转换：将相应原始 CC0 文件放在一个目录，并验证下面三个源 SHA256。允许从作者版本固定的公开资产页手动下载，不运行网页中的任何脚本。须有本项目锁定的 Three.js 依赖，以及本地 Python、Pillow。不修改原作，输出到新的目录。
`node decode-basis.cjs /path/to/originals /path/to/work /path/to/project/node_modules/three`
`python convert-tevy.py /path/to/originals /path/to/work /path/to/results`
将验证过的 GLB 拷到 `island-map/mission/tidal/assets/r44`。中间 `*-probe.glb` 是不用纹理的检查件，不参与正式游戏。使用同版解码器与 Pillow 可逐字节复做；如果版本变化依 SHA 对比并复测图，不假定不同工具的 PNG 压缩完全相同。

| 原作者 tevy.dev 的固定源 | SHA-256 |
|---|---|
| https://tevy.dev/models/reach-stacker/v1/lod2.glb | 79d63d823556ac2fd310b1fd02e8451487292cc3447c78a602bc0cf91c7ab9c1 |
| https://tevy.dev/models/container-stack-40-ft-two-high/v1/lod2.glb | c04f678b8facabf6294a2a015e19200dc4d9edde35dcdfbfb03b926a755151ea |
| https://tevy.dev/models/shipping-container-20ft/v1/lod2.glb | f6c819cd319d2893df7c89ff7fe6d756a8f47e63d76b6aaaa51647a77b040d66 |
