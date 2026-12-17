// ── Renderer / Scene / Camera ─────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000008, 0.0012);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 8000);
camera.position.set(0, 27, 73);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
document.body.appendChild(renderer.domElement);

// ── Post-processing: bloom ────────────────────────────────────────────────────
const composer = new THREE.EffectComposer(renderer);
composer.addPass(new THREE.RenderPass(scene, camera));
const bloomPass = new THREE.UnrealBloomPass(
  new THREE.Vector2(innerWidth, innerHeight), 0.65, 0.4, 0.78
);
composer.addPass(bloomPass);

const labelCanvas = document.getElementById('labels');
const lctx = labelCanvas.getContext('2d');
function resizeAll() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth, innerHeight);
  labelCanvas.width = innerWidth;
  labelCanvas.height = innerHeight;
}
resizeAll();
window.addEventListener('resize', resizeAll);

// ── Lights ────────────────────────────────────────────────────────────────────
// decay=0 → no distance falloff: every planet receives the same directional
// illumination from the sun (a stylised but physically-motivated distant-sun
// model). Low ambient keeps a crisp day/night terminator instead of flat light.
const sunLight = new THREE.PointLight(0xfff0cc, 1.8, 0, 0);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0x080820, 0.4));

// ── Sun ───────────────────────────────────────────────────────────────────────
const sun = new THREE.Mesh(
  new THREE.SphereGeometry(6, 48, 48),
  new THREE.MeshStandardMaterial({ map: textures.sun, emissiveMap: textures.sun, emissive: new THREE.Color(1, 0.6, 0.1), emissiveIntensity: 1.6, roughness: 1, metalness: 0 })
);
scene.add(sun);
SUN_DATA.mesh = sun;

// Soft additive glow — realistic: small tight halo, no giant nebula
const sunGlow1 = makeGlowSprite(255, 245, 200, 14);
scene.add(sunGlow1);
const sunGlow2 = makeGlowSprite(255, 160, 40, 28);
scene.add(sunGlow2);
const sunGlow3 = makeGlowSprite(255, 80, 10, 50);
sunGlow3.material.opacity = 0.35;
scene.add(sunGlow3);

// ── Starfield — colour-temperature layers for parallax depth ─────────────────
function makeStars(count, spread, size, opacity) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    pos[i*3]   = (Math.random() - 0.5) * spread;
    pos[i*3+1] = (Math.random() - 0.5) * spread;
    pos[i*3+2] = (Math.random() - 0.5) * spread;
    // spectral classes: blue-white / white / warm
    const t = Math.random();
    if (t < 0.22) c.setHex(0x9bb0ff);
    else if (t < 0.85) c.setHex(0xffffff);
    else c.setHex(0xffd9a0);
    const b = 0.55 + Math.random() * 0.45;
    col[i*3] = c.r * b; col[i*3+1] = c.g * b; col[i*3+2] = c.b * b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    vertexColors: true, size, transparent: true, opacity, sizeAttenuation: false,
    fog: false, depthWrite: false
  }));
  pts.userData.twinklePhase = Math.random() * Math.PI * 2;
  return pts;
}
const stars1 = makeStars(12000, 6000, 0.8, 0.9);
const stars2 = makeStars(4000,  3000, 1.4, 0.5);
scene.add(stars1); scene.add(stars2);

// ── Nebula background (large blurred spheres) ─────────────────────────────────
[
  { pos: [400, 200, -800], col: 0x110033, r: 300 },
  { pos: [-500, -100, -600], col: 0x001122, r: 250 },
  { pos: [100, -300, -700], col: 0x002211, r: 280 },
].forEach(({ pos, col, r }) => {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(r, 16, 16),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  m.position.set(...pos);
  scene.add(m);
});

// ── Planet building ───────────────────────────────────────────────────────────
const SPEED_SCALE = 0.0012; // very slow — grand, majestic feel
const planetMeshes = [];
const moonEntries = [];   // interactable moon data entries

// PBR roughness per body: rocky = rough, gas/ice = smoother, cloudy = in-between
const ROUGHNESS = {
  Mercury: 0.95, Venus: 0.65, Earth: 0.8, Mars: 0.9,
  Jupiter: 0.5, Saturn: 0.55, Uranus: 0.6, Neptune: 0.6,
};

