# monday · 太阳系导航

[打开太阳系导航](solar-system.html)　[查看土星](solar-system.html#saturn)　[查看全景基准图](doc/design/reference/overview.png)

monday 是一套面向 PC 的离线太阳系互动星图。Blender 负责天体建模和贴图，Three.js r128 负责光照、相机和轨道运动。双击 `solar-system.html` 即可在支持 WebGL 的浏览器里观测太阳、八颗行星与月球。浏览网页无需运行 Blender、MCP、Node 或后端服务。

![PC 默认全景](doc/design/reference/overview.png)

## 使用

- 打开页面即是太阳系全景。拖动旋转，滚轮缩放。页面只维护一套 PC 桌面布局。
- 鼠标对准天体或土星环的实体环带，向前滚动进入近景。继续前滚可拉近细看地表、云带或土星本体。反向滚动先退回默认近景，再滚返回原来的全景构图，途中也能折返。在空白处滚动先缩放全景，持续拉近会进入太阳近景。面板滑到原指针下时，如果正文已全部显示，可以原地继续拉近或返回。长文优先在栏内滚动。
- [单击天体](doc/design/reference/archive.png)保留全景，在右侧连续展示简介、概述、地形与地质、六项天体物理数据。全景和近景共用同一资料栏，切换视角时位置保持不动。
- [双击天体](doc/design/reference/earth.png)进入近景，左侧图鉴与右侧资料同时展开，顶边对齐。两侧无需切换标签页。点击右上角的 × 可单独关闭资料，再单击天体可重新打开。
- 点击右栏中的月球或地球链接，全景只切换资料，近景同时切换模型和两侧内容。双击空白处返回全景，左侧图鉴收起。Esc 优先退出纯净观测或关闭菜单，再返回无面板的全景。
- 鼠标移到画面底部右侧，或按 Tab 聚焦操作键，可使用“天体目录”和“控制”。右栏展开时，操作键移到右栏左下方。左右方向键切换目标，数字 0–9 分别对应太阳、八颗行星和月球。也可在地址末尾加 `#saturn` 等英文名进入近景。切换天体与返回全景时同步更新地址栏，支持浏览器前进、后退。
- “控制”中可暂停、重置全景视角、开关轨道和名称或进入全屏。按空格键暂停或继续，按 H 暂时隐藏界面和轨道，再按 H、Esc 或单击画面恢复原有面板。系统开启减少动态效果时，星图从暂停状态开始，镜头直接切换。
- 全景中，行星沿椭圆变速公转，靠近太阳时加快。月球始终以同一面朝向地球。留意彗星的蓝色离子尾和弯曲的暖色尘埃尾。长时间播放后外行星会自然移出当前视野，可向后滚动拉远、从目录选择目标或使用“重置视角”恢复开场排列。
- 按 [0 看太阳](solar-system.html#sun)的日珥、[3 看地球](solar-system.html#earth)的云层闪电和月球、[4 看火星](solar-system.html#mars)的沙尘、[5 看木星](solar-system.html#jupiter)的大红斑和四颗卫星、[6 看土星](solar-system.html#saturn)的环影与北极六边形。卫星经过受光面时能投下影子，进入行星阴影后会变暗。打开 Blender 源工程按空格可播放 60 秒的建模预览。

天体显示尺寸、相位、光照、地表起伏和运动速度经过科普演示调整。相机角度基于演示场景，画面不提供实时星历。

## 工程结构

| 位置 | 内容 |
| --- | --- |
| [建模工程](modeling/solar-system/SolarSystem.blend) | 可编辑的 Blender 场景。同目录 `textures/` 保存原始贴图，`scripts/` 保存建模和导出工具 |
| [网页资源](assets/solar/) | 全景模型与按需载入的 10 个近景包。脚本封装让本地文件可离线运行 |
| [资源加载](src/core/assets.js) · [高清缓存](src/core/detail.js) | GLB 解码、按帧上传、请求合并与最近三个近景模型的缓存 |
| [材质](src/core/textures.js) · [食与凌日](src/core/eclipses.js) | 昼夜交界、城市灯光、云层、大气、环系与卫星投影 |
| [天体动效](src/core/dynamics.js) · [Blender 时间轴](modeling/solar-system/scripts/animate.py) | 全景和近景实时动效、建模预览和局部网格变形，详见[动画说明](doc/modeling/solar-system.md#查看动画) |
| [场景入口](src/overview.js) · [绘制调度](src/render.js) | 启动、逐帧更新、暂停后按需重绘和运动中的采样密度 |
| [轨道计算](src/core/orbits.js) · [星图](src/scene/map.js) · [彗星](src/scene/comets.js) | 椭圆公转、轨道线、星空、小行星带与双尾 |
| [卫星运动](src/scene/satellites.js) · [卫星纹理](src/scene/satellite-maps.js) | 月球潮汐锁定、行星近景的卫星位置和本地生成的示意贴图 |
| [导航](src/navigation.js) · [输入](src/input.js) · [相机](src/zoom.js) | 选中目标、面板联动、浏览记录、拾取、滚轮、近景跟随与返回取景 |
| [初版样式](src/solar.css) · [桌面操作](src/navigation.css) · [交互](src/instruments.js) | 初版标题、操作提示、左右面板与独立的桌面菜单 |
| [天体资料](src/core/data.js) · [图鉴](src/planets/) · [面板](src/panels/) | 天体参数、中文说明、插画与左右两个独立面板 |
| [验证工具](tools/) | 离线功能测试、固定视角截图对比和性能测试 |

模型源文件和网页分发包在同一个 Git 仓库中。默认只加载全景包，进入近景时按需读取对应的高清模型。高清包读取失败时仍可用全景模型观测，恢复文件后点击“重试”。WebGL 不可用时，按页面提示检查浏览器的图形加速设置后重试。

## 维护入口

- [项目执行规则](AGENTS.md)
- [显示屏视觉约束及基准图](doc/design/visual-contract.md) · [设计取舍](doc/design/visual-contract.md#设计取舍)
- [Blender 编辑、导出和重建](doc/modeling/solar-system.md)
- [功能验收、视觉回归和性能记录](doc/testing/verification.md) · [整屏复核](doc/testing/verification.md#整屏复核)

## 来源与许可

天体、星空、云层和环系贴图来自 [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。贴图经过缩放、球面映射、通道转换和展示调色。Three.js r128 和同版本 GLTFLoader 采用 [MIT 许可](libs/THREE-LICENSE.txt)。界面使用本机系统字体。

## 独立实验

仓库也保留了两个独立的六层神经网络演示。[3D 演示](neural-network-3d.html) 通过 CDN 加载 Three.js，[2D 演示](neural-network-viz.html) 使用 Canvas 2D。
