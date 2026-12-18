// ── Planet & sun data (pure data — meshes are built in overview.js) ─────────
// Distances, relative sizes and phases are chosen for readability in the overview.

// Normalised UV ranges match the four annuli exported in scripts/build.py.
const RING_BANDS=[[0,.31],[.31,.683],[.704,.934],[.94,.983]];

// Display radii and rates in scene units. Negative angular motion is retrograde.
const SATELLITE_ORBITS={
  Earth:[{key:'moon',dist:3.92,rise:.23,r:.46,speed:.18,angle:.53}],
  Mars:[
    {key:'phobos',dist:2,r:.095,speed:.56,angle:3.54},
    {key:'deimos',dist:2.8,r:.075,speed:.33,angle:5.50}
  ],
  Jupiter:[
    {key:'io',dist:6.6,r:.25,speed:.33,angle:3.35},
    {key:'europa',dist:8,r:.22,speed:.27,angle:5.72},
    {key:'ganymede',dist:9.7,r:.33,speed:.20,angle:1.825},
    {key:'callisto',dist:11.3,r:.28,speed:.16,angle:1.455}
  ],
  Saturn:[{key:'titan',dist:11.4,r:.33,speed:.14,angle:5.15}],
  Neptune:[{key:'triton',dist:5.1,r:.24,speed:-.23,angle:3.68}]
};

