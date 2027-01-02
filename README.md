# 群岛追缉

**当前试玩：五图电影渲染与地表材质升级，第二阶段回归版。** [完整启动及操作说明](releases/free-driving-environment-preview-five-maps/README.md#启动最新版)。原位更新原有发布目录，保留历史。

下载完整仓库，安装 **Node.js 24**，进入 `releases/free-driving-environment-preview-five-maps`，依次运行 `npm ci --ignore-scripts`、`npm run prepare:terrain`、`npm run build:mission`（Windows PowerShell 使用 `npm.cmd`）。用桌面 Chrome/Edge 打开该目录内 `island-map/群岛追缉-五图联航.html`；不使用旧分离入口。

**飞机默认全鼠标驾驶**：横移真实转向，上移抬游戏机头、下移低头，可设置反转；松手默认保持姿态，滚轮选择加速/巡航/减速。设置 → 飞机操控 · 鼠标灵敏度默认展开，横向推荐40%、俯仰推荐35%，可独立拖动滑条或直接输入5–200%。同模式飞行暂停调节后继续即生效；以往明确保存的灵敏度保持，可一键选择推荐舒缓或恢复默认。键盘保留技能、视角、合格交互、暂停等；旧键盘主控与原鼠标兼容可选。若普通电脑的浏览器不授予相对鼠标锁或驾驶中失锁，默认全鼠标飞机与任务计时等待，玩家明确点击重新获得鼠标锁后恢复。此前点击开始时的HUD卡死热修仍保留。

加入四类陆海载具独立上下方向键重绑、潮港可选真实皮卡追尾镜头与真艇/ATV实际后望、原三岛摩托轮滚动反馈、若干真实刹停主动倒离与终局连续改进。先前已验五图、任务规则、收藏、资源与练习保存。后望是摄像机观察而非实体反射镜；不称整图完全自由驾驶。白礁、云脊、极夜已停稳时的提示现在与真实滚轮持档和实际确认键一致。未纳入未验坡台、潮港普通皮卡新肩道路研究或潮港新道具与回声交互研究。

渲染升级前的公开操作版（2a943837）两份独立官方离线构建均为 **117,520,286 字节**，SHA-256 `152315ccea787e9116ec1ee04cfe9a8127bf0fe22091b5923b1ad551430f547c`。**804 项测试 / 784 通过 / 20 项原同名历史失败 / 0 跳过**；68 条正式正负固定步回放（27 胜 / 41 负，实际可执行闭包逐字等同）、普通菜单真实生产CPU/DOM入口5图 / 15练习 / 3旧档均验，另4条正式ATV和2条驾驶/换乘回放逐字不变；五图20组普通菜单真实横纵独立调敏、即时生效、旧档重载及无分飞行课程通过。普通真人浏览器原生鼠标和普通GPU/WebGL仍需试玩；**未测帧率**。正式原三岛完整自主降落、真实成人连续换乘、真实镜片反射尚未验。

上一期说明见固定 [cae3876 发布历史](https://github.com/bingzhuyeyou666/hurry-and-grab-the-treasures/blob/cae38763c03350a588b412c0dab94716433e7aa0/releases/free-driving-environment-preview-five-maps/README.md)。

## 历史说明

上一环境预览保持在固定提交 `16eed5e72ca0487fb597f7b7a7487a6a0b18a3b1` 的 [原说明](https://github.com/bingzhuyeyou666/hurry-and-grab-the-treasures/blob/16eed5e72ca0487fb597f7b7a7487a6a0b18a3b1/releases/free-driving-environment-preview-five-maps/README.md)。以下为更早历史发布内容，非当前安装路径。

## 上一版：五图座舱与真实物理驾驶试玩
**上一版试玩：五图座舱与真实物理驾驶预览。** 这是可从源码重建的试玩，不是正式发行版。原三岛、潮汐货港、云脊水库、白礁泻湖、极夜灯湾共用备战入口，原有各期源码留档。

- 五图飞机、皮卡、摩托艇都能切第一/第三视角。五类载具可分别设置按键。标准/清晰档默认使用实时水面，流畅档可回到轻量水面。
- 潮港可从备战选**真实物理皮卡**或**真实物理摩托艇**练习，也可各自尝试可选的正式驾驶方式。默认仍用原控制。真艇浮力是静水近似，视觉海浪不施加物理力；正式真艇与旧外湾反制互斥，非所有车辆使用同一动态刚体引擎。潮港 ATV 已修复前滚合踩刹住后仅松油会意外倒行，需松开再踩刹车才主动倒车。
- 原三岛有无分的真实物理摩托机械练习，不代表正式骑手、握把和上车动作重新验收。旧训练、旧档和原追捕资格保留。
- 已核普通菜单和部分车辆短操控、实际物理回放与换乘规则。**未完成五图普通原速整局或飞机真实相对鼠标到落地换乘的验收。** 飞机鼠标候选代码与旧限制不等于完成实测。旧任务套件未改：463/478，15项已知旧用例仍失败，0项跳过；停车套件通过。未测帧率。
- 未纳入独立浮梁、真实刚体飞机、备战界面重排、人物动作/握把样板、待验 Shift 调整及陆海鼠标环视。不把旁支功能算进本版。

### 启动上一版试玩

下载**完整仓库**，使用 Node.js 24。只下载发布子目录无法准备原始地形。

```sh
cd releases/free-driving-cockpit-physics-five-maps
npm ci --ignore-scripts
npm run prepare:terrain
npm run build:mission
```

Windows PowerShell 如阻止 npm 脚本包装器，可把命令里的 `npm` 替换为 `npm.cmd`。构建完成后，用桌面 Chrome 或 Edge 打开当前发布目录内的 `island-map/群岛追缉-五图联航.html`（完整路径：`releases/free-driving-cockpit-physics-five-maps/island-map/群岛追缉-五图联航.html`）。

官方离线构建两次相同：110,870,108 字节，SHA-256 `d7f2a198551257bf7fa101d7962b528a15f5602d11f14d5f834419cd356ba822`。生成页、派生地形、依赖和试玩包不随 Git 提交。源码按原717项完整保留，目录内旧 README 是随版本保留的早期资料：**其中的构建哈希、测试统计和分离资源启动说明不适用于本版，以此处离线步骤为准。** 本版旧分离入口的源码锁不匹配，不能作为备用启动方式。

素材许可随准确源码保留：[本版许可和来源](releases/free-driving-cockpit-physics-five-maps/licenses/)。Ultra-Water 的 MIT 与第三方通告、白礁棕榈的 CC BY 4.0、摩托仪表独立资产的 CC BY-SA 4.0、潮港 Mapzen/公共地形来源与 Poly Haven CC0 仓房署名分别适用；不把某个资产的许可证套给整个项目。

### 历史版本

- [五图累计试玩预览：源码、启动与验证边界](releases/free-driving-preview-five-maps/README.md)
- [F94 源码、构建与验证说明](releases/free-driving-f94-five-maps/README.md)
- [F91 自由驾驶存档](releases/free-driving-f91-five-maps/README.md)
- [F66 自由驾驶存档](releases/free-driving-f66-five-maps/README.md)
- [RC16 驾驶迭代存档](releases/driving-rc16-five-maps/README.md)
- [P06 恢复版源码存档](releases/recovery-p06-five-maps/README.md)
- [A02 源码存档](releases/interaction-a02-five-maps/README.md)
- [A01 源码存档](releases/interaction-a01-five-maps/README.md)
- [第 50 轮源码存档](releases/driving-r50-five-maps/README.md)
- [第 40 轮源码存档](releases/driving-r40-five-maps/README.md)
- [第 30 轮源码存档](releases/driving-r30-five-maps/README.md)
- [第 20 轮源码存档](releases/driving-r20-five-maps/README.md)
- [第 14 轮源码存档](releases/driving-r14-five-maps/README.md)
- [R33 源码存档](releases/r33-five-maps/README.md)
- [R26 源码存档](releases/r26-five-maps/README.md)
- [R21 源码存档](releases/r21-five-maps/README.md)
- [第三方素材与依赖许可](releases/free-driving-f94-five-maps/licenses/)

F94 继续保留五图自由驾驶，修正白礁隐藏的选路键影响下一段皮卡路线，以及原三岛皮卡撞停后点击切视角会吞掉重启键。皮卡重启通过普通练习和正式校准时钟实键对照；未完成本版普通原速整局，未测帧率。飞机鼠标自由视角候选未纳入。

F91 保留五张地图的 17 个正式载具组合，修正改道后沿用首选路线、部分飞行信标无法绕回补穿、部分水域绕过已停目标被提前判负，以及原三岛点击切换驾驶视角后漏接换艇快捷键等问题。真实按键的正式分支测试部分使用校准游戏时钟，未验完普通原速全程，未测帧率。独立飞机键位和 ATV 车把握持候选未纳入。

F66 在五张地图的 17 个载具组合中实现了正式自由驾驶，并修正了刹停、换乘输入与极夜灯湾的手动后视。五图 20 条真实输入回归结果保持一致；专项使用受控游戏时钟，未完成全部普通原速关卡、未测帧率。原测试套件保留结果 382/397，另有 15 项未通过。

RC16 在 P06 上加入已验收的驾驶改动，包括皮卡制动与驾驶视角、摩托艇滑行和换乘接管、原三岛飞机的渐进横移，以及潮汐货港飞机的刹车优先。不含 RC17 ATV 候选。五图旧档及原有追捕胜负条件已回归，未测帧率。

P06 恢复了五图版本截至云脊水库换乘视线修正的已验收源码。该版本可精确重建原 P06，不包含 H21 驾驶改动或 H22/H23 候选。

A02 补上目标皮卡从断电到尾板变形停稳的损毁动画，以及原扫描器的绕行方向和剩余时间提示。不改变追缉规则。

A01 加入目标艇失力、宝物回收、维修包使用和上艇动作，保留原追缉规则与存档。未包含后续画质候选。

第 41–50 轮打磨了云脊下水点与艇尾泡沫、白礁岸岩、极夜暖灯和雪岸、潮汐装卸场，以及原三岛的柏油、跑道接驳和木桩栈台。五图、旧档和离线入口已回归，本阶段未测试帧率。

## 原山谷场景与早期原型

以下保留的是原项目目录及其独立构建方式，不是当前五图试玩的入口。

原山谷场景位于 island-map。完成构建后，打开 island-map/山谷公路.html 可直接进入晴天山林。按 H 隐藏界面。

| 目录 | 内容 |
| --- | --- |
| island-map | 当前三维地图、模型、天气和路线巡游 |
| design/01-群岛追缉 | 已确认的概念图、首关设计和路线图 |
| art/concepts | 美术方案，包含早期备选图 |
| prototype | 早期追逐原型，独立运行 |

## 首次构建

在项目根目录用 Node.js 24 和 npm 运行以下命令。

```sh
npm ci
npm ci --prefix island-map/tools
npm run build:map
```

地图依赖的模型原件已包含在 [素材目录](island-map/assets/来源.md)。构建后保留山谷公路.html 和群岛追缉-3D地图.html 在同一目录。运行 npm run build 可以单独生成 prototype/追风海岸.html。

## 验证

安装 Python Playwright 和 Chrome 后，运行 npm run test:map 检查地图，运行 npm test 检查早期原型。截图分别写入对应的 screenshots 目录。

## 版本管理

从 game1 根目录使用 Git 提交。依赖、生成的离线网页、打包后的 valley.json、测试截图、ZIP、第二份地图快照和 .local 目录仅在本地保留。Git 忽略规则不会过滤网页手动上传的文件。


### 五图试玩：电影渲染与地表材质升级

最终两份独立官方构建一致；全量回归 810 项 / 790 通过 / 原 20 项同名同错误历史失败 / 0 跳过及取消。查看 [第二阶段完整质量记录](releases/free-driving-environment-preview-five-maps/RENDERING-QA.md)。仍未测 FPS，未验证普通硬件 GPU 或原生相对鼠标。

当前五图发行目录新增统一 ACES、真实平面水反射、世界光程雾、适用材质薄层次表面散射与菲涅尔边缘反射、地表法线/粗糙度/AO及平行光软阴影。保原游戏规则与资产；本次非最终无缺陷保证。启动仍见 [五图试玩说明](releases/free-driving-environment-preview-five-maps/README.md#启动最新版)。
