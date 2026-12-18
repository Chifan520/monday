// ── Catalogue and demonstration orbits (pure data — meshes are built in overview.js) ─────────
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
  Saturn:[
    {key:'mimas',dist:10.36,r:.115,speed:.245,angle:3.37},
    {key:'enceladus',dist:10.84,r:.16,speed:.203,angle:1.12},
    {key:'titan',dist:11.4,r:.33,speed:.14,angle:5.15}
  ],
  Uranus:[
    {key:'miranda',dist:4.03,r:.14,speed:.29,angle:3.42},
    {key:'titania',dist:5.62,r:.24,speed:.17,angle:5.45}
  ],
  Neptune:[{key:'triton',dist:5.1,r:.24,speed:-.23,angle:3.68}]
};

// The archive uses measured values, never map radii, phases or animation rates.
// "source" is a NASA Science path for offline editorial checks, never fetched.
function planetKey(p) { return p.key || p.en.toLowerCase(); }
function stat(label,value) { return {label,value}; }
function planetStats(mass,radius,year,day,label,value,moons) {
  return [stat('质量',mass),stat('平均半径',radius),stat('绕日周期',year),stat('恒星自转周期',day),
    stat(label,value),stat('卫星数 · 2026.12',moons+' 颗')];
}
function moonStats(mass,radius,period,axis,gravity,density) {
  return [stat('质量',mass+' kg'),stat('平均半径',radius+' km'),stat('绕行星周期',period),
    stat('轨道半长轴',axis+' km'),stat('重力近似值',gravity+' m/s²'),stat('平均密度',density+' g/cm³')];
}