PLANETS.forEach(p => {
  // Orbit ring — 3-layer HUD navigation system (all parented to pivot for correct tilt)
  const orbitGeo = new THREE.RingGeometry(p.orbit - 0.06, p.orbit + 0.06, 180);
  const orbitMat = new THREE.MeshBasicMaterial({ color: 0x0e3040, transparent: true, opacity: 0.22, side: THREE.DoubleSide, fog: false });
  const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
  orbitRing.rotation.x = Math.PI / 2;
  const glowGeo = new THREE.RingGeometry(p.orbit - 0.02, p.orbit + 0.02, 180);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x00c8b4, transparent: true, opacity: 0.40, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glowRing = new THREE.Mesh(glowGeo, glowMat);
  glowRing.rotation.x = Math.PI / 2;
  const dotCount = 72;
  const dotPositions = new Float32Array(dotCount * 3);
  for (let di = 0; di < dotCount; di++) {
    const angle = (di / dotCount) * Math.PI * 2;
    dotPositions[di * 3] = Math.cos(angle) * p.orbit;
    dotPositions[di * 3 + 1] = 0;
    dotPositions[di * 3 + 2] = Math.sin(angle) * p.orbit;
  }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3));
  const dotMat = new THREE.PointsMaterial({ color: 0x009080, size: 0.18, sizeAttenuation: true, transparent: true, opacity: 0.30, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const orbitDots = new THREE.Points(dotGeo, dotMat);
  p.orbitRing = orbitRing; p.orbitGlow = glowRing; p.orbitDots = orbitDots;

  const pivot = new THREE.Object3D();
  pivot.rotation.x = (Math.random() - 0.5) * 0.18;
  scene.add(pivot);
  pivot.add(orbitRing);
  pivot.add(glowRing);
  pivot.add(orbitDots);

  // Planet — PBR Standard material
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(p.r, 48, 48),
    new THREE.MeshStandardMaterial({
      map: p.tex,
      roughness: ROUGHNESS[p.en] != null ? ROUGHNESS[p.en] : 0.9,
      metalness: 0,
    })
  );
  mesh.position.x = p.orbit;
  mesh.rotation.z = THREE.MathUtils.degToRad(p.tilt);
  pivot.add(mesh);

  // Saturn rings
  if (p.en === 'Saturn') {
    const ringTex = makeTexture((ctx, S) => {
      const g = ctx.createLinearGradient(0,0,S,0);
      g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(0.15,'rgba(180,160,100,0.3)');
      g.addColorStop(0.35,'rgba(220,200,140,0.7)'); g.addColorStop(0.55,'rgba(160,140,90,0.5)');
      g.addColorStop(0.75,'rgba(200,180,120,0.6)'); g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g; ctx.fillRect(0,0,S,S);
    });
    const rg = new THREE.RingGeometry(p.r * 1.3, p.r * 2.6, 128);
    const pos = rg.attributes.position, uv = rg.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i);
      const d = v.length();
      uv.setXY(i, (d - p.r*1.3)/(p.r*2.6 - p.r*1.3), 0.5);
    }
    const rm = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, fog: false, depthWrite: false });
    const ring = new THREE.Mesh(rg, rm);
    ring.rotation.x = Math.PI / 2.3;
    mesh.add(ring);
  }

  // Earth: atmosphere glow sprite + moon
  if (p.en === 'Earth') {
    const atmoSprite = makeGlowSprite(60, 120, 255, p.r * 5);
    atmoSprite.material.opacity = 0.35;
    mesh.add(atmoSprite);

    const moonPivot = new THREE.Object3D();
    mesh.add(moonPivot);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 28, 28),
      new THREE.MeshPhongMaterial({ map: noiseTexture(0x999999, [['150,140,130',0.4,20],['80,70,60',0.3,15]]), shininess: 5 })
    );
    moon.position.x = 2.6;
    moonPivot.add(moon);
    p.moonPivots = [{ pivot: moonPivot, speed: 0.018 }];

    moonEntries.push({
      name: '月球', en: 'Moon', r: 0.3, mesh,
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
    });
  }

  // Mars moons: Phobos & Deimos
  if (p.en === 'Mars') {
    p.moonPivots = [];
    const phPivot = new THREE.Object3D(); mesh.add(phPivot);
    const phobos = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshPhongMaterial({ color: 0x887766, shininess: 3, specular: new THREE.Color(0x111111) }));
    phobos.position.x = 1.6; phPivot.add(phobos);
    p.moonPivots.push({ pivot: phPivot, speed: 0.048 });
    const dePivot = new THREE.Object3D(); mesh.add(dePivot);
    const deimos = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshPhongMaterial({ color: 0x998877, shininess: 3, specular: new THREE.Color(0x111111) }));
    deimos.position.x = 2.3; dePivot.add(deimos);
    p.moonPivots.push({ pivot: dePivot, speed: 0.019 });
  }

  // Jupiter: 4 Galilean moons
  if (p.en === 'Jupiter') {
    p.moonPivots = [];
    const galilean = [
      { dist: 5.6, r: 0.22, col: 0xddcc44, speed: 0.040 },
      { dist: 6.9, r: 0.20, col: 0xccddee, speed: 0.030 },
      { dist: 8.3, r: 0.28, col: 0xbbccdd, speed: 0.024 },
      { dist: 9.9, r: 0.26, col: 0x998877, speed: 0.018 },
    ];
    galilean.forEach(g => {
      const gPivot = new THREE.Object3D(); mesh.add(gPivot);
      const gMoon = new THREE.Mesh(new THREE.SphereGeometry(g.r, 16, 16), new THREE.MeshPhongMaterial({ color: g.col, shininess: 8, specular: new THREE.Color(0x111111) }));
      gMoon.position.x = g.dist; gPivot.add(gMoon);
      p.moonPivots.push({ pivot: gPivot, speed: g.speed });
    });
  }

  // Saturn: Titan
  if (p.en === 'Saturn') {
    p.moonPivots = [];
    const tPivot = new THREE.Object3D(); mesh.add(tPivot);
    const titan = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), new THREE.MeshPhongMaterial({ color: 0xddaa66, shininess: 8, specular: new THREE.Color(0x111111) }));
    titan.position.x = 9.5; tPivot.add(titan);
    p.moonPivots.push({ pivot: tPivot, speed: 0.012 });
  }

  // Neptune: Triton (retrograde)
  if (p.en === 'Neptune') {
    p.moonPivots = [];
    const trPivot = new THREE.Object3D(); mesh.add(trPivot);
    const triton = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), new THREE.MeshPhongMaterial({ color: 0xaabbcc, shininess: 8, specular: new THREE.Color(0x111111) }));
    triton.position.x = 4.2; trPivot.add(triton);
    p.moonPivots.push({ pivot: trPivot, speed: -0.015 });
  }

  // Per-planet rim glow sprite — colour matches planet tint
  const col = new THREE.Color(p.color || 0xffffff);
  const glow = makeGlowSprite(
    Math.round(col.r * 255), Math.round(col.g * 255), Math.round(col.b * 255),
    p.r * 4.5
  );
  glow.material.opacity = 0.22;
  mesh.add(glow);
  p.glowSprite = glow;

  pivot.rotation.y = Math.random() * Math.PI * 2;
  const pmEntry = { ...p, pivot, mesh };
  planetMeshes.push(pmEntry);
  moonEntries.forEach(m => {
    if (m.parentPlanetName === p.en) m.parentPlanet = pmEntry;
  });
});

