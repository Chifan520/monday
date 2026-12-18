# Solar System · 太阳系天体模型

用 Blender 5.3.1 打开 [SolarSystem.blend](../../modeling/solar-system/SolarSystem.blend)。主场景按相机取景排列，方便检查模型和材质。按 F12 可渲染全套天体。25 张模型贴图已打包，直接打开工程无需联网。

## 查看动画

在 Blender 中按空格播放，时间轴为 1–1440 帧，24 帧/秒。第 1441 帧与首帧衔接，循环时长 60 秒。相机、天体位置和显示尺寸固定。地球与云层分别绕本地极轴转动，木星大红斑和云带由 UV 扭曲修改器驱动，日珥通过球形投射修改器改变高度。用材质预览查看云层透明度，或停在指定帧按 F12。

[animate.py](../../modeling/solar-system/scripts/animate.py) 在初次建模时生成可编辑的动作、顶点组和修改器。已保存的工程可以直接播放，无需执行脚本。导出时，脚本在后台进程中解除动作和以 `Atlas · ` 开头的预览修改器，按静态局部坐标导出，避免把时间轴上某一帧的变形叠加到网页动效上。

网页全景和近景共用 [dynamics.js](../../src/core/dynamics.js) 和 [textures.js](../../src/core/textures.js) 的材质时间和天体贴图。太阳日珥的高度、侧向偏移和亮度随时间变化。地球云层和地表投影共享风场，雷暴只在夜侧的局部云层短促闪亮。木星大红斑内部与外缘的流速不同，火星的沙尘沿局部风带聚散。水星和月球的掠射光、金星和巨行星的云系以及土星北极六边形涡旋都随播放时间变化。云带位置与风暴中心对应本工程贴图，更换贴图时须复核。流速、起伏、脉冲和发光强度用于示意，不能作为实测数据。

[全景渲染](../../src/overview.js)按镜头到太阳的实际距离计算取景比例。太阳组的缩放从 0.655 连续恢复到 1，日面、日冕、光晕和拾取范围同步变化。金色日面和近景的橙红纹理共享对流信息，日珥只在拉近后逐渐显现。显示尺寸和光照均在网页中调整，Blender 源模型和导出的球体半径保持原值。

网页生成极光帘、日冕细丝和土星环冰粒。日冕沿太阳轮廓的切线投影，只绘制窄环。细丝的亮度和预乘透明度在网格外缘前一起衰减到零，外围保留柔和散射。土星环全景使用 560 个冰粒，近景保留这些位置并逐渐增加到 9,600 个。

正常播放的全景用已有网格在一个像素范围内分别预绘太阳、地球、木星和土星，准备光晕、云层、大气和环系的着色器。预绘结束后关闭临时大气层，恢复全景材质。此时只读取全景包，高清缓存仍为空。

[切换视角](../../src/zoom.js)时保留自转轴与动画进度，行星和月球在周围天体淡出后换上高清网格。太阳周边轨道保留得更久，日面可提前混合高清纹理。近景材质借用全景贴图混合到高清贴图，返回时按相反方向混合。

[加载器](../../src/core/assets.js)按需读取本地脚本包。Base64 字符串达到 1 MiB 的近景包优先由临时 Blob Worker 解码并转移缓冲区。浏览器禁用 Worker 时仍可在主线程解码。[高清准备](../../src/core/detail.js)合并同一帧内的选择，分开处理网格材质、逐张贴图上传和模型显示。缓存最多三个近景模型，淘汰时保留全景持有的公共贴图。

### 网页轨道和卫星

