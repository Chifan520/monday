// Draw each vignette once when the feature panel opens, in 48-unit coordinates.
(() => {
  const entries={
    phobos:[
      ['stickney','斯蒂克尼坑','Stickney Crater','转到坑壁受到侧光的一面，能看清巨坑把原本不规则的轮廓又削去一块。探测器还在坑内拍到较小的撞击坑，见证了后来发生的碰撞。'],
      ['furrows','平行的沟槽','Grooves','细长的沟槽成组横过岩面。有的解释认为潮汐应力拉开了裂口，也有研究把它们与滚动的岩块联系起来，尚无统一结论。'],
      ['inward','收缩的轨道','Orbital Decay','火卫一比火星自转得快。它在火星上激起的潮汐隆起稍稍落后于它，反过来牵拉卫星，让它每过一百年就向火星靠近约两米。']
    ],
    deimos:[
      ['soft','浅浅的坑缘','Shallow Craters','与火卫一对照，火卫二的坑缘看起来更柔和。松散的岩屑沿坡移动，填平了小坑的一部分，远看便少了尖锐的阴影。'],
      ['slide','亮色滑痕','Bright Streaks','陡坡下方的浅色条带提示表面曾有物质滑动。火卫二的重力很弱，撞击扬起的颗粒有的逃向太空，有的重又落回地面。'],
      ['outer','缓慢的升落','Outer Orbit','看插图中靠外的轨道。火卫二和火星自转的方向相同，周期也相近。在火星地面上，人们要等很长时间才会看到它从升起走到落下。']
    ],
    io:[
      ['caldera','火山口与熔岩','Volcanic Calderas','黄白色地表上散布着深色洼地。这里常有高温熔岩流出，颜色较深的新熔岩与旁边浅色的二氧化硫霜形成鲜明对照。'],
      ['sulfur','伞形喷发','Volcanic Plumes','留意边缘升起的淡色羽流。喷出物沿弧线飞行，落回地表时会围绕喷口铺成一圈。不同成分和温度让硫沉积物呈现多种颜色。'],
      ['resonance','一、二、四圈','Orbital Resonance','木卫三每绕木星一圈，木卫二约绕两圈，木卫一约绕四圈。这种规律让三颗卫星周期性地相互牵引，持续为木卫一的火山提供热源。']
    ],
    europa:[
      ['ridges','成对冰脊','Double Ridges','找一条红褐色长线，沿着它看两侧较亮的边。许多长线由两条平行的冰脊夹着一道凹槽组成，能跨越很长一段冰原。'],
      ['chaos','错位的冰块','Chaos Terrain','有的冰原看起来像一幅被打乱的拼图。相邻冰块上的条纹还能彼此对上，却已经转过角度，提示冰块曾经断开并移动。'],
      ['sea','冰下的咸水','Subsurface Ocean','外层的冰与深处的岩石之间，可能有一层能导电的液态水。木星的磁场不断变化，若内部有咸水，就会产生可被探测器测到的磁响应。']
    ],
    ganymede:[
      ['grooved','成束的沟纹','Grooved Terrain','浅色地带里，细长的脊和谷常大致平行。冰壳受到拉伸时，有的地块沿断层下陷，旁边的高地便显得像一条条长脊。'],
      ['contrast','两代地表','Dark and Light Ice','对照相邻的深色和浅色区域。深色地带积累了更多撞击坑，浅色条带从中穿过。科学家据此判断这些条带形成得较晚。'],
      ['magnet','极光环','Auroral Ovals','带电粒子沿磁力线进入高纬地区，让稀薄大气发光。木星磁场的变化会让极光环摆动，冰下导电层则可能减小摆幅。']
    ],
    callisto:[
      ['valhalla','瓦尔哈拉盆地','Valhalla Basin','从中心的亮斑向外找一圈圈弧线。巨大的撞击让下方较软的物质发生流动，外层冰壳随之开裂，留下多重环状构造。'],
      ['rays','放射状亮纹','Crater Rays','一些撞击坑周围有向外伸展的亮纹。撞击掀开较暗的表层，把较明亮的冰质碎屑抛向四周，落下后便出现了这些射纹。'],
      ['chain','成串的撞击坑','Crater Chains','有些坑的中心几乎排成一条直线。靠近木星的小天体可能先被潮汐力扯成一串碎块，随后沿相近路径接连撞上木卫四。']
    ],
    mimas:[
      ['herschel','赫歇尔坑','Herschel Crater','这个圆坑在小小的冰球上占了很大一块。观察亮起的弧形坑缘和对面的阴影，沿轮廓转动视角，更容易看出坑有多深。'],
      ['summit','坑底中央峰','Central Peak','撞击瞬间，坑底的物质被压向深处。压力解除后，受到挤压的地层向上回弹，在凹陷的坑底中央留下突起的山峰。'],
      ['division','光环中的空隙','Cassini Division','土卫一周期性地拉扯特定轨道上的冰粒，影响卡西尼环缝的边界。切回土星，从略高于环面的方向观察两条亮环之间的暗带。']
    ],
    enceladus:[
      ['stripes','南极虎纹','Tiger Stripes','朝南极方向转动，寻找几道近乎平行的蓝色裂缝。这里比周围温暖，裂缝会随着潮汐应力改变而张开或收紧。'],
      ['jets','冰晶羽流','Ice Plumes','让南极靠近天体轮廓，白色喷流在深空背景前最显眼。微小的冰粒散射阳光，逆光时，探测器能更清楚地拍到它们。'],
      ['hydrothermal','海底热源','Hydrothermal Vents','卡西尼号在喷出物中找到了微小的二氧化硅颗粒。实验表明，它们可能来自热水与岩石的接触，为研究冰下海底提供了线索。']
    ],
    titan:[
      ['mist','层层橙雾','Haze Layers','沿圆面外缘观察橙色渐变。视线越贴近边缘，穿过的雾层就越长。高空中的微小颗粒散射阳光，使地表细节难以辨认。'],
      ['lakes','极地湖海','Polar Lakes','看插图中曲折的岸线。雷达图上，平静的液面常显得很暗。泰坦的湖里主要是液态甲烷和乙烷，最大的湖海集中在北极附近。'],
      ['rain','甲烷降雨','Methane Rain','甲烷蒸发、凝结成云再降下，沿地面汇成河道。在如此寒冷的环境中，扮演地球上岩石角色的往往是坚硬的水冰。']
    ],
    miranda:[
      ['coronae','冕状地形','Coronae','在浅色区域寻找嵌套的弧线和折角。不同方向的山脊围出几块近似椭圆或多边形的地貌，从远处看，像单独拼上去的几片冰壳。'],
      ['cliffs','断崖与阴影','Fault Scarps','旅行者 2 号拍到的长断崖，在低角度阳光下拖出很深的阴影。探测器可以结合太阳高度和影子的长度，估算崖壁的落差。'],
      ['patches','新旧地形交界','Terrain Boundaries','一边是密布小坑的旧地面，另一边却是坑很少的平行沟脊。观察两者交界处被切断的线条，就能推断出地形变化的先后。']
    ],
    titania:[
      ['fault','长断谷','Rift Valleys','看切过撞击坑的长线。两条断层之间的地块下沉，留下底部较平、两侧陡峭的谷地。谷壁受光时，阴影能帮助辨认断层的走向。'],
      ['frost','谷壁上的亮斑','Bright Deposits','一些朝向太阳的谷壁特别明亮，可能覆盖着冰霜。还要结合光谱判断物质的组成，亮度本身也会受到坡度和光照方向的影响。'],
      ['stretch','冰壳的拉伸','Crustal Extension','相交的断谷指向不同方向，说明外壳曾受到拉伸。一种解释认为内部的水冻结时膨胀，撑开了外壳，这个过程仍有待验证。']
    ],
    triton:[
      ['backward','逆向绕行','Retrograde Orbit','从海王星北极一侧看，海卫一绕行的方向与多数大型卫星相反。这一反常方向让科学家想到，它可能在别处形成后才被捕获。'],
      ['cap','氮冰极冠','Nitrogen Ice Cap','南半球一大片浅色区域覆盖着挥发性冰。季节变化使部分冰升华，气体又能在更冷的地方凝结，极冠的边界也会随之移动。'],
      ['streaks','风吹过的羽流','Plume Trails','旅行者 2 号曾看到暗色物质先向上喷出，随后在高空转向。落回地面的颗粒在浅色冰原上留下细长暗纹，记录了当时的风向。']
    ],
    halley:[
      ['spindle','细长的暗核','Elongated Nucleus','沿长轴转动彗核，能看出两端的厚薄差别。乔托号发现，这块冰与尘埃的混合体表面很暗，只有少数区域在猛烈喷气。'],
      ['ion','蓝色离子尾','Ion Tail','先看细长而较直的蓝尾。气体受到太阳辐射后失去电子，带电粒子被太阳风中的磁场带走。彗星远离太阳时，尾巴仍指向背日侧。'],
      ['return','再访太阳','Periodic Returns','哈雷把多次观测串联成一条闭合轨道。他预言这颗彗星会再次出现，后来的人果然在 1758 年末看到了它。每次回归的间隔会略有变化。']
    ],
    'hale-bopp':[
      ['coma','明亮的彗发','Coma','先看彗核外的淡色光团。气体和尘埃离开彗核后向四周扩散，构成宽大的彗发。地面望远镜常常很难从亮雾中分辨真正的彗核。'],
      ['dust','弯曲的尘尾','Dust Tail','偏暖的宽尾由尘粒反射阳光形成。较小颗粒更容易被光压推开，大小不同的颗粒沿不同轨道散开，便铺出一把弯曲的扇面。'],
      ['tilted','陡斜的轨道','Orbital Inclination','它的真实轨道面几乎垂直于地球轨道面。图中两条椭圆表示这种夹角。全景为了便于同时观察三颗彗星，压缩了距离和倾角。']
    ],
    '67p':[
      ['lobes','相连的两瓣','Two Lobes','从侧面看，彗核有一大一小两瓣。两边岩层各自环绕不同的中心，这为两个独立天体曾经结合的解释提供了依据。'],
      ['neck','颈部喷流','Neck Jets','狭窄的颈部夹在两处高地之间。阳光照到含冰物质时，升华的气体卷起细尘。随彗核转动，一些喷流会轮流进入亮面和暗面。'],
      ['lander','菲莱的着陆','Philae Lander','这颗彗核的引力很弱。菲莱第一次接触地面后没有固定住，几次弹跳才停下。罗塞塔号后来在一道岩壁旁找到了它。']
    ]
  };

  function drawIllo(key,c) {
    const random=illustrationRandom(key);
    const fill=(path,col)=>{ c.fillStyle=col; c.fill(new Path2D(path)); };
    const stroke=(path,col,w=1)=>{
      c.strokeStyle=col;
      c.lineWidth=w;
      c.stroke(new Path2D(path));
    };
    function oval(x,y,r,h,paint,w=0,angle=0) {
      c.beginPath();
      c.ellipse(x,y,r,h,angle,0,Math.PI*2);
      if (w) { c.strokeStyle=paint; c.lineWidth=w; c.stroke(); }
      else { c.fillStyle=paint; c.fill(); }
    }
    function gradient(x,y,r,colors) {
      const g=c.createRadialGradient(x,y,0,x,y,r);
      colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
      return g;
    }
    function globe(x,y,r,a,b) {
      oval(x,y,r,r,gradient(x-r*.48,y-r*.49,r*1.52,[a,b,'#101723']));
    }
    function plain(color) {
      c.fillStyle=color;
      c.fillRect(0,0,48,48);
      for (let i=0;i<210;i++) {
        const x=random()*48, y=random()*48, r=random()*1.45;
        oval(x,y,r,r*.64,i%2 ? '#ffffff1c' : '#0c122525');
      }
    }
    function crater(x,y,r) {
      oval(x,y,r*1.07,r,'#f9e4cba6');
      oval(x+.9,y+.8,r*.94,r*.94,gradient(x+r*.36,y+r*.53,r*1.36,['#dcc7b0','#917865','#342e32']));
      oval(x-.3,y,r*.72,r*.72,'#383a4138');
    }
    const blue='#89d6fa', pale='#c8e4ee', warm='#dca36a';
    plain('#07101d');
    c.lineCap='round';
    c.lineJoin='round';
    switch(key) {
      case 'stickney': case 'soft': case 'herschel': case 'chain': case 'rays':
        plain(key==='herschel' ? '#92959a' : key==='soft' ? '#b09c88' : '#73665d');
        c.globalAlpha=key==='soft' ? .45 : 1;
        for(let i=0;i<28;i++) crater(random()*48,random()*48,1+random()*3.1);
        if (key==='chain') {
          for(let i=0;i<7;i++) crater(4+6.8*i,11+i*4,3.5-i*.18);
        } else if (key==='rays') {
          for(let i=0;i<66;i++){
            const a=i*2.4, r=random()*23;
            stroke('M22 23L'+(22+r*Math.cos(a))+' '+(23+r*Math.sin(a)),'#fff5e788',random()*1.1);
          }
          crater(22,23,6);
        } else {
          crater(24,23,key==='soft' ? 8 : 17);
          if (key==='herschel') fill('M18 26L24 17L29 26L25 28Z','#e1deda');
          if (key==='stickney') crater(30,29,4);
        }
        break;
      case 'valhalla':
        plain('#625146');
        for(let i=7;i<40;i+=3.7) oval(18,21,i,i*.92,'#e2c7a887',1.35);
        globe(18,21,6,'#ffe4c4','#cda786');
        break;
      case 'furrows': case 'grooved': case 'ridges': case 'stripes': case 'fault':
        plain(({stripes:'#d1ebef',ridges:'#d8c5ae',fault:'#90817c'})[key] || '#998475');
        if (key==='grooved' || key==='fault') { crater(11,12,10); crater(39,33,6); }
        c.translate(24,24);
        c.rotate(key==='grooved' ? .71 : -.52);
        for(let i=0,n=({stripes:4,ridges:2,fault:1})[key] || 9;i<n;i++) {
          const x=(i-(n-1)/2)*(n===4 ? 9 : 3.75);
          c.save();
          c.translate(x,0);
          const shape=key==='ridges' ? 'M4 -36Q-6 -9 3 3T2 36' : 'M-1 -36L1 -7L0 -4L1 5L1 12L4 36';
          stroke(shape,'#f1eddbb5',n===1 ? 9 : 3.1);
          c.translate(1,.7);
          stroke(shape,key==='stripes' ? '#4582a3' : '#573829c9',n===1 ? 5 : 1.72);
          c.restore();
        }
        break;
      case 'slide': case 'cliffs': case 'frost': case 'stretch': case 'summit':
        plain('#686976');
        fill('M0 15L7 12L17 18L29 11L35 16L48 8V48H0Z','#b6a797');
        fill('M0 17L16 20L25 24L31 17L43 12L48 16V48H0Z','#73625b');
        fill('M0 27L8 22L17 26L30 30L36 37L48 32V48H0Z','#aa998a');
        if (key==='summit') {
          fill('M0 14Q5 36 25 34T48 10L48 48H0Z','#524941');
          fill('M10 34L25 15L39 32Z','#e1d4c6');fill('M20 34L25 15L39 32Z','#8e7b6c');
        } else if (key==='stretch') {
          fill('M18 13L23 33L29 34L35 13L29 6Z','#2f2f39');
          stroke('M3 8H15M7 5L3 8L7 11M45 8H33M41 5L45 8L41 11',pale,1.6);
        } else if (key==='cliffs') {
          fill('M0 10L16 14L23 8L28 12V34L20 38L0 34Z','#d9c9b8');
          fill('M28 12L44 32L36 37L28 34Z','#282734');
        } else {
          stroke(key==='slide' ? 'M13 15L27 32L25 33L20 29M19 19L32 34' : 'M5 15L16 18L23 23L29 14L43 11',
            key==='slide' ? '#e5c497' : '#dae4e7',3.2);
        }
        break;
      case 'inward': case 'outer': case 'resonance': case 'backward': case 'return': case 'tilted': {
        const long=key==='return' || key==='tilted', x=long ? 13 : 24;
        const big=key==='resonance' ? warm : key==='backward' ? '#416dbe' : long ? '#ffab4e' : '#c46843';
        if (long) {
          oval(24,24,21,10,'#89bdd0b5',.85,-.27);
          if(key==='tilted') oval(25,24,9,23,warm,1,.19);
          globe(42,14,2.4,pale,blue);
        } else {
          for (let i=0;i<(key==='resonance' ? 3 : 2);i++) {
            const r=13+5*i;
            oval(x,24,r,r*.76,'#77bcca8c',.72,-.25);
            if (key==='resonance') globe(x+(i===1 ? -r : r)*.92,22+.15*r,2.5,pale,warm);
          }
          if (key!=='resonance') {
            const inner=key==='inward';
            globe(inner ? 12 : 39,inner ? 30 : 14,3.6,pale,'#9e8b7e');
            stroke(key==='backward' ? 'M34 10L39 13L35 17' : 'M20 37L16 40L21 42',blue,1.65);
          }
        }
        globe(x,25,long ? 5 : 9,'#fff2c6',big);
        break;
      }
      case 'caldera':
        plain('#e5aa49');
        oval(19,19,16,12,'#bc5126'); oval(19,19,12,7,'#703627');
        stroke('M11 16Q19 11 27 18T31 31T43 45','#f58b22',4.3);
        stroke('M11 16Q19 11 27 18T31 31T43 45','#44252a',2.1);
        break;
      case 'jets': case 'sulfur': case 'neck': case 'streaks': {
        const volcanic=key==='sulfur', comet=key==='neck';
        globe(24,67,37,volcanic ? '#ffcd60' : comet ? '#947b69' : '#b4dcee','#48566a');
        if(comet) {globe(6,35,15,'#c3aa92','#634a42'); globe(41,38,17,'#978d87','#51453d');}
        for(let i=0;i<30;i++) {
          const t=(random()-.5);
          const path=volcanic ? 'M24 31Q24 -6 '+(24+t*47)+' 18' :
            key==='streaks' ? 'M18 32Q16 13 21 12T'+(41+t*8)+' '+(10+t*12) :
            'M'+(23+t*8)+' 32Q24 20 '+(24+t*40)+' '+(6+random()*14);
          stroke(path,volcanic ? '#ffad5940' : '#9de2fe48',.48+random()*1.15);
        }
        break;
      }
      case 'sea': case 'hydrothermal':
        plain('#0e405c');
        fill('M0 0H48V12L37 16L28 11L12 14L0 9Z','#add6e1');
        fill('M0 0H48V6L36 9L28 5L19 7L9 9L0 5Z','#edf7fa');
        fill('M0 38L11 34L26 38L36 34L48 37V48H0Z','#77645a');
        if(key==='hydrothermal'){
          fill('M16 38L22 25L25 24L29 37Z','#d58c59');
          for(let i=0;i<14;i++) oval(23+random()*7,15+random()*11,1,1,'#e3fcff96');
        } else stroke('M0 23Q14 17 24 23T48 21M0 30Q14 24 24 30T48 28',blue,1.2);
        break;
      case 'chaos': case 'patches': case 'contrast': case 'coronae':
        plain(key==='chaos' ? '#6b4332' : '#534c50');
        if (key==='chaos') {
          fill('M3 6L17 2L21 19L8 21ZM21 4L43 8L39 19L27 16ZM4 25L17 24L28 39L12 44ZM22 25L38 23L46 39L33 44Z','#dccbb9');
          stroke('M10 9L14 20M16 26L20 38M25 9L39 14M30 29L42 32','#956a58');
        } else if (key==='coronae') {
          for(let i=0;i<7;i++) {
            stroke('M4 18L20 5L40 11L45 29L29 43L12 38Z','#c8b8a9',1.76);
            c.translate(2.7,2.7);c.scale(.89,.89);
          }
        } else {
          for(let i=0;i<18;i++) crater(random()*48,random()*48,1+random()*3);
          fill('M-2 4L31 17L48 9L50 28L17 46L-3 25Z','#b6aba0');
          for(let i=0;i<6;i++) stroke('M-1 '+(6+4*i)+'L24 '+(19+i*3)+'L48 '+(10+i*3),'#5c5248');
          if(key==='patches') stroke('M3 41L20 23L37 10','#25262c',3);
        }
        break;

      case 'magnet':
        for(const side of [-1,1]) for(let i=0;i<3;i++) oval(24+side*(6+2*i),24,7+2*i,16+2*i,'#6fd5c4af',.86,-.2*side);
        globe(24,24,11,'#d9c493','#816858');
        oval(24,16,7,2,'#98f8ec',1);
        break;
      case 'division':
        c.translate(24,24); c.rotate(-.52); c.scale(1,.48);
        for (let i=16;i<33;i+=.93) if (i<23 || i>26) oval(0,0,i,i,i<23 ? '#e9cfab' : '#9f8a74',.7);
        c.scale(1,2.08); globe(0,0,14,'#f2d7a0','#be9064'); globe(21,0,2.3,pale,blue);
        break;
      case 'mist': case 'cap':
        globe(24,24,20,key==='cap' ? '#ebe3d8':'#f5cb73',key==='cap' ? '#886e60':'#bc6b2e');
        if (key==='cap') fill('M6 32Q9 28 15 31T24 30T33 28T42 32Q37 44 24 44Q10 44 6 32','#ffefde');
        else for(let i=0;i<4;i++) oval(24,24,19+i,19+i,i<2 ? '#fabb647a' : '#79b4d579',.84);
        break;
      case 'lakes': case 'rain':
        plain('#aa7240');
        if (key==='lakes') {
          fill('M8 -1L14 4L26 1L31 7L23 11L32 17L22 22L19 35L7 29L11 20L4 22L0 16V0ZM39 24L47 29L42 33L40 46L32 37Z','#19334a');
          stroke('M21 25L29 30L25 47M9 26L6 32L7 37','#19334a',1.8);
        } else {
          for(let i=0;i<5;i++) oval(9+i*7,13,9,i%2 ? 9 : 5,'#edc797');
          for(let i=0;i<12;i++) { const x=6+random()*39;stroke('M'+x+' '+(18+random()*8)+'l-3 8','#ffdfab'); }
          fill('M0 39Q10 36 24 39T48 40V48H0Z','#374554');
        }
        break;
      case 'dust': case 'ion': case 'coma': {
        const halo=key==='coma';
        const x=halo ? 23 : 10, y=halo ? 25 : 35;
        for(let i=0;i<40;i++) {
          const d=random()*13;
          stroke('M'+x+' '+y+'Q28 21 47 '+(key==='ion' ? 3+d*.33 : 16+d),'#85ccf531',1.3);
          if(key==='dust') stroke('M10 35Q29 26 48 '+(22+d),'#e9be8537',1.5);
        }
        oval(x,y,23,23,gradient(x,y,halo ? 23 : 12,['#e1ffff','#5dcee76d','#102c4800']));
        globe(x,y,3.6,'#fcf8e7','#6999aa');
        break;
      }
      case 'spindle': case 'lobes': case 'lander':
        c.translate(24,24);c.rotate(key==='spindle' ? -.5 : .31);
        if(key==='lander') {
          globe(0,45,36,'#b1a493','#554c49');
          fill('M-6 -8H6V0H-6Z','#b79d61');
          stroke('M-9 10L0 -3L10 10M-12 10H-7M7 10H12M-3 -9L-7 -17',pale,1.3);
          stroke('M10 6Q14 -14 20 0',blue,.8);
        } else {
          fill(key==='spindle' ? 'M-20 3L-15 -6L-7 -9L4 -8L13 -11L20 -4L18 4L10 7L-3 8L-15 10Z' :
            'M-21 1L-17 -9L-9 -10L-3 -5L3 -6L9 -12L19 -7L22 0L16 13L7 12L-2 5L-15 9Z',
            gradient(-10,-11,34,['#f7e6d6','#928579','#3e3940']));
          c.clip(new Path2D('M-18 2L-13 -6L-6 -2L13 -6L18 1L13 7L3 4L-11 5Z'));
          for(let i=0;i<32;i++) oval(-17+random()*33,-8+16*random(),random()*2,random()*2,'#30282085');
        }
        break;
    }
  }
  for (const [id,rows] of Object.entries(entries)) {
    PLANET_DEFS[id]={features:rows.map(([key,title,en,desc])=>({key,title,en,desc})),drawIllo};
  }
})();
