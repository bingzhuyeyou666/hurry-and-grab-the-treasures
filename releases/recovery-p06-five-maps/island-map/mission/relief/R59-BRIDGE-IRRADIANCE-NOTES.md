# R59 原三岛红桥的同一份阴影
原桥、缆、路面和山坡已进入原 2048×2048 深度图，过去供陆面用的阴影到水边突然消失。现原三岛驾驶经过红桥有效站段时，旧水面按世界位置计算同一原深度图投影。四点深度比较和接收区过渡让邻接水域受光，照不到的水面只去掉一部分原本没有遮挡的直照份额，保留来自现有天空颜色的回填和原有波纹。移动镜头并不投影形状；车到前后角度之间纹理仍锚定真实世界原遮挡。陆路暂停保持同状态，驶离桥及海段恢复原样。雾天保持原雾，避免在柔光环境盖硬影。

没有改天光、地面/道路、车、旧阴影方向、导航或船段水物理；不是画出的水面阴影贴图、反射统改、体积吸收或新增水体。光照在既有水面材质完成，不增几何、贴图或渲染趟。建模素材和来源没有变化，原桥的署名仍随源码。

制作依据仅一手资料的通用方法：[Microsoft 阴影深度图](https://learn.microsoft.com/en-us/windows/desktop/DxTechArts/common-techniques-to-improve-shadow-depth-maps) 与 [四采样 PCF](https://learn.microsoft.com/windows/win32/dxtecharts/cascaded-shadow-maps)、[Epic 水材质散射与吸收技术说明](https://dev.epicgames.com/documentation/unreal-engine/single-layer-water-shading-model-in-unreal-engine)、[Filament 线性光照](https://google.github.io/filament/Filament.md.html)；没有复制代码或引入这些引擎。画质私人参考仅作制作比较，没有出现在包内。没有做帧率、帧时或硬件测试。