const PLANETS = [
  { name: '水星', en: 'Mercury', r: 0.71, orbit: 12, phase: -2.8, speed: 1.607, tilt: 0.03, spin: 0.30,
    tagline: '太阳系最小、最内侧的行星，昼夜温差极为剧烈。',
    desc: '水星是离太阳最近的行星，公转周期仅88个地球日。由于几乎没有大气层保温，白天温度可达430°C，夜晚骤降至-180°C，温差超过600°C。表面布满陨击坑，类似月球地貌，南极附近可能存在水冰。',
    geology: '水星拥有相对较大的铁质内核，约占半径的85%。表面以硅酸盐岩石为主，覆盖大量古老的撞击盆地与熔岩平原。卡洛里斯盆地直径约1,550公里，是太阳系最大撞击坑之一。',
    stats: [
      { label: '质量', value: '3.30 × 10²³ kg' },
      { label: '赤道半径', value: '2,439.7 km' },
      { label: '公转周期', value: '87.97 地球日' },
      { label: '自转周期', value: '58.65 地球日' },
      { label: '表面重力', value: '3.7 m/s²' },
      { label: '卫星数量', value: '0' },
    ]
  },
  { name: '金星', en: 'Venus', r: 1.3, orbit: 18, phase: .62, speed: 1.174, tilt: 177.4, spin: 0.24,
    tagline: '太阳系最热的行星，被厚重的硫酸云层永久笼罩。',
    desc: '金星是距地球最近的行星，亮度仅次于太阳和月球，清晨或黄昏时肉眼可见，因此有"启明星"之称。金星以逆向自转著称，即从北极看来，自转方向与大多数行星相反，一个金星日比金星年还长。',
    geology: '金星表面以玄武岩为主，覆盖大量火山地貌，包括盾形火山、熔岩高原与构造变形区。马亚特火山可能仍在活动。大气层主要由CO₂组成，形成极强温室效应，地表气压约为地球的92倍。',
    stats: [
      { label: '质量', value: '4.87 × 10²⁴ kg' },
      { label: '赤道半径', value: '6,051.8 km' },
      { label: '公转周期', value: '224.7 地球日' },
      { label: '自转周期', value: '243.0 地球日（逆）' },
      { label: '表面温度', value: '465°C' },
      { label: '卫星数量', value: '0' },
    ]
  },
  { name: '地球', en: 'Earth', r: 1.63, orbit: 25, phase: -0.63, speed: 1.000, tilt: 23.4, spin: 1.0,
    tagline: '目前已知宇宙中唯一孕育生命的星球。',
    desc: '地球是太阳系第三颗行星，也是目前唯一确认存在生命的天体。71%的表面被液态水覆盖，稳定的磁场屏蔽太阳风，适中的大气层提供温室保温，轴倾斜23.4°带来四季变化，共同构成生命存在的理想条件。',
    geology: '地球内部分为地壳、地幔、外核（液态铁镍）与内核（固态铁镍）四层。板块构造持续重塑地貌，造山运动、火山、地震均源于此。表面有七大洲四大洋，最高峰珠穆朗玛海拔8,848m，最深马里亚纳海沟深11,034m。',
    stats: [
      { label: '质量', value: '5.97 × 10²⁴ kg' },
      { label: '赤道半径', value: '6,371 km' },
      { label: '公转周期', value: '365.25 天' },
      { label: '自转周期', value: '23小时56分' },
      { label: '表面重力', value: '9.8 m/s²' },
      { label: '卫星数量', value: '1（月球）' },
    ]
  },
  { name: '火星', en: 'Mars', r: 1.17, orbit: 33, phase: 2.34, speed: 0.802, tilt: 25.2, spin: 0.97,
    tagline: '红色星球，太阳系最高山脉与最深峡谷的家园。',
    desc: '火星因表面富含氧化铁而呈红色，是人类最有可能移民的行星候选。大气层极为稀薄，主要成分为CO₂，表面平均温度-60°C。自转周期与地球相近（24小时37分），同样有四季更替，北极冠有水冰存在。',
    geology: '火星表面有奥林匹斯山（高21km，太阳系最高火山）与水手号峡谷（长4,000km，深7km，太阳系最大峡谷）。南北半球地形迥异，北半球多低洼平原，南半球多古老高地。早期可能存在液态水海洋。',
    stats: [
      { label: '质量', value: '6.42 × 10²³ kg' },
      { label: '赤道半径', value: '3,389.5 km' },
      { label: '公转周期', value: '686.97 地球日' },
      { label: '自转周期', value: '24小时37分' },
      { label: '表面重力', value: '3.72 m/s²' },
      { label: '卫星数量', value: '2（火卫一、二）' },
    ]
  },
  { name: '木星', en: 'Jupiter', r: 4.9, orbit: 47, phase: -2.99, speed: 0.434, tilt: 3.1, spin: 2.15,
    tagline: '太阳系最大行星，一颗未能点燃的气态巨行星。',
    desc: '木星质量是其余所有行星总和的2.5倍。其巨大引力像"吸尘器"般保护了内太阳系，多次将来袭彗星偏转。木星自转极快，约10小时一圈，导致赤道明显隆起。若质量再大75倍，将足以点燃成为恒星。',
    geology: '木星无固态表面，主要由氢氦构成，深部氢气在极端压力下形成液态金属氢，产生太阳系最强磁场。大红斑是持续三百余年的反气旋风暴，直径曾达地球3倍。云带结构复杂，呈现多层次彩色条纹。',
    stats: [
      { label: '质量', value: '1.90 × 10²⁷ kg' },
      { label: '赤道半径', value: '71,492 km' },
      { label: '公转周期', value: '11.86 地球年' },
      { label: '自转周期', value: '9小时56分' },
      { label: '云顶温度', value: '-145°C' },
      { label: '卫星数量', value: '95颗（含木卫一~四）' },
    ]
  },
  { name: '土星', en: 'Saturn', r: 4.26, orbit: 62, phase: 0.43, speed: 0.323, tilt: 26.7, spin: 1.95,
    tagline: '拥有壮观光环系统，平均密度低于水的气态巨星。',
    desc: '土星光环宽度超过27万公里，厚度却不足1公里，主要由水冰颗粒和少量岩石碎屑组成。土星平均密度仅0.687 g/cm³，比水还轻，理论上可以漂浮在足够大的水面上。土卫六（泰坦）有浓厚氮气大气和液态甲烷湖，是寻找地外生命的重要目标。',
    geology: '与木星类似，土星无固态表面。内部结构由外到内为气态氢氦大气→液态氢层→液态金属氢层→岩石/冰核。土星风速可达1,800km/h，六边形极地气旋宽约32,000公里，成因仍有争议。',
    stats: [
      { label: '质量', value: '5.68 × 10²⁶ kg' },
      { label: '赤道半径', value: '60,268 km' },
      { label: '公转周期', value: '29.46 地球年' },
      { label: '自转周期', value: '10小时34分' },
      { label: '平均密度', value: '0.687 g/cm³' },
      { label: '卫星数量', value: '146颗（最多）' },
    ]
  },
  { name: '天王星', en: 'Uranus', r: 2.73, orbit: 77, phase: 2.01, speed: 0.228, tilt: 97.8, spin: 1.35,
    tagline: '侧躺旋转的冰巨星，拥有极度倾斜的磁轴。',
    desc: '天王星自转轴倾斜达97.8°，几乎是"侧躺"运行，导致极区会经历42年连续白昼后再是42年极夜。其蓝绿色外观源于大气中甲烷对红光的吸收。天王星磁轴相对自转轴偏斜59°，且不经过星球中心，形成极不规则的磁场。',
    geology: '天王星属于"冰巨星"，内部主要为水、氨、甲烷组成的"热冰"超临界流体，而非气态巨行星那样的氢氦为主。岩石核外包裹冰幔，无明显固态表面。表面特征较为平淡，云层活动不如木星活跃。',
    stats: [
      { label: '质量', value: '8.68 × 10²⁵ kg' },
      { label: '赤道半径', value: '25,559 km' },
      { label: '公转周期', value: '84.01 地球年' },
      { label: '自转周期', value: '17小时14分（逆）' },
      { label: '云顶温度', value: '-224°C' },
      { label: '卫星数量', value: '27颗' },
    ]
  },
  { name: '海王星', en: 'Neptune', r: 2.63, orbit: 93, phase: 1.24, speed: 0.182, tilt: 28.3, spin: 1.42,
    tagline: '太阳系最远行星，拥有太阳系最猛烈的风暴。',
    desc: '海王星是目前太阳系最外侧的行星（冥王星降级后），距太阳约45亿公里，光线到达需要4小时。其存在早在被观测到之前就由数学计算预测，是天体力学的辉煌成就。海卫一（特里同）是太阳系中唯一逆行的大型卫星，可能是捕获的柯伊伯带天体。',
    geology: '海王星与天王星同为冰巨星，内部由水、氨、甲烷冰构成。深蓝色外观比天王星更鲜艳，源于更高浓度的甲烷及未知成分。大暗斑是巨大反气旋风暴，风速达2,100km/h，是太阳系有记录的最高风速。',
    stats: [
      { label: '质量', value: '1.02 × 10²⁶ kg' },
      { label: '赤道半径', value: '24,622 km' },
      { label: '公转周期', value: '164.8 地球年' },
      { label: '自转周期', value: '16小时6分' },
      { label: '最高风速', value: '2,100 km/h' },
      { label: '卫星数量', value: '16颗' },
    ]
  },
];