// ── Asteroid belt ─────────────────────────────────────────────────────────────
(() => {
  const dotCanvas = document.createElement('canvas'); dotCanvas.width = dotCanvas.height = 32;
  const dc = dotCanvas.getContext('2d');
  const dg = dc.createRadialGradient(16,16,0,16,16,16);
  dg.addColorStop(0,'rgba(255,255,255,1)'); dg.addColorStop(0.4,'rgba(255,255,255,0.8)'); dg.addColorStop(1,'rgba(255,255,255,0)');
  dc.fillStyle = dg; dc.fillRect(0,0,32,32);
  const dotTex = new THREE.CanvasTexture(dotCanvas);

  const pos = [], col = [];
  for (let i = 0; i < 2500; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 47 + (Math.random() - 0.5) * 9;
    const y = (Math.random() - 0.5) * 2.5;
    pos.push(Math.cos(angle)*r, y, Math.sin(angle)*r);
    const b = 0.3 + Math.random() * 0.4;
    col.push(b*0.6, b*0.55, b*0.45);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color',    new THREE.BufferAttribute(new Float32Array(col), 3));
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
    vertexColors: true, map: dotTex, alphaMap: dotTex,
    size: 0.5, sizeAttenuation: true,
    transparent: true, opacity: 0.65, depthWrite: false,
    alphaTest: 0.02
  })));
})();

