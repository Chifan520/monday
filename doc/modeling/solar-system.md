# Solar System · 太阳系天体模型

用 Blender 5.3.1 打开 [SolarSystem.blend](../../modeling/solar-system/SolarSystem.blend)。主场景按相机取景排列，方便检查模型和材质。按 F12 可渲染全套天体。25 张模型贴图已打包，直接打开工程无需联网。

## 查看动画

在 Blender 中按空格播放，时间轴为 1–1440 帧，24 帧/秒。第 1441 帧与首帧衔接，循环时长 60 秒。相机、天体位置和显示尺寸固定。地球与云层分别绕本地极轴转动，木星大红斑和云带由 UV 扭曲修改器驱动，日珥通过球形投射修改器改变高度。用材质预览查看云层透明度，或停在指定帧按 F12。

[animate.py](../../modeling/solar-system/scripts/animate.py) 在初次建模时生成可编辑的动作、顶点组和修改器。已保存的工程可以直接播放，无需执行脚本。导出时，脚本在后台进程中解除动作和以 `Atlas · ` 开头的预览修改器，按静态局部坐标导出，避免把时间轴上某一帧的变形叠加到网页动效上。

网页全景和近景共用 [dynamics.js](../../src/core/dynamics.js) 和 [textures.js](../../src/core/textures.js) 的材质时间和天体贴图。太阳的日珥随顶点起伏，地球云层和地表投影共享风场。水星和月球的掠射光、火星的扬尘、金星和巨行星的云系都随播放时间变化。云带位置与风暴中心对应本工程贴图，更换贴图时须复核。流速、起伏和发光强度用于示意，不能作为实测数据。

[全景渲染](../../src/overview.js)按镜头到太阳的实际距离计算取景比例。太阳组的缩放从 0.655 连续恢复到 1，日面、日冕、光晕和拾取范围同步变化。金色日面和近景的橙红纹理共享对流信息，日珥只在拉近后逐渐显现。显示尺寸和光照均在网页中调整，Blender 源模型和导出的球体半径保持原值。

网页生成极光帘、日冕细丝和土星环冰粒。日冕沿太阳轮廓的切线投影，只绘制窄环。细丝的亮度和预乘透明度在网格外缘前一起衰减到零，外围保留柔和散射。土星环全景使用 560 个冰粒，近景保留这些位置并逐渐增加到 9,600 个。

正常播放的全景用已有网格在一个像素范围内分别预绘太阳、地球、木星和土星，准备光晕、云层、大气和环系的着色器。预绘结束后关闭临时大气层，恢复全景材质。此时只读取全景包，高清缓存仍为空。

[切换视角](../../src/zoom.js)时保留自转轴与动画进度，分帧上传高清贴图。行星和月球在周围天体淡出后，隔一帧再换上高清网格。太阳周边轨道保留得更久，日面可提前混合高清纹理。近景材质借用全景贴图混合到高清贴图，返回时按相反方向混合。淘汰近景缓存时保留全景持有的公共贴图。

## 编辑和导出

- 10 个近景集合按英文名命名。地球包含地表和独立云层，土星包含独立的分带环，太阳包含一组日珥网格。水星、月球和火星有示意性起伏，陨坑与山岳不属于实测高程。
- `overview` 集合默认隐藏，包含低精度天体、土星环和三种不规则岩石。编辑近景后如需同步全景，请一并修改对应的 `_low` 网格。
- [导出脚本](../../modeling/solar-system/scripts/export_web.py)在内存中从 `earth_low` 复制半径为 1.009 的云层，把云图和地球夜景贴图缩至 256 × 128，并从静态日珥网格按 0.22 的减面比例生成全景日珥。这些派生层无需另存到 `.blend`。全景 GLB 从 417,420 增至 532,652 字节，网页封装约增加 150 KiB，仍只需加载一个全景包。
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
