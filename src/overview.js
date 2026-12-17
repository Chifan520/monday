// Browser runtime. Planetary surfaces, relief, rings and the belt rocks come from Blender.
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.04,3000);
const renderer = new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:'high-performance'});
const canvas = renderer.domElement;
canvas.id = 'space';
document.body.appendChild(canvas);
const labelCanvas = document.getElementById('labels');
const lctx = labelCanvas.getContext('2d');
const panel = document.getElementById('panel');
const panelBody = document.getElementById('panel-body');
const notice = document.getElementById('notice');
const planetMeshes = [], moonEntries = [], bodies = [], satellites = [];
const system = new THREE.Group();
const systemOpacity = {value:1};
scene.add(system);
const TAU = Math.PI*2;
const viewport = new THREE.Vector2();
let camDist = startDistance(), targetDist = camDist;
let rotX = startElevation(), rotY = 0, velX = 0, velY = 0;
let dragging = false, paused = matchMedia("(prefers-reduced-motion: reduce)").matches, elapsed = 0, ready = false;
const glow = SolarMaterials.corona();

function startDistance() { return Math.max(88,157*innerHeight/innerWidth); }
function startElevation() { return .375; }
let travelScale=1;
function updateResolution() {
  // Reuse the HiDPI backing store. During a flight render one sample per CSS
  // pixel in its bottom-left corner, then restore the full viewport in place.
  const scale=fly && fly.duration ? Math.max(1,renderer.getPixelRatio()) : 1;
  if (scale===travelScale) return;
  travelScale=scale;
  renderer.setViewport(0,0,innerWidth/scale,innerHeight/scale);
  canvas.style.transformOrigin='left bottom';
  canvas.style.transform=scale===1 ? '' : 'scale('+scale+')';
}

// Prime the most expensive surface programs with the resident meshes only.
// One clipped pass before the first frame avoids compiling their isolated
// draw state in a moving shot. No detail files or extra buffers are needed.
function primeSurfaces() {
  updateCamera(0);
  system.visible=false;
  renderer.setScissor(0,0,1,1);
  renderer.setScissorTest(true);
  try {
    for (const p of bodies) p.mesh.visible=['sun','earth','jupiter'].includes(planetKey(p));
    renderer.render(scene,camera);
  } finally {
    renderer.setScissorTest(false);
    system.visible=true;
    for (const p of bodies) p.mesh.visible=true;
  }
}

function resizeAll() {
  const scale = Math.min(devicePixelRatio,1.75);
  renderer.setPixelRatio(scale);
  renderer.setSize(innerWidth,innerHeight);
  travelScale=0;
  updateResolution();
  viewport.set(innerWidth,innerHeight);
  labelCanvas.width = Math.round(innerWidth*scale);
  labelCanvas.height = Math.round(innerHeight*scale);
  lctx.setTransform(scale,0,0,scale,0,0);
  if (home) {
    home.dist=startDistance();
    home.x=startElevation();
  }
  if (!zoomedPlanet) {
    targetDist=startDistance();
    if (fly) fly.target=targetDist;
  } else {
    targetDist = closeDistance(zoomedPlanet);
    if (fly) fly.target = targetDist;
  }
}
resizeAll();
window.addEventListener('resize',resizeAll);
function setNotice(message) {
  notice.textContent=message;
  notice.hidden=!message;
}
function addBody(p,parts) {
  const key=planetKey(p);
  p.mesh = new THREE.Group();
  p.axis = new THREE.Group();
  p.axis.scale.setScalar(p.r);
  p.axis.rotation.order='ZXY';
  p.axis.rotation.z = THREE.MathUtils.degToRad(p.tilt);
  p.longitude=key==='jupiter' ? 1.56 : 0;
  p.turn=({earth:-1.64,jupiter:-1.24,neptune:-.74})[key] || 0;
  p.low = p.model = SolarMaterials.model(key,parts);
  p.model.rotation.y=p.longitude;
  p.axis.add(p.model);
  p.mesh.add(p.axis);
  scene.add(p.mesh);
  bodies.push(p);
  if (p===SUN_DATA) {
    glow.scale.setScalar(p.r*10);
    p.mesh.add(glow);
  }
  return p;
}

