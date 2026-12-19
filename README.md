# monday · 三维太阳系交互式星图

monday 是一款可离线运行的三维太阳系互动星图，支持探索 25 个天体。采用 Blender 与 Python 建模，基于 Three.js、WebGL 和 GLSL 着色器，实时模拟天体运动与光影变化。秉持「让天体成为主角」的设计理念，通过深空留白、极简仪器化界面与平滑的镜头切换，打造从太阳系全景到天体细节的沉浸式探索体验。

[打开本地星图](solar-system.html)　[查看土星](solar-system.html#saturn)　[查看全景基准图](doc/design/reference/overview.png)

[![从太阳系全景拉近土星，观察光环和卫星，两侧展开图鉴与资料，再返回全景](doc/design/solar-to-saturn.gif)](doc/design/solar-to-saturn.gif)

| 太阳 · 日面与日珥 | 地球 · 昼夜交界与月球 |
| :---: | :---: |
| [![镜头绕太阳旋转并推近，展示日面纹理和边缘升起的日珥](doc/design/preview/sun.gif)](doc/design/sun-closeup.gif) | [![镜头绕地球旋转并推近，展示云层、城市夜光和掠过地球边缘的月球](doc/design/preview/earth.gif)](doc/design/earth-closeup.gif) |

点击动图查看 1440 × 900 原图。动图由 [@Chifan520](https://github.com/Chifan520) 制作，贴图改编自 [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。

## 使用

在 PC 上双击 `solar-system.html`，即可用支持 WebGL 的浏览器观测太阳、八颗行星、13 颗卫星和 3 颗彗星。无需运行 Blender、MCP、Node 或后端服务。

- 打开页面即是太阳系全景。拖动旋转，滚轮缩放。页面只维护一套 PC 桌面布局。
- 鼠标对准天体或土星环的实体环带，向前滚动进入近景。继续前滚可拉近细看地表、云带或土星本体。反向滚动先退回默认近景，再滚返回原来的全景构图，途中也能折返。在空白处滚动先缩放全景，持续拉近会进入太阳近景。面板滑到原指针下时，如果正文已全部显示，可以原地继续拉近或返回。长文优先在栏内滚动。
- 在小卫星或彗核附近悬停可查看中英文名称。彗尾不参与点选。全景中[单击天体](doc/design/reference/archive.png)保留原来视角，在右侧连续展示简介、概述、相应的地貌或结构说明及六项数据。全景和近景共用同一资料栏，切换视角时位置保持不动。
- [双击天体](doc/design/reference/earth.png)进入近景，左侧图鉴与右侧资料同时展开，顶边对齐。每条图鉴的中英文名称上下排列在插图右侧，详细说明在图下通栏显示。两侧无需切换标签页。点击右上角的 × 可单独关闭资料，再单击天体可重新打开。
- 点击右栏中的行星或卫星链接，全景只切换资料，近景同时切换模型和两侧内容。在同一次近景观测中，切回刚才的行星能继续从原来的角度和距离观看。在行星近景也能单击卫星查资料、双击或指向它前滚进入卫星近景。双击空白处返回全景，左侧图鉴收起。Esc 优先退出纯净观测或关闭菜单，再返回无面板的全景。
- 鼠标移到画面底部右侧，或按 Tab 聚焦操作键，可使用“天体目录”和“控制”。右栏展开时，操作键移到右栏左下方。目录按行星及其卫星分组，另外列出太阳和彗星。左右方向键循环切换全部 25 个目标，数字 0–9 分别对应太阳、八颗行星和月球。也可在地址末尾加 `#saturn` 等英文名进入近景。切换天体与返回全景时同步更新地址栏，支持浏览器前进、后退。
- “控制”中可暂停、重置全景视角、开关轨道和名称或进入全屏。按空格键暂停或继续，按 H 暂时隐藏界面和轨道，再按 H、Esc 或单击画面恢复原有面板。系统开启减少动态效果时，星图从暂停状态开始，镜头直接切换。
- 全景中，行星沿椭圆变速公转，靠近太阳时加快。月球始终以同一面朝向地球。留意彗星的蓝色离子尾和弯曲的暖色尘埃尾。长时间播放后外行星会自然移出当前视野，可向后滚动拉远、从目录选择目标或使用“重置视角”恢复开场排列。
- 按 [0 看太阳](solar-system.html#sun)的日珥、[3 看地球](solar-system.html#earth)的云层闪电和月球、[4 看火星](solar-system.html#mars)的沙尘、[5 看木星](solar-system.html#jupiter)的大红斑和四颗卫星、[6 看土星](solar-system.html#saturn)的环影与北极六边形。卫星经过受光面时能投下影子，进入行星阴影后会变暗。打开 Blender 源工程按空格可播放 60 秒的建模预览。

## 卫星与彗星

| 观测目标 | 直接进入近景 |
| --- | --- |
| 地球、火星的卫星 | [月球](solar-system.html#moon) · [火卫一](solar-system.html#phobos) · [火卫二](solar-system.html#deimos) |
| 木星的卫星 | [木卫一](solar-system.html#io) · [木卫二](solar-system.html#europa) · [木卫三](solar-system.html#ganymede) · [木卫四](solar-system.html#callisto) |
| 土星的卫星 | [土卫一](solar-system.html#mimas) · [土卫二](solar-system.html#enceladus) · [土卫六](solar-system.html#titan) |
| 天王星、海王星的卫星 | [天卫五](solar-system.html#miranda) · [天卫三](solar-system.html#titania) · [海卫一](solar-system.html#triton) |
| 彗星 | [哈雷彗星](solar-system.html#halley) · [海尔-波普彗星](solar-system.html#hale-bopp) · [67P 彗星](solar-system.html#67p) |

进入彗星近景先看彗发和双尾，滚轮再向前可看彗核。试着转动 67P，看两瓣之间的细颈。土卫二近景在下方为南极冰晶喷流留出了空间。

[资料与插图](doc/content/catalogue.md)解释了数值的来源、单位和适用范围。显示尺寸、相位、轨迹、光照、地表起伏和运动速度经过科普演示调整。画面不提供实时星历。

## 工程结构

| 位置 | 内容 |
| --- | --- |
| [建模工程](modeling/solar-system/SolarSystem.blend) | 可编辑的 Blender 场景。同目录 `textures/` 保存原始贴图，`scripts/` 保存建模和导出工具 |
| [卫星和彗星建模工程](modeling/solar-system/SmallWorlds.blend) | 12 颗卫星与 3 颗彗星的可编辑网格和打包贴图。按 F12 查看整组模型 |
| [网页资源](assets/solar/) | 全景模型与按需载入的 25 个近景包。脚本封装让本地文件可离线运行 |
| [资源加载](src/core/assets.js) · [高清缓存](src/core/detail.js) | GLB 解码、按帧上传、请求合并与最近三个近景模型的缓存 |
| [材质](src/core/textures.js) · [食与凌日](src/core/eclipses.js) | 昼夜交界、城市灯光、云层、大气、环系与卫星投影 |
| [天体动效](src/core/dynamics.js) · [Blender 时间轴](modeling/solar-system/scripts/animate.py) | 全景和近景实时动效、建模预览和局部网格变形，详见[动画说明](doc/modeling/solar-system.md#查看动画) |
| [场景入口](src/overview.js) · [绘制调度](src/render.js) | 启动、逐帧更新、暂停后按需重绘和运动中的采样密度 |
| [轨道计算](src/core/orbits.js) · [星图](src/scene/map.js) · [彗星](src/scene/comets.js) | 椭圆公转、轨道线、星空、小行星带与双尾 |
| [卫星运动](src/scene/satellites.js) · [卫星纹理](src/scene/satellite-maps.js) | 月球潮汐锁定、行星近景的卫星位置和全景共用的纹理图集 |
| [卫星与彗星近景](src/scene/portraits.js) | 地表凹凸、雾层、喷流、彗发与双尾 |
| [导航](src/navigation.js) · [输入](src/input.js) · [相机](src/zoom.js) | 选中目标、面板联动、浏览记录、拾取、滚轮、近景跟随与返回取景 |
| [初版样式](src/solar.css) · [桌面操作](src/navigation.css) · [交互](src/instruments.js) | 初版标题、操作提示、左右面板与独立的桌面菜单 |
| [天体资料](src/core/data.js) · [图鉴](src/planets/) · [面板](src/panels/) | 天体参数、中文说明、插画与左右两个独立面板 |
| [验证工具](tools/) | 离线功能测试、固定视角截图对比和性能测试 |

模型源文件和网页分发包在同一个 Git 仓库中。默认只加载全景包，进入近景时按需读取对应的高清模型。高清包读取失败时仍可用全景模型观测，恢复文件后点击“重试”。WebGL 不可用时，按页面提示检查浏览器的图形加速设置后重试。

## 维护入口

- [项目执行规则](AGENTS.md)
- [显示屏视觉约束及基准图](doc/design/visual-contract.md) · [设计取舍](doc/design/visual-contract.md#设计取舍)
- [天体目录、数据来源与图鉴说明](doc/content/catalogue.md)
- [Blender 编辑、导出和重建](doc/modeling/solar-system.md)
- [功能验收、视觉回归和性能记录](doc/testing/verification.md) · [整屏复核](doc/testing/verification.md#整屏复核)

## 来源与许可

太阳、八颗行星、月球、星空、云层和环系的原始贴图来自 [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。贴图经过缩放、球面映射、通道转换和展示调色。其余 12 颗卫星和 3 颗彗星的地貌与贴图由本项目生成，用于示意。Three.js r128 和同版本 GLTFLoader 采用 [MIT 许可](libs/THREE-LICENSE.txt)。界面使用本机系统字体。

## 独立实验

仓库也保留了两个独立的六层神经网络演示。[3D 演示](neural-network-3d.html) 通过 CDN 加载 Three.js，[2D 演示](neural-network-viz.html) 使用 Canvas 2D。