const PLANETS = [
  { name: '水星', en: 'Mercury', r: 0.71, orbit: 12, phase: -2.8, speed: 1.607, tilt: 0.03, spin: 0.30,
    kind:'rocky', source:'mercury/facts/',
    tagline:'离太阳最近，却有一些角落终年见不到阳光。',
    desc:'水星每绕太阳两圈，自转恰好三圈。从一次日出等到下一次日出，要过约 176 个地球日，相当于水星上的两年。',
    geology:'水星几乎没有能储存热量的大气。赤道白昼可达 430°C，夜晚降到约 −180°C。两极的深坑里，阳光照不到的地方留存着水冰。',
    stats:planetStats('3.30 × 10²³ kg', '2,439.4 km', '87.97 日', '58.65 日',
      '表面重力', '3.70 m/s²', '0')
  },
  { name: '金星', en: 'Venus', r: 1.3, orbit: 18, phase: .62, speed: 1.174, tilt: 177.4, spin: 0.24,
    kind:'rocky', source:'venus/venus-facts/',
    tagline:'厚云反射阳光，云下的地面却比水星更热。',
    desc:'金星自东向西旋转，太阳从西方升起。它相对恒星自转一圈要约 243 个地球日，但从一次日出到下一次日出只需约 117 天。',
    geology:'浓厚的二氧化碳大气让地表热量难以散失，硫酸云遮住了地面。雷达穿过云层，绘出了辽阔的熔岩平原和成片火山。',
    stats:planetStats('4.87 × 10²⁴ kg', '6,051.8 km', '224.7 日', '243 日（逆行）',
      '地表均温', '约 465°C', '0')
  },
  { name: '地球', en: 'Earth', r: 1.63, orbit: 25, phase: -0.63, speed: 1.000, tilt: 23.4, spin: 1.0,
    kind:'rocky', source:'earth/facts/',
    tagline:'蓝色海洋、白色云旋和夜侧灯火同时可见。',
    desc:'地球处在液态水能长期留在地表的环境中。海洋吸收和释放热量，风和洋流把热量带向高纬地区，调节着各地的气候。',
    geology:'地壳与最上部地幔组成的岩石圈分成多块板块。洋中脊不断长出新洋壳，部分老洋壳沿海沟潜入地幔，海底比许多大陆岩石年轻得多。',
    stats:planetStats('5.97 × 10²⁴ kg', '6,371 km', '365.26 日', '23 时 56 分',
      '表面重力', '9.80 m/s²', '1')
  },
  { name: '火星', en: 'Mars', r: 1.17, orbit: 33, phase: 2.34, speed: 0.802, tilt: 25.2, spin: 0.97,
    kind:'rocky', source:'mars/facts/',
    tagline:'今天的风卷起红尘，古老河谷却留下流水的痕迹。',
    desc:'火星地轴的倾角与地球相近，也有四季。它的大气以二氧化碳为主，地表气压很低，液态水很难在露天环境中长期存在。',
    geology:'含铁矿物氧化后给尘土染上红色。轨道影像中可以辨认出分叉河谷和扇形三角洲，探测车还在古湖床里找到了水中沉积的岩层。',
    stats:planetStats('6.42 × 10²³ kg', '3,389.5 km', '686.98 日', '24 时 37 分',
      '表面重力', '3.71 m/s²', '2')
  },
  { name: '木星', en: 'Jupiter', r: 4.9, orbit: 47, phase: -2.99, speed: 0.434, tilt: 3.1, spin: 2.15,
    kind:'gas', source:'jupiter/jupiter-facts/',
    tagline:'转一圈不到十小时，云顶上却有延续百年的风暴。',
    desc:'木星是太阳系质量最大的行星。它快速自转，赤道向外鼓起。四颗大卫星各有不同的演化经历，从遍布火山的木卫一到满是撞击坑的木卫四。',
    geology:'明暗云带之间有方向相反的急流。向云层深处，压力不断升高，氢逐渐变成能导电的金属氢。内部导电流体的运动维持着强磁场。',
    stats:planetStats('1.90 × 10²⁷ kg', '69,911 km', '11.86 年', '约 9 时 56 分',
      '平均密度', '1.33 g/cm³', '115')
  },
  { name: '土星', en: 'Saturn', r: 4.26, orbit: 62, phase: 0.43, speed: 0.323, tilt: 26.7, spin: 1.95,
    kind:'gas', source:'saturn/facts/',
    tagline:'从侧面看，宽阔的光环几乎会消失。',
    desc:'土星的光环由各自绕行的无数冰粒和岩屑组成。内侧颗粒转得快，外侧转得慢。卫星在特定位置反复拉扯环粒，塑造出一些明显的环缝。',
    geology:'氢和氦占据了土星大气的绝大部分。浅色雾层遮住一部分云带，北极附近却能看到棱角分明的急流。深处的压力足以让氢呈现金属性。',
    stats:planetStats('5.68 × 10²⁶ kg', '58,232 km', '29.45 年', '约 10 时 39 分',
      '平均密度', '0.687 g/cm³', '293')
  },
  { name: '天王星', en: 'Uranus', r: 2.73, orbit: 77, phase: 2.01, speed: 0.228, tilt: 97.8, spin: 1.35,
    kind:'ice', source:'uranus/facts/',
    tagline:'自转轴几乎躺在轨道面内，两极轮流朝向太阳。',
    desc:'天王星绕太阳一周约需 84 个地球年。至日附近，一极长时间被照亮，另一极处在黑暗中。每个极点的极昼、极夜各持续约 42 年。',
    geology:'高层大气中的甲烷吸收红光，雾霾也会影响蓝绿色的深浅。模型推测下方富含水、氨和甲烷，它们在高温高压下的状态与日常的冰不同。',
    stats:planetStats('8.68 × 10²⁵ kg', '25,362 km', '84.02 年', '17 时 14 分（逆）',
      '平均密度', '1.27 g/cm³', '29')
  },
  { name: '海王星', en: 'Neptune', r: 2.63, orbit: 93, phase: 1.24, speed: 0.182, tilt: 28.3, spin: 1.42,
    kind:'ice', source:'neptune/neptune-facts/',
    tagline:'阳光已经很弱，云层中的风却格外猛烈。',
    desc:'海王星是八颗行星中距太阳最远的一颗。天文学家先从天王星轨道的偏差推算出一颗未知行星的位置，1846 年的望远镜观测证实了它的存在。',
    geology:'大气主要由氢、氦和少量甲烷组成。明亮的高云在暗色风暴附近形成。内部持续向外散热，深层可能有大量水、氨和甲烷，具体组成仍有争议。',
    stats:planetStats('1.02 × 10²⁶ kg', '24,622 km', '164.8 年', '约 16 时 6 分',
      '平均密度', '1.64 g/cm³', '16')
  }
];