[行星轨道](../../src/core/orbits.js)以 [JPL 行星近似位置表 1](https://ssd.jpl.nasa.gov/planets/approx_pos.html)的 J2000 偏心率为上界。使用场景半长轴 `a` 和演示偏心率 `e = min(e₀, 0.07, 0.9 / a)`，短半轴为 `a√(1−e²)`。平近点角按既有演示速率递增，解 `M = E − e sin E` 得到偏近点角。以焦点为原点，平面坐标为 `(a(cos E − e), b sin E)`。位置和 256 段轨道线共用这套几何，线宽沿解析切线展开。

开场取 `E = ±π/2`，此时到太阳的距离正好为 `a`。先将该点对齐原始位置，再绕开场日星连线旋转轨道平面。符号决定从开场向近日点还是远日点运行。这样能保持天体原有位置和公转周期，避开初段木星遮住火星、外圈轨道投影交叉等问题。场景使用压缩距离和演示倾角，未按日期推算行星位置。更换轨道和初相位时运行[轨道与天象验收](../testing/verification.md#轨道与天象)。

[卫星](../../src/scene/satellites.js)从[参数表](../../src/core/data.js)读取相位、距离和角速度。月球以轨道法向和地月连线确定局部姿态，同一条本地经线始终指向地球，参照 [NASA 月球说明](https://science.nasa.gov/moon/facts/)。全景将原开场的高度偏移换算为倾角，地球近景平滑收紧地月距离与月球显示半径。单看月球时恢复其独立取景。卫星经过镜头前方时限制投影尺寸。

[卫星示意贴图](../../src/scene/satellite-maps.js)在本地按固定种子生成八张 256 × 128 纹理，复用月球和小行星网格。火卫一、火卫二使用不规则岩石，木卫二有冰裂纹，木卫四有密集撞击坑。其他特征参考 NASA 的[木卫一火山](https://science.nasa.gov/jupiter/jupiter-moons/io/)、[木卫三沟槽](https://science.nasa.gov/jupiter/jupiter-moons/ganymede/facts/)、[泰坦大气](https://science.nasa.gov/saturn/moons/titan/facts/)和[海卫一冰盖](https://science.nasa.gov/neptune/moons/triton/)。这些纹理只表现外观差异，地貌分布不对应实测地图。无需重建 Blender 模型或修改已有分发包。

[遮光计算](../../src/core/eclipses.js)在视图空间共用受光方向。先排除远离光路的遮挡体，再按每个受光点到光线的距离计算半影，地球云层和地表共用同一组遮挡体。卫星位于背光方向时反向计算行星遮光。土星环影在模型局部空间以 Y 为极轴，保留 XZ 平面内的方位，平滑限制掠射角并在换侧时淡出。环带区间应与导出脚本、冰粒和拾取逻辑一致。

[彗星](../../src/scene/comets.js)共用一套双带网格。蓝色离子尾沿背日方向，暖色尘埃尾沿运动反方向偏弯，参考 [NASA 彗星说明](https://science.nasa.gov/solar-system/comets/facts/)。日距从 18 增至 155 个场景单位时，两条尾巴连续变淡。所有天象和背景星尘均在本地绘制，资料链接不参与网页加载。

## 编辑和导出

- 10 个近景集合按英文名命名。地球包含地表和独立云层，土星包含独立的分带环，太阳包含一组日珥网格。水星、月球和火星有示意性起伏，陨坑与山岳不属于实测高程。
- `overview` 集合默认隐藏，包含低精度天体、土星环和三种不规则岩石。编辑近景后如需同步全景，请一并修改对应的 `_low` 网格。
- [导出脚本](../../modeling/solar-system/scripts/export_web.py)在内存中从 `earth_low` 复制半径为 1.009 的云层，把云图和地球夜景贴图缩至 256 × 128 并转为 JPEG，同时在内存中把高/低精度云层材质的贴图改连至 `Base Color`（[材质着色器](../../src/core/textures.js)读取 `.r` 通道）以 JPEG 嵌入，并从静态日珥网格按 0.22 的减面比例生成全景日珥。这些派生层和临时改动无需写回 `.blend`。当前全景 `overview.glb` 为 505,192 字节（`overview.glb.js` 673,629 字节），仍只需加载一个全景包；地球近景 `earth.glb` 由 4,695,040 字节降至 3,138,544 字节（`earth.glb.js` 降至 4,184,762 字节）。
- 请保留集合名、对象名和材质贴图槽。网页使用物体局部坐标，以行星赤道半径为 1。场景中位置、旋转和缩放用于排版，导出不会携带这三项。需要修改形状时请进编辑模式调整网格。
- 从 monday 根目录执行下列命令。导出脚本读取已保存的工程，原生 GLB 写入 `modeling/solar-system/exports/`，同时更新 `assets/solar/` 下的本地网页资源。仅导出 GLB 时去掉最后的 `--` 和目录参数即可。

```sh
MODEL=modeling/solar-system
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 "$MODEL/SolarSystem.blend" -P "$MODEL/scripts/export_web.py" -- "$PWD/assets/solar"
```

导出后打开[星图](../../solar-system.html)，双击天体，在左侧图鉴和右侧资料同时展开时检查取景。核对[地球大气边缘](../design/reference/earth.png)、[土星完整环系](../design/reference/saturn.png)和[太阳日冕与日珥](../design/reference/sun.png)。地月切换后确认模型和两侧资料对应同一天体。网页动效验证见[验收说明](../testing/verification.md)。

## 重建和版本管理

`scripts/build.py` 用于从原始贴图重新生成初版模型。日常编辑只需要上面的导出命令。默认遇到同名工程会停止，显式传入 `-- --replace` 会覆盖保存的模型和手工修改。重新建模前请保留 Git 提交。

```sh
"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$MODEL/scripts/build.py"
```

monday 统一跟踪 Blender 工程、脚本、原始贴图和网页资源。缓存、自动备份与可重新生成的 GLB 目录已忽略。建模仓库迁入前的提交为 `b60a4b7`。路径由脚本自身的位置推导，整体移动仓库后仍可使用。

## 署名

天体、星空、云层与土星环等贴图由 [Solar System Scope / INOVE](https://www.solarsystemscope.com/textures/) 提供，依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。原始 2K 文件位于 `textures/`。模型使用了缩放、UV 映射、透明度与材质通道转换，并调整了展示色彩。用于科普可视化，颜色、表面起伏、尺寸和排布均经过艺术处理。