// ── Comets ────────────────────────────────────────────────────────────────────
const COMETS = Array.from({ length: 3 }, (_, i) => {
  const inclination = (Math.random() - 0.5) * Math.PI * 0.6;
  const perihelion = 15 + Math.random() * 20;
  const aphelion = 160 + Math.random() * 80;
  const a = (perihelion + aphelion) / 2;
  const e = (aphelion - perihelion) / (aphelion + perihelion);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshBasicMaterial({ color: 0xccddff }));
  scene.add(head);

  const tailCount = 60;
  const tailPos = new Float32Array(tailCount * 3);
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
  const tailMat = new THREE.LineBasicMaterial({ color: 0x88bbff, transparent: true, opacity: 0.5, linewidth: 1 });
  const tail = new THREE.Line(tailGeo, tailMat);
  scene.add(tail);

  return { head, tail, tailPos, tailCount, a, e, inclination, phase: Math.random() * Math.PI * 2, speed: 0.00015 + Math.random() * 0.0001, history: [] };
});

function updateComet(c, dt60) {
  c.phase += c.speed * (1 / Math.max(0.3, (1 - c.e * Math.cos(c.phase)) ** 2)) * 0.5 * dt60;
  const r = c.a * (1 - c.e * c.e) / (1 + c.e * Math.cos(c.phase));
  const x = r * Math.cos(c.phase);
  const z = r * Math.sin(c.phase);
  const y = Math.sin(c.inclination) * z * 0.4;

  c.head.position.set(x, y, z);

  c.history.unshift(new THREE.Vector3(x, y, z));
  if (c.history.length > c.tailCount) c.history.pop();

  for (let i = 0; i < c.tailCount; i++) {
    const p = c.history[i] || c.head.position;
    c.tailPos[i*3] = p.x; c.tailPos[i*3+1] = p.y; c.tailPos[i*3+2] = p.z;
  }
  c.tail.geometry.attributes.position.needsUpdate = true;
  c.tail.material.opacity = Math.min(0.6, r / 40) * 0.8;
}

// ── Camera orbit / zoom state ─────────────────────────────────────────────────
let drag = false, lastX = 0, lastY = 0;
let rotY = 0.4, rotX = 0.35;
let velY = 0, velX = 0;              // angular velocity (inertia on release)
let camDist = 73, targetDist = 73;

let zoomedPlanet = null;
let targetCamPos = new THREE.Vector3(0, 0, 0);
let currentCamTarget = new THREE.Vector3(0, 0, 0);
const surfaceAnimLayers = [];

// Camera fly-to tween (time-based cubic ease-in-out)
let fly = null;
function beginFly(dur) {
  fly = { sd: camDist, ed: targetDist, t: 0, dur: dur || 1.2 };
}
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

// ── Panel ─────────────────────────────────────────────────────────────────────
const tmpV = new THREE.Vector3();
const panel = document.getElementById('panel');
const panelBody = document.getElementById('panel-body');

document.getElementById('panel-close').addEventListener('click', () => {
  panel.classList.remove('open');
  selectedPlanet = null;
});

let selectedPlanet = null;
function openPanel(p) { renderPanel(p, false); }

// ── Raycaster + mouse ─────────────────────────────────────────────────────────
const raycaster = new THREE.Raycaster();
const mouse2 = new THREE.Vector2();
const hint = document.getElementById('hint');

const allMeshes = [sun, ...planetMeshes.map(p => p.mesh)];
let mouseMovedAfterDown = false;