const SUN_DATA = {
  name:'太阳', en:'Sun', r:6.1, tilt:7.25, spin:.55, kind:'star', source:'sun/facts/',
  tagline:'太阳发出的光，约需 8 分 20 秒才能抵达地球。',
  desc:'太阳是太阳系唯一的恒星。核心的氢核聚变成氦，释放的能量穿过辐射区和对流区，最终从我们看到的明亮光球层向外辐射。',
  geology:'太阳由等离子体组成，赤道比两极转得快。磁场随物质运动而扭曲，形成黑子和拱起的日珥。黑子数量的变化周期约为 11 年。',
  stats:[stat('质量','1.99 × 10³⁰ kg'),stat('半径','约 69.6 万 km'),stat('光球温度','约 5,500°C'),
    stat('核心温度','约 1,500 万°C'),stat('赤道自转周期','约 25 日'),stat('日地平均距离','约 1.5 亿 km')]
};

const MOON_DATA = {
  name:'月球', en:'Moon', r:.46, tilt:6.7, kind:'moon', source:'moon/facts/',
  tagline:'从地球看去，月球总把大致相同的一面朝向我们。',
  desc:'月球自转一周和绕地球一周所需的时间相同。太阳照亮月球的一半，从地球看到的受光部分不断变化，约 29.5 天完成一次月相循环。',
  geology:'暗色月海是熔岩铺成的平原，亮色高地保留了更多古老撞击坑。月球只有极稀薄的外逸层。月震等观测表明，深处的固态内核外仍有液态层。',
  stats:moonStats('7.35 × 10²²','1,737.4','27.32 日','384,400','1.62','3.34')
};