function particles(positions, colors, size, opacity, attenuate) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  return new THREE.Points(geometry,new THREE.PointsMaterial({
    size,vertexColors:true,sizeAttenuation:attenuate,opacity,transparent:true,
    blending:THREE.AdditiveBlending,depthWrite:false
  }));
}

function buildSky() {
  const xyz=[],rgb=[];
  for (let i=0;i<13700;i++) {
    const a=Math.random()*TAU, z=Math.random()*2-1;
    const d=1200*Math.sqrt(1-z*z), b=.23+.77*Math.pow(Math.random(),2);
    xyz.push(d*Math.cos(a),z*1200,d*Math.sin(a));
    if (i%6===0) rgb.push(b,.86*b,.64*b);
    else rgb.push(.64*b,.81*b,b);
  }
  scene.add(particles(xyz,rgb,1.05,.73,false));
}

function orbitalPoint(p, angle, out) {
  const z=-Math.sin(angle)*p.orbit;
  return out.set(Math.cos(angle)*p.orbit,z*Math.sin(p.inclination),z*Math.cos(p.inclination));
}
let orbitLines;
function buildOrbits() {
  // A two-pixel strip per orbit gives a soft one-pixel line without MSAA on the whole canvas.
  const vertices=[], tangents=[], sides=[], indices=[], temp=new THREE.Vector3();
  for (const p of planetMeshes) {
    for (let i=0; i<=256; i++) {
      const a=i*TAU/256, k=sides.length;
      orbitalPoint(p,a,temp);
      vertices.push(...temp.toArray(),...temp.toArray());
      orbitalPoint(p,a+Math.PI/2,temp);
      tangents.push(...temp.toArray(),...temp.toArray());
      sides.push(-1,1);
      if (i) indices.push(k-2,k-1,k, k,k-1,k+1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('slope',new THREE.Float32BufferAttribute(tangents,3));
  geo.setAttribute('edge',new THREE.Float32BufferAttribute(sides,1));
  geo.setIndex(indices);
  orbitLines=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms:{viewport:{value:viewport},systemOpacity},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      uniform vec2 viewport;
      attribute vec3 slope;
      attribute float edge;
      varying float vEdge;
      varying float vFade;
      void main(){
        mat4 m = projectionMatrix*modelViewMatrix;
        vec4 p = m*vec4(position,1.);
        vec4 t = m*vec4(slope,0.);
        vec2 d = normalize((t.xy*p.w-p.xy*t.w)*viewport);
        p.xy += 2.2*vec2(-d.y,d.x)*edge*p.w/viewport;
        gl_Position=p;
        vEdge=edge;
        vFade=smoothstep(20.,80.,(1.-abs(p.y/p.w))*viewport.y*.5);
      }`,
    fragmentShader:`
      uniform float systemOpacity;
      varying float vEdge;
      varying float vFade;
      void main(){
        gl_FragColor=vec4(.20,.34,.39,.16*systemOpacity*vFade*(1.-smoothstep(.0,1.,abs(vEdge))));
      }`
  }));
  system.add(orbitLines);
}

function buildBelt(parts) {
  const xyz=[],rgb=[], transform = new THREE.Object3D();
  for (let i=0; i<3; i++) {
    const rock = new THREE.InstancedMesh(parts['rock'+i].geometry,
      new THREE.MeshLambertMaterial({color:0x897b71}),32);
    for (let j=0;j<rock.count;j++) {
      const a=Math.random()*TAU, r=39.5+(Math.random()-.5)*6;
      transform.position.set(r*Math.cos(a),Math.random()*1.7-.85,r*Math.sin(a));
      transform.rotation.set(a,Math.random()*TAU,Math.random()*TAU);
      transform.scale.setScalar(.03+Math.random()*.115);
      transform.updateMatrix();
      rock.setMatrixAt(j,transform.matrix);
    }
    system.add(rock);
  }
  for (let i=0;i<2200;i++) {
    const a=Math.random()*TAU, r=39.5+3*(Math.random()+Math.random()-1);
    xyz.push(r*Math.cos(a),Math.random()*1.6-.8,r*Math.sin(a));
    const l=.36+.56*Math.random();
    rgb.push(l,l*.92,l*.83);
  }
  system.add(particles(xyz,rgb,.20,.24,true));
}

function buildSatellites(parts) {
  const moon=addBody(MOON_DATA,parts);
  moon.parentPlanet=planetMeshes.find(p => p.en==='Earth');
  moonEntries.push(moon);
  satellites.push({mesh:moon.mesh,parent:moon.parentPlanet,dist:3.92,angle:.53,speed:.18});
  const groups={
    Mars:[[2.0,.095,.56,0x94826d],[2.8,.075,.33,0x998972]],
    Jupiter:[[6.6,.25,.33,0xe0b056],[8,.22,.27,0xcee1e9],[9.7,.33,.20,0xbbccdd],[11.3,.28,.16,0xb89171]],
    Saturn:[[11.4,.33,.14,0xe3ae64]],
    Neptune:[[5.1,.24,-.23,0xa6b6d2]]
  };
  for (const parent of planetMeshes) {
    (groups[parent.en] || []).forEach(([dist,r,speed,color],index) => {
      const geo = parent.en==='Mars' ? parts['rock'+index].geometry : parts.moon_low.geometry;
      const mesh = new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color}));
      mesh.scale.setScalar(r);
      system.add(mesh);
      satellites.push({mesh,parent,dist,speed,angle:index*2.36+.4});
    });
  }
}

// ── Comets ────────────────────────────────────────────────────────────────────
const COMETS = Array.from({ length: 3 }, (_, i) => {
  const inclination = (Math.random() - 0.5) * Math.PI * 0.6;
  const perihelion = 15 + Math.random() * 20;
  const aphelion = 160 + Math.random() * 80;
  const a = (perihelion + aphelion) / 2;
  const e = (aphelion - perihelion) / (aphelion + perihelion);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), new THREE.MeshBasicMaterial({ color: 0xccddff }));
  system.add(head);

  const tailCount = 60;
  const tailPos = new Float32Array(tailCount * 3);
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.BufferAttribute(tailPos, 3));
  const tailMat = new THREE.LineBasicMaterial({ color: 0x88bbff, transparent: true, opacity: 0.5, linewidth: 1 });
  const tail = new THREE.Line(tailGeo, tailMat);
  tail.frustumCulled=false;
  system.add(tail);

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
  const tail=c.tail.material;
  tail.userData.opacity = Math.min(0.6, r / 40) * 0.8;
  tail.opacity=tail.userData.opacity*systemOpacity.value;
}

// Fade the rest of the system before culling it. Avoid a single frame in
// which the other planets, belt, orbits and solar glow all disappear at once.
function fadeSystem(value) {
  if (value===systemOpacity.value) return;
  systemOpacity.value=value;
  system.visible=value>0;
  for (const node of system.children) {
    const m=node.material;
    if (!m || m.isShaderMaterial) continue;
    const base=m.userData;
    if (base.opacity===undefined) base.opacity=m.opacity;
    m.opacity=base.opacity*value;
    if (!m.transparent) {
      if (!base.color) base.color=m.color.clone();
      m.color.copy(base.color).multiplyScalar(value);
    }
  }
}

function buildNavigation() {
  const nav=document.getElementById('bodies');
  for (const p of bodies) {
    const btn=document.createElement('button');
    btn.dataset.key=planetKey(p);
    btn.title='查看'+p.name+'近景';
    btn.setAttribute('aria-pressed','false');
    btn.setAttribute('aria-keyshortcuts',String(nav.childElementCount));
    btn.setAttribute('aria-label',btn.title);
    btn.textContent=p.name;
    btn.onclick=()=>zoomToPlanet(p);
    nav.append(btn);
  }
}
function selectNav(p) {
  const reset=document.getElementById('reset');
  reset.title=p?'返回太阳系全景':'复位全景视角';
  reset.setAttribute('aria-label',reset.title);
  for (const btn of document.querySelectorAll('#bodies button')) {
    const active=!!p && btn.dataset.key===planetKey(p);
    btn.setAttribute('aria-pressed',String(active));
  }
}
function resetView() {
  if (!ready) return;
  Instruments.dismiss();
  closePanel();
  if (zoomedPlanet) zoomOut();
  else {
    beginFly(startDistance(),startElevation(),0,.7);
    planetMeshes.forEach((p,i)=>{p.phase=PLANETS[i].phase;});
  }
}
panel.inert=true;
featurePanel.inert=true;
panel.setAttribute('aria-label','天体档案');
featurePanel.setAttribute('aria-label','天体图鉴');
const panelClose=document.getElementById('panel-close');
panelClose.setAttribute('aria-label','关闭档案');
enablePanelButton(panelClose);
panelClose.onclick=closePanel;
document.getElementById('reset').onclick=resetView;
document.getElementById('recenter').onclick=resetView;
document.getElementById('play').onclick=()=>{ paused=!paused; displayPlayback(); };
function displayPlayback() {
  const button=document.getElementById('play');
  button.setAttribute('aria-pressed',String(paused));
  button.textContent=button.title=paused?'继续运行':'暂停运行';
  button.setAttribute('aria-label',button.title);
}
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
function getRayHit(x,y) {
  mouse.set(x/innerWidth*2-1,1-y/innerHeight*2);
  raycaster.setFromCamera(mouse,camera);
  const candidates = zoomedPlanet ? [zoomedPlanet] : bodies;
  const hits=raycaster.intersectObjects(candidates.map(p=>p.model.userData.body),false);
  return hits.length ? candidates.find(p=>p.model.userData.body===hits[0].object) : null;
}

const pointers=new Map();
let moved=false, lastTap=null, hover=null;
// A delayed right-edge pick is invalid once the user starts another action.
window.addEventListener('keydown',()=>{ lastTap=null; });
window.addEventListener('pointerdown',e=>{ if (e.target!==canvas) lastTap=null; });
const pinch=()=> {
  const [a,b]=pointers.values();
  return Math.hypot(a.x-b.x,a.y-b.y);
};
function scrollDistance(d) {
  lastTap=null;
  if (!zoomedPlanet && !fly) targetDist=THREE.MathUtils.clamp(targetDist+d,20,520);
}
canvas.addEventListener('wheel',e=>{e.preventDefault();scrollDistance(e.deltaY*.14);},{passive:false});
canvas.addEventListener('pointerdown',e=>{
  if (e.button!==0 || !ready) return;
  hover=null;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
  dragging=true;
  moved=pointers.size>1;
  velX=velY=0;
});
canvas.addEventListener('pointermove',e=>{
  const pointer=pointers.get(e.pointerId);
  if (!pointer) {
    hover=getRayHit(e.clientX,e.clientY);
    canvas.style.cursor=hover?'pointer':'grab';
    return;
  }
  const dist=pointers.size===2 ? pinch() : 0;
  const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
  pointer.x=e.clientX;pointer.y=e.clientY;
  if (Math.hypot(pointer.x-pointer.startX,pointer.y-pointer.startY)>4) moved=true;
  if (pointers.size===2) scrollDistance((dist-pinch())*.24);
  else if (moved && !fly) {
    velY=-dx*.004;
    velX=dy*.004;
    rotY+=velY;
    rotX=THREE.MathUtils.clamp(rotX+velX,-1.43,1.43);
    canvas.style.cursor='grabbing';
  }
});
function pointerEnd(e) {
  if (!pointers.delete(e.pointerId)) return;
  dragging=pointers.size!==0;
  canvas.style.cursor='grab';
  if (moved || dragging || e.type==='pointercancel') { lastTap=null; return; }
  if (Instruments.dismiss() || Instruments.restore()) { lastTap=null; return; }
  const p=getRayHit(e.clientX,e.clientY);
  const now=performance.now();
  if (lastTap && now-lastTap.t<360 && Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<16) {
    if (p || lastTap.p) zoomToPlanet(p || lastTap.p);
    else zoomOut();
    lastTap=null;
  } else {
    lastTap={x:e.clientX,y:e.clientY,t:now,p};
    if (p && !zoomedPlanet) {
      // A right-edge planet must still receive the second click as the archive slides in.
      if (e.clientX>=innerWidth-panel.offsetWidth-16) {
        const tap=lastTap;
        setTimeout(()=>{
          if (lastTap===tap && !dragging && !zoomedPlanet) openPanel(p);
        },360);
      } else openPanel(p);
    } else if (p && zoomedPlanet && panel.inert) openPanel(p);
    else if (!p && !zoomedPlanet) closePanel();
  }
}
canvas.addEventListener('pointerup',pointerEnd);
canvas.addEventListener('pointercancel',pointerEnd);
canvas.addEventListener('pointerleave',()=>{hover=null;});

let last=performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt=Math.min((now-last)/1000,.1);
  last=now;
  const step=paused?0:dt;
  elapsed+=step;
  for (const p of planetMeshes) {
    p.phase+=step*p.speed*.026;
    orbitalPoint(p,p.phase,p.mesh.position);
  }
  for (const m of satellites) {
    m.angle+=step*m.speed;
    m.mesh.position.set(m.dist*Math.cos(m.angle),.23*Math.sin(m.angle),m.dist*Math.sin(m.angle)).add(m.parent.mesh.position);
  }
  updateCamera(dt);
  updateResolution();
  fadeSystem(1-THREE.MathUtils.smoothstep(portrait,.015,isolateAt));
  for (const p of bodies) {
    const selected=p===zoomedPlanet || p===departing;
    p.mesh.visible=system.visible || selected;
    if (!p.mesh.visible) continue;
    p.model.userData.visibility.value=selected ? 1 : systemOpacity.value;
    p.axis.rotation.y+=step*(.08-.043*p.model.userData.portrait.value);
  }
  SolarMaterials.time.value=elapsed;
  glow.material.opacity=(.93+.06*Math.sin(elapsed))*SUN_DATA.model.userData.visibility.value;
  if (system.visible && step>0) COMETS.forEach(c=>updateComet(c,step*60));
  Instruments.update(now);
  renderer.render(scene,camera);
}

async function init() {
  const parts=await SolarAssets.load('overview');
  buildSky();
  scene.add(new THREE.AmbientLight(0x99b2dd,.46));
  scene.add(new THREE.PointLight(0xfff1da,1.9,0,0));
  addBody(SUN_DATA,parts);
  PLANETS.forEach((data,i)=>{
    const p=addBody({...data,inclination:[-.04,.026,0,.035,-.04,.052,-.023,.03][i]},parts);
    planetMeshes.push(p);
  });
  buildOrbits();
  buildBelt(parts);
  buildSatellites(parts);
  buildNavigation();
  Instruments.bind();
  ready=true;
  setNotice('');
  displayPlayback();
  const first=bodies.find(p=>planetKey(p)===location.hash.slice(1));
  if (first) zoomToPlanet(first,true);
  else {
    selectNav(null);
    if (!paused) primeSurfaces();
  }
  last=performance.now();
  animate(last);
}
init().catch(error=>{
  console.error(error);
  setNotice('星图载入失败，请检查 assets/solar 目录和 WebGL 支持。');
});