renderer.domElement.addEventListener('mousedown', e => {
  drag = true; lastX = e.clientX; lastY = e.clientY;
  mouseMovedAfterDown = false;
});
window.addEventListener('mouseup', e => {
  drag = false;
  if (!mouseMovedAfterDown) handleClick(e);
});
window.addEventListener('mousemove', e => {
  if (drag) {
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) mouseMovedAfterDown = true;
    velY = dx * 0.003;
    velX = dy * 0.003;
    rotY += velY;
    rotX += velX;
    rotX = Math.max(-1.3, Math.min(1.3, rotX));
    lastX = e.clientX; lastY = e.clientY;
  }
  checkHoverHint(e);
});
window.addEventListener('wheel', e => {
  if (zoomedPlanet) return;
  targetDist = Math.max(20, Math.min(500, targetDist + e.deltaY * 0.2));
});

// Double-click → zoom into planet with real texture
renderer.domElement.addEventListener('dblclick', e => {
  const p = getRayHit(e.clientX, e.clientY);
  if (p) {
    velY = velX = 0;
    zoomToPlanet(p);
  } else {
    zoomOut();
  }
});

// Touch — pinch zoom blocked when zoomed; rotation always allowed
let lastTouchDist = 0;
window.addEventListener('touchstart', e => {
  if (e.touches.length === 1) { drag = true; mouseMovedAfterDown = false; lastX = e.touches[0].clientX; lastY = e.touches[0].clientY; }
  if (e.touches.length === 2) lastTouchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
});
window.addEventListener('touchend', e => { drag = false; if (!mouseMovedAfterDown && e.changedTouches.length) handleClick(e.changedTouches[0]); });
window.addEventListener('touchmove', e => {
  if (e.touches.length === 1 && drag) {
    const dx = e.touches[0].clientX - lastX, dy = e.touches[0].clientY - lastY;
    if (Math.abs(dx)+Math.abs(dy) > 3) mouseMovedAfterDown = true;
    velY = dx * 0.003; velX = dy * 0.003;
    rotY += velY; rotX += velX;
    rotX = Math.max(-1.3, Math.min(1.3, rotX));
    lastX = e.touches[0].clientX; lastY = e.touches[0].clientY;
  }
  if (e.touches.length === 2 && !zoomedPlanet) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    targetDist = Math.max(20, Math.min(500, targetDist - (d - lastTouchDist) * 0.5));
    lastTouchDist = d;
  }
});

function getRayHit(clientX, clientY) {
  mouse2.x = (clientX / innerWidth) * 2 - 1;
  mouse2.y = -(clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse2, camera);
  const hits = raycaster.intersectObjects(allMeshes);
  if (!hits.length) return null;
  if (hits[0].object === sun) return SUN_DATA;
  return planetMeshes.find(p => p.mesh === hits[0].object) || null;
}

function checkHoverHint(e) {
  const p = getRayHit(e.clientX, e.clientY);
  renderer.domElement.style.cursor = p ? 'pointer' : 'default';
  if (p) loadTexIfNeeded(planetKey(p)); // 预热放大模式纹理
}

function handleClick(e) {
  const p = getRayHit(e.clientX, e.clientY);
  if (p) openPanel(p);
}

// ── Labels (2D canvas overlay — name dot only when panel closed) ──────────────
function drawLabels() {
  lctx.clearRect(0, 0, innerWidth, innerHeight);
  if (panel.classList.contains('open')) return;
  lctx.font = '10px Courier New';
  planetMeshes.forEach(p => {
    p.mesh.getWorldPosition(tmpV);
    tmpV.project(camera);
    if (tmpV.z > 1) return;
    const panelW = panel.classList.contains('open') ? 360 : 0;
    const sx = (tmpV.x * 0.5 + 0.5) * innerWidth;
    const sy = (-tmpV.y * 0.5 + 0.5) * innerHeight;
    if (sx > innerWidth - panelW - 20) return;
    lctx.beginPath();
    lctx.arc(sx, sy - p.r * 14, 2, 0, Math.PI * 2);
    lctx.fillStyle = 'rgba(140,180,255,0.4)';
    lctx.fill();
    lctx.fillStyle = 'rgba(140,180,255,0.35)';
    lctx.fillText(p.name, sx + 6, sy - p.r * 14 + 4);
  });
}