// Satellite membership and the order of links are defined in SATELLITE_ORBITS.
const MOON_ARCHIVES = {
  phobos:{
    name:'火卫一', en:'Phobos', source:'mars/moons/phobos/',
    tagline:'这颗小卫星在火星天空中从西边升起。',
    desc:'火卫一绕行一周只需约 7 小时 39 分，比火星自转快得多。潮汐作用正在让它逐渐靠近火星，几千万年后可能撞向火星，或先被撕裂成环。',
    geology:'火卫一最长处只有约 27 千米，斯蒂克尼撞击坑就占了约 9 千米。细尘覆盖着坑底，长沟横过周围的坡地。沟槽的成因仍有几种解释。',
    stats:moonStats('1.06 × 10¹⁶','11.08','7 时 39 分','9,375','0.0058','1.87')
  },
  deimos:{
    name:'火卫二', en:'Deimos', source:'mars/moons/deimos/',
    tagline:'细碎的岩屑让这颗小卫星显得格外平滑。',
    desc:'火卫二比火卫一小，离火星更远。它绕行一圈稍慢于火星自转，从火星地面看，它在天空中移动得很慢。两颗火卫的来历仍未确定。',
    geology:'撞击溅出的碎屑有一部分落回地表，掩埋了许多小坑。高处的亮色条带可能是细料沿坡滑落后，露出的较新物质。',
    stats:moonStats('1.44 × 10¹⁵','6.2','30 时 18 分','23,460','0.0025','1.47')
  },
  io:{
    name:'木卫一', en:'Io', source:'jupiter/jupiter-moons/io/',
    tagline:'木星的引力不断揉动岩石，火山反复改写地表。',
    desc:'木卫一是太阳系火山活动最强烈的天体。它与木卫二、木卫三的轨道彼此牵制，绕行时与木星的距离略有变化，潮汐形变把机械能转化成热。',
    geology:'熔岩流掩埋旧地形，硫和二氧化硫沉积出黄、红、白相间的斑块。喷发扬起的物质能升到数百千米高，一部分最终成了环绕木星的带电粒子。',
    stats:moonStats('8.93 × 10²²','1,821.5','1.77 日','421,800','1.80','3.53')
  },
  europa:{
    name:'木卫二', en:'Europa', source:'jupiter/jupiter-moons/europa/europa-facts/',
    tagline:'冰面布满交错的长线，下面可能藏着全球性海洋。',
    desc:'伽利略号测到木卫二随木星磁场变化而产生的感应磁场。冰下若有一层能导电的咸水，就能解释这种信号。海洋的深度和冰壳的厚度仍待测量。',
    geology:'表面以水冰为主，大撞击坑很少。潮汐拉伸可能使冰壳开裂。部分区域能看到冰块错位后重新冻结的痕迹，裂缝旁的红褐色物质仍在研究中。',
    stats:moonStats('4.80 × 10²²','1,560.8','3.55 日','671,100','1.31','3.01')
  },
  ganymede:{
    name:'木卫三', en:'Ganymede', source:'jupiter/jupiter-moons/ganymede/facts/',
    tagline:'比水星还大，拥有自己产生的磁场。',
    desc:'木卫三是太阳系最大的卫星。它的磁场在木星更大的磁场中围出一片独立区域。哈勃望远镜观测到的极光摆动，为冰下咸水海洋提供了线索。',
    geology:'深色地区密布古老撞击坑，浅色带中则排列着成束的沟槽与山脊。两类地貌的交界记录了冰壳受到拉伸、破裂和重新铺展的历史。',
    stats:moonStats('1.48 × 10²³','2,631.2','7.15 日','1,070,400','1.43','1.94')
  },
  callisto:{
    name:'木卫四', en:'Callisto', source:'jupiter/jupiter-moons/callisto/',
    tagline:'一圈圈撞击留下的波纹，保存在古老的冰壳上。',
    desc:'木卫四在四颗伽利略卫星中离木星最远。潮汐加热较弱，地表很少被大范围翻新。探测器测得的磁场变化提示，深处仍可能存在液态水。',
    geology:'暗色冰岩地表上，大量新旧撞击坑彼此覆盖。瓦尔哈拉盆地的中心较亮，周围分布着一系列同心环状断裂，跨度达数千公里。',
    stats:moonStats('1.08 × 10²³','2,410.3','16.69 日','1,882,700','1.24','1.83')
  },
  mimas:{
    name:'土卫一', en:'Mimas', source:'saturn/moons/mimas/',
    tagline:'一个撞击坑就横跨了这颗卫星直径的近三分之一。',
    desc:'土卫一离土星环很近，绕行一周不到一个地球日。它每绕一圈，卡西尼环缝内缘附近的冰粒约绕两圈。反复的引力牵引改变了环粒的轨道。',
    geology:'低密度表明水冰占了很大比例。赫歇尔撞击坑有陡峭的坑壁和突起的中央峰。它周围仍能看到不少小坑，说明这里经历过多次撞击。',
    stats:moonStats('3.75 × 10¹⁹','198.2','22 时 36 分','186,000','0.064','1.15')
  },
  enceladus:{
    name:'土卫二', en:'Enceladus', source:'mission/cassini/science/enceladus/',
    tagline:'冰下海洋的物质正从南极裂缝喷向太空。',
    desc:'卡西尼号曾穿过羽流，探测到水蒸气、含盐冰粒和有机物。卫星的轻微摆动表明，冰壳与岩质核心之间隔着一片全球性的液态海洋。',
    geology:'北侧地形保留着撞击坑，南极附近的冰面更年轻。四条较暖的长裂缝是喷流的主要出口。部分冰粒落回表面，另一些补充了土星稀薄的 E 环。',
    stats:moonStats('1.08 × 10²⁰','252.1','1.37 日','238,400','0.113','1.61')
  },
  titan:{
    name:'土卫六', en:'Titan', source:'saturn/moons/titan/facts/',
    tagline:'泰坦也有云、雨、河流和湖泊，流动的却是甲烷和乙烷。',
    desc:'土卫六是土星最大的卫星。以氮气为主的大气比地球大气更稠密。阳光分解高空的甲烷，生成的复杂有机物形成橙色雾霾，遮住了地面。',
    geology:'地表约 −179°C，水冰坚硬得像岩石。卡西尼号用雷达穿透雾层，发现赤道附近的沙丘和高纬度的湖海。惠更斯号降落时拍到了分叉的河道。',
    stats:moonStats('1.35 × 10²³','2,574.8','15.95 日','1,222,000','1.35','1.88')
  },
  miranda:{
    name:'天卫五', en:'Miranda', source:'uranus/moons/miranda/',
    tagline:'相邻的冰原上，山脊和沟谷突然换了方向。',
    desc:'天卫五是天王星五颗大卫星中最小、最靠内的一颗。旅行者 2 号飞掠时主要看到了南半球，那里的古老坑地与较年轻的条带紧密相接。',
    geology:'三处大型冕状地形由平行的山脊和谷地围合而成，边界十分清晰。冰壳内部受热、变形可能参与了它们的形成，具体过程还有争议。',
    stats:moonStats('6.4 × 10¹⁹','235.8','1.41 日','129,850','0.077','1.18')
  },
  titania:{
    name:'天卫三', en:'Titania', source:'uranus/moons/titania/',
    tagline:'漫长的断谷切过撞击坑，记录了冰壳的伸展。',
    desc:'天卫三是天王星最大的卫星。旅行者 2 号拍下的影像里，灰褐色地表上交错着走向不同的断层，有些谷地绵延超过 1,000 千米。',
    geology:'断层两侧的地表曾经被拉开，部分地块随之下沉。向阳的谷壁上分布着反光很强的物质，可能是冰霜。地表下方的结构仍缺少直接测量。',
    stats:moonStats('3.40 × 10²¹','788.9','8.71 日','436,300','0.36','1.65')
  },
  triton:{
    name:'海卫一', en:'Triton', source:'neptune/moons/triton/',
    tagline:'海王星最大的卫星，沿行星自转的反方向绕行。',
    desc:'海卫一的逆行轨道很特别。它可能曾是海王星轨道以外的一颗独立天体，后来被海王星的引力捕获。它拥有一层以氮为主的稀薄大气。',
    geology:'极冷的地表覆盖着氮冰。旅行者 2 号曾拍到南半球升起的暗色羽流，颗粒被风带向一侧。阳光加热透明冰层下的物质，可能触发了喷发。',
    stats:moonStats('2.14 × 10²²','1,352.6','5.88 日（逆行）','354,800','0.78','2.06')
  }
};

