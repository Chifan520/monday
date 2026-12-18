# 天体目录与资料来源

2026 年 12 月 18 日核对。全景与近景共用一份[天体资料](../../src/core/data.js)，共 25 个天体。右侧先说一个可辨认的特征，再介绍天体及其结构或地貌，最后列六项可比较的数据。左侧[图鉴](../../src/planets/)以插图、中英文名称和通栏短文说明怎样观察，以及现象可能的成因。太阳四条，其他天体各三条，共 76 条。

## 观测入口

点中文名进入星图近景，英文名链接到 NASA Science 的相应资料页。星图本身无需联网。卫星与彗星的轮廓、颜色和地质纹理由[建模工程](../modeling/solar-system.md#卫星与彗星工程)绘制，用于辨认特征。图鉴中的地下结构、飞船与轨道关系为解释性插画。

| 本地近景 | NASA 资料 | 观察重点 |
| --- | --- | --- |
| [太阳](../../solar-system.html#sun) | [Sun](https://science.nasa.gov/sun/facts/) | 黑子、米粒组织、日冕和日珥 |
| [水星](../../solar-system.html#mercury) | [Mercury](https://science.nasa.gov/mercury/facts/) | 卡洛里斯盆地、撞击坑和弧形陡崖 |
| [金星](../../solar-system.html#venus) | [Venus](https://science.nasa.gov/venus/venus-facts/) | 盾形火山、温室效应和镶嵌地形 |
| [地球](../../solar-system.html#earth) | [Earth](https://science.nasa.gov/earth/facts/) | 海陆分布、大气、月球引潮力 |
| [火星](../../solar-system.html#mars) | [Mars](https://science.nasa.gov/mars/facts/) | 奥林匹斯山、水手号峡谷与极地冰盖 |
| [木星](../../solar-system.html#jupiter) | [Jupiter](https://science.nasa.gov/jupiter/jupiter-facts/) | 大红斑、急流和伽利略卫星 |
| [土星](../../solar-system.html#saturn) | [Saturn](https://science.nasa.gov/saturn/facts/) | 环缝、六边形急流和卫星 |
| [天王星](../../solar-system.html#uranus) | [Uranus](https://science.nasa.gov/uranus/facts/) | 自转轴、暗环与卫星 |
| [海王星](../../solar-system.html#neptune) | [Neptune](https://science.nasa.gov/neptune/neptune-facts/) | 高空云、风暴与逆行卫星 |
| [月球](../../solar-system.html#moon) | [Moon](https://science.nasa.gov/moon/facts/) | 月海、月陆与南极－艾特肯盆地 |
| [火卫一](../../solar-system.html#phobos) | [Phobos](https://science.nasa.gov/mars/moons/phobos/) | 斯蒂克尼坑、沟槽与轨道收缩 |
| [火卫二](../../solar-system.html#deimos) | [Deimos](https://science.nasa.gov/mars/moons/deimos/) | 岩屑、滑痕与缓慢的升落 |
| [木卫一](../../solar-system.html#io) | [Io](https://science.nasa.gov/jupiter/jupiter-moons/io/) | 熔岩、喷发与轨道共振 |
| [木卫二](../../solar-system.html#europa) | [Europa](https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/) | 冰脊、混沌地形与冰下海洋的证据 |
| [木卫三](../../solar-system.html#ganymede) | [Ganymede](https://science.nasa.gov/jupiter/jupiter-moons/ganymede/facts/) | 沟纹、地表年龄与极光 |
| [木卫四](../../solar-system.html#callisto) | [Callisto](https://science.nasa.gov/jupiter/jupiter-moons/callisto/) | 多环盆地、放射纹和坑链 |
| [土卫一](../../solar-system.html#mimas) | [Mimas](https://science.nasa.gov/saturn/moons/mimas/) | 赫歇尔坑、中央峰与卡西尼环缝 |
| [土卫二](../../solar-system.html#enceladus) | [Enceladus](https://science.nasa.gov/mission/cassini/science/enceladus/) | 南极裂缝、冰晶喷流和海底热源的线索 |
| [土卫六](../../solar-system.html#titan) | [Titan](https://science.nasa.gov/saturn/moons/titan/facts/) | 雾霾、湖海和甲烷循环 |
| [天卫五](../../solar-system.html#miranda) | [Miranda](https://science.nasa.gov/uranus/moons/miranda/) | 冕状地形、断崖和地层先后 |
| [天卫三](../../solar-system.html#titania) | [Titania](https://science.nasa.gov/uranus/moons/titania/) | 断谷、反光物质与冰壳拉伸 |
| [海卫一](../../solar-system.html#triton) | [Triton](https://science.nasa.gov/neptune/moons/triton/) | 逆行、极冠与羽流 |
| [哈雷彗星](../../solar-system.html#halley) | [1P/Halley](https://science.nasa.gov/solar-system/comets/1p-halley/) | 细长的彗核、离子尾和回归记录 |
| [海尔-波普彗星](../../solar-system.html#hale-bopp) | [C/1995 O1 (Hale-Bopp)](https://science.nasa.gov/solar-system/comets/c-1995-o1-hale-bopp/) | 彗发、尘尾和近乎直立的轨道面 |
| [67P 彗星](../../solar-system.html#67p) | [67P/Churyumov-Gerasimenko](https://science.nasa.gov/solar-system/comets/67p-churyumov-gerasimenko/) | 两瓣结构、颈部喷流和菲莱着陆器 |

## 数值与单位

- 行星数据主要依据 [JPL 行星物理参数](https://ssd.jpl.nasa.gov/planets/phys_par.html)。半径为体积等效平均半径，自转周期按相对恒星转一周计算。金星逆向自转一周约 243 个地球日，相邻两次日出约隔 117 个地球日。气态行星不同纬度转速有差别，面板采用参考周期。
- 卫星数表示核对时已确认的总数，见 [JPL 卫星发现表](https://ssd.jpl.nasa.gov/sats/discovery.html)和 NASA 的[木星](https://science.nasa.gov/jupiter/jupiter-moons/)、[土星](https://science.nasa.gov/saturn/moons/)、[天王星](https://science.nasa.gov/uranus/moons/)、[海王星](https://science.nasa.gov/neptune/moons/)卫星页。四颗外行星相应为 115、293、29 和 16 颗。目录选取其中适合近景展示的成员。更新时同时调整核对月份。
- 卫星质量、平均半径和密度参考 [JPL 卫星物理参数](https://ssd.jpl.nasa.gov/sats/phys_par/sep.html)。质量由引力参数 GM 除以 G 得到，取 G 约为 6.6743 × 10⁻²⁰ km³/(kg·s²)。以千米计的平均半径 R 代入 1000 × GM/R²，得到单位为 m/s² 的表面重力近似值。对不规则的火卫一、火卫二，局部重力会随位置而变。
- 轨道半长轴参考 [JPL 卫星平均轨道根数](https://ssd.jpl.nasa.gov/sats/elem/sep.html)，表示围绕所属行星的轨道尺度。绕行星周期以地球日或时分表示，参考相应卫星资料及 [NASA 木星卫星周期表](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/j/jupiterflyby.pdf#page=15)。月球公转一周约 27.32 天，相邻两次满月则相隔约 29.5 天。

## 彗星的轨道

每行采用同一个 [JPL 小天体数据库](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html)轨道解的近日点、远日点、偏心率、倾角和周期。下表保留核对时的解编号与历元，便于复核更新。历元为儒略日，AU 为天文单位，周期由天数除以 365.25 后取近似值。

| JPL 数据 | 轨道解 | 历元 | 近日点 / 远日点（AU） | 偏心率 | 倾角 | 周期 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [1P](https://ssd-api.jpl.nasa.gov/sbdb.api?des=1P) | 75 | 2439875.5 | 0.575 / 35.3 | 0.968 | 162° | 约 76 年 |
| [C/1995 O1](https://ssd-api.jpl.nasa.gov/sbdb.api?des=1995%20O1) | 226 | 2459837.5 | 0.891 / 354 | 0.995 | 89.3° | 约 2,360 年 |
| [67P](https://ssd-api.jpl.nasa.gov/sbdb.api?des=67P) | K284/1 | 2457305.5 | 1.24 / 5.68 | 0.641 | 7.04° | 约 6.44 年 |

彗星受行星引力与喷气等因素影响，周期随历元和拟合方法变化。例如 [NASA 的海尔-波普介绍](https://science.nasa.gov/solar-system/comets/c-1995-o1-hale-bopp/)列出约 2,534 年。本项目按上表轨道解的 863,000 日换算，不能据此精确预报下次近日点。海尔-波普彗核形状为示意。67P 两瓣的结构与成因参考 [ESA 罗塞塔探测结果](https://blogs.esa.int/rosetta/2015/09/28/how-rosettas-comet-got-its-shape/)，彗发与双尾参考 [NASA 彗星概述](https://science.nasa.gov/solar-system/comets/facts/)。

## 更新约定

`planetKey` 生成目录按钮、网址片段、图鉴与高清文件共用的键。卫星在 `SATELLITE_ORBITS` 中确定所属行星和显示顺序。资料中的 `source` 对应上表的 NASA 路径，只用于编辑核对。全景的尺寸、相位、速率和彗星 `path` 参数单独服务于演示。调整这些参数时保留实测数据，使用[图鉴与画面验收](../testing/verification.md#功能)检查资料、关联跳转和模型是否对应。
