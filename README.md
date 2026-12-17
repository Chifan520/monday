# monday · 太阳系互动星图

[太阳系星图](solar-system.html) 由 Blender 生成几何和贴图，Three.js r128 负责 WebGL 绘制、光照、轨道动画和鼠标触屏交互。直接双击 HTML 即可离线使用，无需运行 Blender、MCP、Node 或后端服务。浏览器需要启用 WebGL。

## 操作

- 拖动旋转视角，滚轮或双指捏合调整全景距离。右上角可以暂停天体运动、重置视角。
- 单击天体查看资料，双击进入近景。底部 10 个天体按钮可以直接切换。地球和月球的详情中有相互跳转的按钮。
- 双击空白处、按 Esc 或点返回全景可退出近景。窄屏将左侧图鉴放到右侧资料下方，向下滚动即可阅读。

## 模型和显示

Blender 源工程位于同级开发目录下的独立仓库 `../3D/solar_system`，文件为 `SolarSystem.blend`，本次导出对应提交 `b60a4b7`。当前仓库已包含完整网页资源，可以独立运行。

| 位置 | 内容 |
| --- | --- |
| `assets/solar/overview.glb.js` | 全景模型、低分辨率贴图和三种小行星网格 |
| `assets/solar/<天体英文名>.glb.js` | 近景网格和 2K 贴图，首次选择对应天体时载入 |
| `src/core/assets.js` | 解封 GLB、合并重复请求、释放几何和贴图 |
| `src/core/textures.js` | 表面光照、昼夜交界、夜灯、云层、大气、土星环投影和太阳局部光晕 |
| `src/core/data.js`、`src/planets/` | 天体参数、资料和图鉴插画 |
| `src/overview.js` | 天体及卫星、轨道、实例化小行星、彗星、星空和动画主循环 |
| `src/zoom.js` | 相机跟随、模型切换与最近使用的 3 个近景模型缓存 |
| `src/solar.css`、`src/panels/` | 页面和资料面板 |

模型包采用 Base64 脚本封装，支持浏览器从本地文件加载。所有分发资源合计约 18 MiB，全景模型包约 544 KiB，背景星空约 246 KiB。首屏无需解析近景。加载高清模型失败时保留全景模型并显示提示。

天体显示尺寸、相位、光照和轨道速度为科普演示调整。近景采用固定摄影布光，部分地表起伏和太阳日珥为艺术化示意。公转和自转不对应实时星历。

## 从 Blender 同步资源

编辑并保存独立仓库中的工程，在本仓库根目录执行以下命令。导出工具读取已保存模型，保留手工编辑。建模脚本的重新生成操作另见 Blender 仓库的 README。

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  ../3D/solar_system/SolarSystem.blend -P ../3D/solar_system/scripts/export_web.py -- "$PWD/assets/solar"
```

## 测试

验证脚本依赖 Playwright 及其默认 Chromium headless shell。需要时让 `NODE_PATH` 指向已安装 Playwright 的 node_modules 目录。浏览器正常访问星图无需这些依赖。

```sh
node tools/check-solar.cjs
node tools/benchmark.cjs
```

如需前后对比，在临时目录导出改造前的本地恢复点，然后交替测试两版。每个样本使用单独的浏览器上下文，禁用网络，保持窗口为 1280 × 800、DPR 1。每轮分别采集全景和地球近景各 90 帧，默认重复 3 轮。

```sh
BASE=$(mktemp -d)
git archive 490db84 | tar -x -C "$BASE"
node tools/benchmark.cjs "$BASE"
```

首帧指标记录导航开始至首次检测到 WebGL 绘制的动画帧回调，不含屏幕呈现耗时。离线条件下，旧版地球会使用程序纹理，新版会使用本地高清模型。比较包含加载方式、材质、几何、抗锯齿和后期渲染等全部变更的综合影响。

2026 年 12 月 17 日在 Chromium headless shell 151 的 SwiftShader 软件渲染环境中得到下列三轮中位数。实际硬件加速表现随设备和屏幕分辨率变化。

| 指标 | 改造前 490db84 | 接入 Blender 后 |
| --- | ---: | ---: |
| 首个绘制帧 | 7054 ms | 131 ms |
| 全景帧率 | 23.50 FPS | 77.04 FPS |
| 全景每帧绘制调用 | 67 | 31 |
| 地球近景帧率 | 15.12 FPS | 49.75 FPS |
| 地球近景每帧绘制调用 | 59 | 4 |

## 来源与许可

太阳、行星、月球、星空、云层和环系贴图来自 [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/)，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。贴图经过缩放、球面映射、通道转换和展示调色。Three.js r128 和同版本 GLTFLoader 采用 [MIT 许可](libs/THREE-LICENSE.txt)。

## 独立实验

[3D 神经网络](neural-network-3d.html) 通过 CDN 加载 Three.js，支持拖动和缩放。[2D 神经网络](neural-network-viz.html) 使用 Canvas 2D。两个演示均为六层信号传播动画，与星图分开运行。