// Osculating solutions at different epochs. See doc/content/catalogue.md.
// The five values in path are the original compressed demonstration orbits.
function cometStats(size,period,q,Q,e,inclination) {
  return [stat('彗核尺度',size),stat('绕日周期',period),stat('近日点距离',q+' AU'),
    stat('远日点距离',Q+' AU'),stat('轨道偏心率',e),stat('轨道倾角',inclination+'°')];
}
const COMET_ARCHIVES = [
  {
    key:'halley', name:'哈雷彗星', en:'1P/Halley', source:'solar-system/comets/1p-halley/',
    path:[19,176,-.36,1.08,.00018],
    tagline:'每隔约 76 年，这颗逆行的彗星就会重返太阳附近。',
    desc:'天文学家哈雷推断，三次观测记录指向同一颗彗星。1986 年，乔托号飞近彗核，拍下了细长的暗色轮廓。它预计将在 2061 年再次经过近日点。',
    geology:'受热的冰直接升华成气体，夹带尘粒从局部喷出，形成包围彗核的彗发。太阳风带走带电气体，拉出近乎笔直的蓝色离子尾。',
    stats:cometStats('约 15 × 8 km','约 76 年','0.575','35.3','0.968','162')
  },
  {
    key:'hale-bopp', name:'海尔-波普彗星', en:'C/1995 O1 (Hale-Bopp)', source:'solar-system/comets/c-1995-o1-hale-bopp/',
    path:[25,210,.53,-2.63,.00024],
    tagline:'1997 年春天，两条颜色迥异的长尾横过夜空。',
    desc:'海尔和波普在 1995 年独立发现了这颗长周期彗星。发现时它还在木星轨道之外，却已有明显的彗发。行星引力会改变它数千年一周的轨道。',
    geology:'蓝色离子尾指向背离太阳的一侧。尘粒受太阳光压推动，也保留着原来的轨道速度，铺成宽阔的弯尾。彗核大小来自间接估算，外形为示意。',
    stats:cometStats('直径约 60 km','约 2,360 年','0.891','354','0.995','89.3')
  },
  {
    key:'67p', name:'67P 彗星', en:'67P/Churyumov-Gerasimenko', source:'solar-system/comets/67p-churyumov-gerasimenko/',
    path:[28,192,.23,2.96,.00021],
    tagline:'彗核一大一小的两瓣，在狭窄的颈部相连。',
    desc:'丘留莫夫－格拉西缅科彗星属于木星族彗星。罗塞塔号曾伴随它绕日飞行，记录了它靠近太阳时的变化。2014 年，菲莱着陆器抵达彗核表面。',
    geology:'悬崖、巨石和尘埃覆盖的平原分布在两瓣上。颈部附近曾出现明亮的喷流。研究者推测，两块较小的天体在低速相遇后结合，形成了今天的轮廓。',
    stats:cometStats('长约 4.3 km','约 6.44 年','1.24','5.68','0.641','7.04')
  }
];
