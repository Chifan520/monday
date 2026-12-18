// Browser runtime. Planetary surfaces, relief, rings and the belt rocks come from Blender.
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.04,3000);
const renderer = new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:'high-performance'});
// Keep meshes with equal depth in scene order when swapping materials.
// Opaque surfaces write depth first. Clouds and rings still sort back to front.
const byLayer=(a,b)=>a.renderOrder-b.renderOrder;
renderer.setOpaqueSort(byLayer);
renderer.setTransparentSort((a,b)=>byLayer(a,b) || b.z-a.z);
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
const solarMapScale = .655;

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

// Exercise the isolated draw order for each expensive portrait before the
// first flight, using only the resident map meshes and a single clipped pixel.
function primeSurfaces() {
  updateCamera(0);
  system.visible=false;
  for (const p of bodies) p.mesh.visible=false;
  renderer.setScissor(Math.floor(innerWidth/2),Math.floor(innerHeight/2),1,1);
  renderer.setScissorTest(true);
  try {
    SolarMaterials.solarView.value=.5;
    for (const p of bodies) {
      const key=planetKey(p);
      if (!['sun','earth','jupiter','saturn'].includes(key)) continue;
      // Earth has BLUE_PLANET; the remaining tinted planets share one atmosphere program.
      const shell=(key==='earth' || key==='jupiter') ? SolarMaterials.addAtmosphere(key,p.low) : null;
      p.mesh.visible=true;
      p.low.userData.detail.value=.5;
      try {
        renderer.render(scene,camera);
      } finally {
        p.low.userData.detail.value=0;
        p.mesh.visible=false;
        if (shell) shell.visible=false;
      }
    }
  } finally {
    SolarMaterials.solarView.value=0;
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
  const stars=particles(xyz,rgb,1.05,.73,false);
  // The star field surrounds the camera. Its centre is not a useful sort
  // depth and must not cross the rings and clouds as the camera moves.
  stars.renderOrder=-1;
  scene.add(stars);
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
    uniforms:{viewport:{value:viewport},systemOpacity,solarRadius:{value:SUN_DATA.r}},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      uniform vec2 viewport;
      uniform float solarRadius;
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
        // Gently hide foreground orbit strips where they cross the Sun.
        vec3 ray=normalize((modelViewMatrix*vec4(position,1.)).xyz);
        float radial=length(cross(ray,viewMatrix[3].xyz))/solarRadius;
        vFade*=smoothstep(.988,1.145,radial);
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

function satelliteMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: {
      baseColor: { value: new THREE.Color(color) },
      portrait: { value: 0 },
      visibility: { value: 1 }
    },
    vertexShader: `
      uniform float portrait;
      varying vec3 vN, vLight;
      void main() {
        vN = normalMatrix * normal;
        vec3 sun = -(mat3(viewMatrix) * modelMatrix[3].xyz);
        vLight = mix(sun / max(.001, length(sun)), normalize(vec3(-.84, .44, .29)), portrait);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 baseColor;
      uniform float visibility;
      varying vec3 vN, vLight;
      void main() {
        float mu = dot(normalize(vN), normalize(vLight));
        float day = smoothstep(-.085, .15, mu);
        vec3 lit = baseColor * (.09 + day * (.14 + .82 * sqrt(max(0., mu)))) + vec3(.01, .015, .025) * (1. - day);
        gl_FragColor = vec4(lit, 1.) * visibility;
      }`
  });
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
      const mat = satelliteMaterial(color);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.setScalar(r);
      scene.add(mesh);
      const tilt = parent.en==='Neptune' ? .38 : THREE.MathUtils.degToRad(parent.tilt);
      const angle = parent.en==='Saturn' && index===0 ? 5.15 : index*2.36+.4;
      satellites.push({mesh,parent,dist,speed,angle,tilt,mat});
    });
  }
}

