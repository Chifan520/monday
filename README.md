# monday · 太阳系导航

[打开太阳系导航](solar-system.html)　[查看全景](solar-system.html#overview)　[查看基准图](doc/design/reference/earth.png)

monday 是一套离线太阳系互动星图。Blender 负责天体建模和贴图，Three.js r128 负责光照、相机和轨道运动。双击 `solar-system.html` 即可在支持 WebGL 的浏览器里观测太阳、八颗行星与月球。浏览网页无需运行 Blender、MCP、Node 或后端服务。

![地球观测画面](doc/design/reference/earth.png)

## 使用

- 默认从地球近景开始。拖动环视，顶部刻度显示方位角，球面侧边的弧尺显示俯仰。右上角可暂停和全屏。UTC 取自系统时间。
- 点击底部天体、按左右方向键或数字 0–9 切换目标。手机可横向滑动天体列表。点击“天体档案”展开资料和图鉴，地球与月球可相互跳转。
- 点左下角“全景”或双击空白处返回星图。全景里可滚轮缩放、双指捏合，单击天体打开档案，双击进入近景。可分别开关轨道和标注。点“复位”恢复初始视角。
- Esc 优先关闭档案，再按一次返回全景。开启系统的减少动态效果选项后，星图从暂停状态开始，切换镜头不做飞行动画。
- 打开文件时，可在地址末尾使用 `#overview` 直接进入全景，或通过 `#saturn` 等英文名指定起始天体。

天体显示尺寸、相位、光照、地表起伏和运动速度经过科普演示调整。相机角度基于演示场景，画面不提供实时星历。

## 工程结构

| 位置 | 内容 |
| --- | --- |
| [建模工程](modeling/solar-system/SolarSystem.blend) | 可编辑的 Blender 场景。同目录 `textures/` 保存原始贴图，`scripts/` 保存建模和导出工具 |
| [网页资源](assets/solar/) | 全景模型、按需载入的 10 个近景包和星空贴图。脚本封装让本地文件可离线运行 |
| [资源加载](src/core/assets.js) · [材质](src/core/textures.js) | GLB 解析和回收、昼夜交界、城市灯光、云层、大气和环系 |
| [全景](src/overview.js) · [近景](src/zoom.js) | 轨道、实例化小行星、交互、相机跟随和最近三个高清模型的缓存 |
| [观测仪表](src/instruments.js) · [样式](src/solar.css) | 方位角、俯仰、目标读数、标注和跨屏布局 |
| [天体资料](src/core/data.js) · [图鉴](src/planets/) · [档案](src/panels/) | 天体参数、中文说明与插画 |
| [验证工具](tools/) | 离线功能测试、固定视角截图对比和性能测试 |

模型源文件和网页分发包在同一个 Git 仓库中。首次打开时会先加载全景包和目标天体的近景包。高清包加载失败时保留低精度模型并提示。

## 维护入口

- [项目执行规则](AGENT.MD)
- [显示屏视觉约束及基准图](doc/design/visual-contract.md)
- [Blender 编辑、导出和重建](doc/modeling/solar-system.md)
- [功能验收、视觉回归和性能记录](doc/testing/verification.md)

## 来源与许可

天体、星空、云层和环系贴图来自 [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。贴图经过缩放、球面映射、通道转换和展示调色。Three.js r128 和同版本 GLTFLoader 采用 [MIT 许可](libs/THREE-LICENSE.txt)。页面内嵌的 [Instrument Sans](assets/fonts/InstrumentSans-OFL.txt) 和 [DM Mono](assets/fonts/DMMono-OFL.txt) 采用 SIL OFL 1.1。

## 独立实验

仓库也保留了两个独立的六层神经网络演示。[3D 演示](neural-network-3d.html) 通过 CDN 加载 Three.js，[2D 演示](neural-network-viz.html) 使用 Canvas 2D。