// ── Animate ───────────────────────────────────────────────────────────────────
const fpsEl = document.getElementById('fps');
const clock = new THREE.Clock();
let elapsed = 0;
let fpsCount = 0, lastFpsT = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const dt60 = dt * 60;          // normalised so legacy constants keep their feel
  elapsed += dt;

  fpsCount++;
  if (performance.now() - lastFpsT >= 1000) {
    fpsEl.textContent = fpsCount;
    fpsCount = 0; lastFpsT = performance.now();
  }

  // Smooth zoom (eased fly-tween overrides the plain lerp)
  if (fly) {
    fly.t += dt;
    const k = Math.min(1, fly.t / fly.dur);
    camDist = fly.sd + (fly.ed - fly.sd) * easeInOutCubic(k);
    if (k >= 1) fly = null;
  } else {
    camDist += (targetDist - camDist) * 0.06;
  }

  if (zoomedPlanet) {
    zoomedPlanet.mesh.getWorldPosition(targetCamPos);
  }
  currentCamTarget.lerp(targetCamPos, 0.08);

  // Inertia + very slow auto-rotate when not dragging / not zoomed
  if (!drag) {
    const damp = Math.pow(0.90, dt60);
    velY *= damp; velX *= damp;
    if (!zoomedPlanet) {
      rotY += velY * dt60;
      rotX += velX * dt60;
      rotY += 0.0003 * dt60;
    }
  }

  camera.position.x = currentCamTarget.x + Math.sin(rotY) * Math.cos(rotX) * camDist;
  camera.position.y = currentCamTarget.y + Math.sin(rotX) * camDist;
  camera.position.z = currentCamTarget.z + Math.cos(rotY) * Math.cos(rotX) * camDist;
  camera.lookAt(currentCamTarget);

  // Sun + glow sprites
  sun.rotation.y += 0.001 * dt60;
  const pulse = Math.sin(elapsed * 1.08) * 0.06;
  sunGlow1.scale.setScalar(14 * (1 + pulse * 0.08));
  sunGlow2.scale.setScalar(28 * (1 + pulse * 0.05));
  sunGlow3.scale.setScalar(50 * (1 + pulse * 0.03));
  sunLight.intensity = 1.8 + pulse * 0.4;

  // Planets
  planetMeshes.forEach(p => {
    p.pivot.rotation.y += p.speed * SPEED_SCALE * dt60;
    p.mesh.rotation.y += (zoomedPlanet === p ? 0.002 : 0.003) * dt60;
    if (p.moonPivots) p.moonPivots.forEach(m => { m.pivot.rotation.y += m.speed * dt60; });
    if (p.glowSprite) {
      p.glowSprite.material.opacity = Math.max(0.02, 0.06 - p.orbit * 0.0003);
    }
  });

  // Surface animation layers
  surfaceAnimLayers.forEach(l => {
    switch (l.type) {
      case 'rotate':
        l.mesh.rotation.y += l.speed * dt60;
        break;
      case 'pulse': {
        const s = 1 + Math.sin(elapsed * l.speed * 60) * 0.15;
        l.mesh.scale.setScalar(s);
        break;
      }
      case 'flare':
        l.mesh.rotation.z += l.speed * dt60;
        l.mesh.material.opacity = 0.18 + Math.sin(elapsed * l.speed * 60 * 3 + l.mesh.rotation.z) * 0.1;
        break;
    }
  });

  // Comets
  COMETS.forEach(c => updateComet(c, dt60));

  // Stars drift + subtle twinkle
  stars1.rotation.y += 0.00004 * dt60;
  stars2.rotation.y -= 0.00002 * dt60;
  stars1.material.opacity = 0.9 + Math.sin(elapsed * 0.8 + stars1.userData.twinklePhase) * 0.04;
  stars2.material.opacity = 0.5 + Math.sin(elapsed * 1.3 + stars2.userData.twinklePhase) * 0.04;

  drawLabels();
  composer.render();
}

animate();