const SUN_DATA = {
  name: '太阳', en: 'Sun', r: 6.1, tilt: 7.25, spin: 0.55,
  tagline: '太阳系的中心恒星，提供维持所有行星运转的能量。',
  desc: '太阳是一颗G型主序星，诞生于约46亿年前，预计还能燃烧50亿年。其质量占太阳系总质量的99.86%，引力主宰着所有天体的轨道。核心每秒将6亿吨氢聚变为氦，释放出相当于3.8×10²⁶瓦的能量，以光和粒子流的形式向外辐射。',
  geology: '太阳由外到内分为日冕、色球、光球、对流层、辐射层和核心。光球表面温度约5,500°C，核心温度高达1,500万°C。表面可见对流胞（米粒组织）和偶发的太阳黑子，黑子温度约3,800°C，因此相对周边显得暗。太阳黑子活动遵循约11年的周期。',
  stats: [
    { label: '质量',     value: '1.99 × 10³⁰ kg' },
    { label: '半径',     value: '696,340 km' },
    { label: '表面温度', value: '5,500°C' },
    { label: '核心温度', value: '1,500万°C' },
    { label: '自转周期', value: '25天（赤道）' },
    { label: '距地球',   value: '1 AU · 约1.5亿km' },
  ],
  mesh: null,   // filled by overview.js after sun mesh is created
};

const MOON_DATA = {
  name: '月球', en: 'Moon', r: 0.46, tilt: 6.7,
  parentPlanetName: 'Earth',
  tagline: '地球唯一的天然卫星，潮汐锁定的荒芜世界。',
  desc: '月球是地球唯一的天然卫星，直径3,474km，距地球约38.4万km。由于潮汐锁定，月球始终以同一面朝向地球。月球没有大气层和液态水，表面温差极大，白昼可达127°C，夜晚降至-173°C。月球的引力是地球海洋潮汐的主要驱动力，同时也稳定了地球的自转轴倾斜。',
  geology: '月球表面分为月海（暗色玄武岩平原，约占正面31%）和月陆（亮色斜长岩高地，更为古老）。月海形成于约30-39亿年前的火山活动，月陆则保存了超过44亿年的撞击记录。南极艾特肯盆地直径约2,500km，深13km，是太阳系最大的确认撞击盆地之一。月球内部已冷却固化，月震极少且微弱。',
  stats: [
    { label: '质量', value: '7.34 × 10²² kg' },
    { label: '半径', value: '1,737 km' },
    { label: '公转周期', value: '27.3 地球日' },
    { label: '距地球', value: '384,400 km' },
    { label: '表面重力', value: '1.62 m/s²' },
    { label: '表面温度', value: '-173°C ~ 127°C' },
  ],
};

// Shared helper: resolve the planet-def key ('sun' | 'earth' | …) from a
// planet object (planets use `en`, the sun is special-cased).
function planetKey(p) {
  return (p === SUN_DATA) ? 'sun' : (p.en || '').toLowerCase();
}