// ── Comets ────────────────────────────────────────────────────────────────────
function cometTailGeometry() {
  const segs = 24, pos = [], idx = [];
  for (const plane of [0, 1]) {
    const start = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      pos.push(u, -1, plane, u, 1, plane);
      if (i < segs) {
        const a = start + i * 2, b = a + 2;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}
const sharedCometTailGeo = cometTailGeometry();
const cometAnti = new THREE.Vector3();
const cometVel = new THREE.Vector3();

const COMETS = Array.from({ length: 3 }, () => {
  const inclination = (Math.random() - 0.5) * Math.PI * 0.6;
  const perihelion = 15 + Math.random() * 20;
  const aphelion = 160 + Math.random() * 80;
  const a = (perihelion + aphelion) / 2;
  const e = (aphelion - perihelion) / (aphelion + perihelion);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 1), new THREE.MeshBasicMaterial({ color: 0xccddff }));
  system.add(head);

  const tailMat = new THREE.ShaderMaterial({
    uniforms: {
      headPos: { value: new THREE.Vector3() },
      antiSun: { value: new THREE.Vector3(1, 0, 0) },
      lag: { value: new THREE.Vector3(0, 0, 1) },
      tailLen: { value: 0 },
      activity: { value: 0 },
      systemOpacity
    },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform vec3 headPos, antiSun, lag;
      uniform float tailLen;
      varying vec2 vUv;
      void main() {
        float u = position.x, v = position.y, plane = position.z;
        vec3 up = abs(antiSun.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);
        vec3 t1 = normalize(cross(antiSun, up));
        vec3 t2 = cross(antiSun, t1);
        vec3 side = mix(t1, t2, plane);
        vec3 p = headPos + antiSun * (u * tailLen) + lag * (u * u * tailLen * .22) + side * (v * (.12 + u * .95));
        vUv = vec2(u, v);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform float activity, systemOpacity;
      varying vec2 vUv;
      void main() {
        float along = smoothstep(0., .06, vUv.x) * pow(1. - vUv.x, 1.8);
        vec3 ion = vec3(.45, .78, 1.0) * exp(-abs(vUv.y) * 5.2);
        vec3 dust = vec3(.96, .88, .72) * exp(-abs(vUv.y) * 2.2) * .65;
        vec3 col = (ion + dust) * along * activity * systemOpacity;
        gl_FragColor = vec4(col, 1.);
      }`
  });
  const tail = new THREE.Mesh(sharedCometTailGeo, tailMat);
  tail.frustumCulled = false;
  system.add(tail);

  return { head, tail, a, e, inclination, phase: Math.random() * Math.PI * 2, speed: 0.00015 + Math.random() * 0.0001 };
});

function cometPosition(c, phase, out) {
  const r = c.a * (1 - c.e * c.e) / (1 + c.e * Math.cos(phase));
  const x = r * Math.cos(phase);
  const z = r * Math.sin(phase);
  const y = Math.sin(c.inclination) * z * 0.4;
  out.set(x, y, z);
  return r;
}

function updateComet(c, dt60) {
  c.phase += c.speed * (1 / Math.max(0.3, (1 - c.e * Math.cos(c.phase)) ** 2)) * 0.5 * dt60;
  const r = cometPosition(c, c.phase, c.head.position);
  cometPosition(c, c.phase + 0.01, cometVel);
  cometVel.sub(c.head.position).negate();
  cometAnti.copy(c.head.position).normalize();
  cometVel.addScaledVector(cometAnti, -cometVel.dot(cometAnti));
  if (cometVel.lengthSq() > 1e-8) cometVel.normalize();
  else cometVel.set(0, 0, 1);
  const u = c.tail.material.uniforms;
  u.headPos.value.copy(c.head.position);
  u.antiSun.value.copy(cometAnti);
  u.lag.value.copy(cometVel);
  u.tailLen.value = THREE.MathUtils.clamp(220 / Math.max(14, r), 2.5, 16);
  u.activity.value = THREE.MathUtils.smoothstep(r, 155, 18) * .72;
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
const hitCenter = new THREE.Vector3();
const hitPoint = new THREE.Vector3();
const hitSphere = new THREE.Sphere();
const hitRay = new THREE.Ray();
const hitInverse = new THREE.Matrix4();
function getRayHit(x,y,includeRings=false) {
  mouse.set(x/innerWidth*2-1,1-y/innerHeight*2);
  raycaster.setFromCamera(mouse,camera);
  const candidates = zoomedPlanet ? [zoomedPlanet] : bodies;
  let best = null, bestDistSq = Infinity;
  for (const p of candidates) {
    p.mesh.getWorldPosition(hitCenter);
    hitSphere.set(hitCenter, p.r * p.mesh.scale.x);
    if (raycaster.ray.intersectSphere(hitSphere, hitPoint)) {
      const d2 = hitPoint.distanceToSquared(raycaster.ray.origin);
      if (d2 < bestDistSq) { best = p; bestDistSq = d2; }
    }
  }
  if (includeRings) {
    const saturn = candidates.find(p => p.en === 'Saturn');
    if (saturn) {
      hitInverse.copy(saturn.axis.matrixWorld).invert();
      hitRay.copy(raycaster.ray).applyMatrix4(hitInverse);
      if (Math.abs(hitRay.direction.y) > 1e-6) {
        const t = -hitRay.origin.y / hitRay.direction.y;
        if (t > 0) {
          const rx = hitRay.origin.x + t * hitRay.direction.x;
          const rz = hitRay.origin.z + t * hitRay.direction.z;
          const rr = rx * rx + rz * rz;
          if (rr >= 1.17 * 1.17 && rr <= 2.35 * 2.35) {
            const d2 = hitPoint.set(rx, 0, rz).applyMatrix4(saturn.axis.matrixWorld).distanceToSquared(raycaster.ray.origin);
            if (d2 < bestDistSq) { best = saturn; bestDistSq = d2; }
          }
        }
      }
    }
  }
  return best;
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
function bindWheelZoom() {
  let gesture=null, ignoreOutwardUntil=0, ignoreInwardUntil=0;
  function cancel() { gesture=null; }
  function onWheel(e) {
    e.preventDefault();
    if (!ready || dragging || !e.deltaY || (fly && !zoomedPlanet && !departing)) return;
    lastTap=null;
    const unit=e.deltaMode===1 ? 18 : e.deltaMode===2 ? innerHeight : 1;
    const pixels=e.deltaY*unit, inward=pixels<0, now=performance.now();
    // Ignore the tail of a touchpad gesture after landing back on the map.
    if (!inward && !zoomedPlanet) {
      cancel();
      if (departing || now<ignoreOutwardUntil) ignoreOutwardUntil=now+185;
      else scrollDistance(pixels*.14);
      return;
    }
    if (inward && zoomedPlanet) {
      cancel();
      if (!fly && now>=ignoreInwardUntil) {
        targetDist=THREE.MathUtils.clamp(targetDist+pixels*targetDist*.0014,
          minCloseDistance(zoomedPlanet),closeDistance(zoomedPlanet));
      } else if (now<ignoreInwardUntil) {
        ignoreInwardUntil=now+185;
      }
      return;
    }
    if (!inward && zoomedPlanet && !fly) {
      const baseDist=closeDistance(zoomedPlanet);
      if (targetDist<baseDist-.05) {
        cancel();
        targetDist=Math.min(baseDist,targetDist+pixels*targetDist*.0014);
        if (targetDist>=baseDist-.05) {
          targetDist=baseDist;
          ignoreOutwardUntil=now+220;
        }
        return;
      }
      if (now<ignoreOutwardUntil) {
        ignoreOutwardUntil=now+185;
        cancel();
        return;
      }
    }

    // Keep the initial pick and map pose even as the target moves under the cursor.
    const {clientX:x,clientY:y}=e;
    if (!gesture || gesture.inward!==inward || now-gesture.at>520 ||
        Math.hypot(gesture.x-x,gesture.y-y)>24) {
      const hit=departing || zoomedPlanet || getRayHit(x,y,true);
      // A pause resets the deltas, but returning from a series of slow
      // notches over the same target should still restore the initial pose.
      const origin=gesture && gesture.hit===hit ? gesture.origin : overviewPose();
      gesture={x,y,hit,inward,total:0,origin};
    }
    gesture.at=now;
    gesture.total+=Math.abs(pixels);
    const {hit,total,origin}=gesture;
    if (!inward) {
      if (total<58) return;
      ignoreOutwardUntil=now+185;
      cancel();
      zoomOut();
      if (!home.archive) closePanel();
      return;
    }

    // Small deltas over the Sun still zoom the map. From empty space, keep
    // zooming towards its centre until the solar portrait can take over.
    if (!departing && (!hit || hit===SUN_DATA)) {
      const threshold=Math.max(closeDistance(SUN_DATA)*1.94,startDistance()*.41);
      if (targetDist+pixels*.14>threshold && (!hit || total<190)) {
        scrollDistance(pixels*.14);
        return;
      }
    } else if (!departing && total<86) return;
    ignoreOutwardUntil=0;
    ignoreInwardUntil=now+260;
    cancel();
    zoomFromWheel(hit || SUN_DATA,origin,{x,y});
  }
  canvas.addEventListener('wheel',onWheel,{passive:false});
  // A side panel can slide under the pointer. Let it keep its native scroll
  // whenever the text overflows, or the reader has moved to another location.
  for (const [side,text] of [[featurePanel,fpBody],[panel,panelBody]]) {
    side.addEventListener('wheel',e=>{
      const pointer=home?.pointer;
      if (!pointer || !zoomedPlanet || e.deltaY<=0 || text.scrollHeight>text.clientHeight+1) return;
      if (Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)<=24) onWheel(e);
    },{passive:false});
  }
  window.addEventListener('pointerdown',cancel);
  window.addEventListener('keydown',cancel);
  window.addEventListener('resize',cancel);
}
bindWheelZoom();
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
    hover=getRayHit(e.clientX,e.clientY,true);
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
  const p=getRayHit(e.clientX,e.clientY,true);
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

function updateSun() {
  if (!SUN_DATA.mesh.visible) return;
  // The flight interpolates distance logarithmically. Use the same curve for
  // the disc, limb and scattered light, including manual zoom and reversals.
  const near=closeDistance(SUN_DATA), far=startDistance();
  const distance=focus.lengthSq()===0 ? camDist : camera.position.length();
  const amount=near<far ? THREE.MathUtils.clamp(
    Math.log(far/Math.max(distance,near))/Math.log(far/near),0,1
  ) : SUN_DATA.model.userData.portrait.value;
  const scale=Math.pow(solarMapScale,1-amount);
  SolarMaterials.solarView.value=amount;
  SUN_DATA.mesh.scale.setScalar(scale);
  orbitLines.material.uniforms.solarRadius.value=SUN_DATA.r*scale;
  glow.material.uniforms.opacity.value=(.93+.06*Math.sin(elapsed))*SUN_DATA.model.userData.visibility.value;
}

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
    if (m.tilt!==undefined) {
      const dx=m.dist*Math.cos(m.angle), dz=m.dist*Math.sin(m.angle);
      m.mesh.position.set(dx*Math.cos(m.tilt),dx*Math.sin(m.tilt),dz).add(m.parent.mesh.position);
    } else {
      m.mesh.position.set(m.dist*Math.cos(m.angle),.23*Math.sin(m.angle),m.dist*Math.sin(m.angle)).add(m.parent.mesh.position);
    }
  }
  updateCamera(dt);
  updateResolution();
  const nearSun=(zoomedPlanet || departing)===SUN_DATA;
  fadeSystem(1-THREE.MathUtils.smoothstep(portrait,.015,nearSun ? .61 : isolateAt));
  for (const p of bodies) {
    const selected=p===zoomedPlanet || p===departing;
    p.mesh.visible=system.visible || selected;
    if (!p.mesh.visible) continue;
    p.model.userData.visibility.value=selected ? 1 : systemOpacity.value;
    p.axis.rotation.y+=step*(.08-.043*p.model.userData.portrait.value)*(p.spin || 1);
  }
  for (const m of satellites) {
    if (!m.mat) continue;
    const owned=m.parent===zoomedPlanet || m.parent===departing;
    m.mesh.visible=system.visible || owned;
    if (!m.mesh.visible) continue;
    m.mat.uniforms.visibility.value=owned ? 1 : systemOpacity.value;
    m.mat.uniforms.portrait.value=owned ? m.parent.model.userData.portrait.value : 0;
  }
  SolarMaterials.time.value=elapsed;
  updateSun();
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
