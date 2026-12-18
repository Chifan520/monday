// Browser runtime. Planetary surfaces, relief, rings and the belt rocks come from Blender.
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.04,3000);
let renderer,canvas;
const labelCanvas = document.getElementById('labels');
const lctx = labelCanvas.getContext('2d');
const panel = document.getElementById('panel');
const panelBody = document.getElementById('panel-body');
const notice = document.getElementById('notice');
// Only the ten original bodies own independent overview layers. All selectable
// objects, including lightweight satellites and comets, share this index.
const planetMeshes=[], bodies=[], satellites=[];
const targetByKey=new Map();
const system = new THREE.Group();
const systemOpacity = {value:1};
scene.add(system);
const TAU = Math.PI*2;
const viewport = new THREE.Vector2();
let dragging = false, paused = matchMedia("(prefers-reduced-motion: reduce)").matches, elapsed = 0, ready = false;
const glow = SolarMaterials.corona();
const solarMapScale = .655;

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

function setNotice(message,retry) {
  notice.textContent=message;
  notice.hidden=!message;
  if (retry) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent='重试';
    button.onclick=retry;
    notice.append(button);
  }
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
  const geo=p.low.userData.body.geometry;
  geo.computeBoundingBox();
  p.polar=geo.boundingBox.max.y;
  p.model.rotation.y=p.longitude;
  p.axis.add(p.model);
  p.mesh.add(p.axis);
  scene.add(p.mesh);
  bodies.push(p);
  targetByKey.set(key,p);
  if (p===SUN_DATA) {
    glow.scale.setScalar(p.r*10);
    p.mesh.add(glow);
  }
  return p;
}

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

function animate(now,dt) {
  const step=paused?0:dt;
  elapsed+=step;
  for (const p of planetMeshes) {
    p.mean=(p.mean+step*p.path.rate)%TAU;
    Orbits.place(p.path,p.mean,p.mesh.position);
  }
  advanceSatellites(step);
  const subject=zoomedPlanet || departing;
  if (step) {
    for (const c of COMETS) {
      if (system.visible || subject===c.target) updateComet(c,step*60);
    }
  }
  updateCamera(dt);
  updateResolution(dt);
  const nearSun=(zoomedPlanet || departing)===SUN_DATA;
  fadeSystem(1-THREE.MathUtils.smoothstep(portrait,.015,nearSun ? .61 : isolateAt));
  for (const p of bodies) {
    const selected=p===zoomedPlanet || p===departing;
    p.mesh.visible=system.visible || selected;
    if (p===MOON_DATA || !p.mesh.visible) continue;
    p.model.userData.visibility.value=selected ? 1 : systemOpacity.value;
    p.axis.rotation.y+=step*(.08-.043*p.model.userData.portrait.value)*(p.spin || 1);
  }
  showSatellites();
  SolarMaterials.time.value=elapsed;
  updateSun();
  SmallWorlds.update(zoomedPlanet || departing,step);
  Instruments.update(now);
  renderer.render(scene,camera);
}

async function init() {
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:false,powerPreference:'high-performance'});
  } catch {
    setNotice('无法启动 WebGL。请开启浏览器硬件加速或换用支持 WebGL 的浏览器。',()=>location.reload());
    return;
  }
  const byLayer=(a,b)=>a.renderOrder-b.renderOrder;
  renderer.setOpaqueSort(byLayer);
  renderer.setTransparentSort((a,b)=>byLayer(a,b) || b.z-a.z);
  canvas=renderer.domElement;
  canvas.id='space';
  document.body.appendChild(canvas);
  bindRenderer();
  const parts=await SolarAssets.load('overview');
  buildSky();
  scene.add(new THREE.AmbientLight(0x99b2dd,.46));
  scene.add(new THREE.PointLight(0xfff1da,1.9,0,0));
  addBody(SUN_DATA,parts);
  for (const data of PLANETS) {
    const path=Orbits.create(data);
    const p=addBody({...data,path,mean:path.start},parts);
    planetMeshes.push(p);
  }
  buildOrbits();
  buildBelt(parts);
  buildSatellites(parts);
  buildComets(parts);
  bindNavigation();
  bindInput();
  Instruments.bind();
  setNotice('');
  displayPlayback();
  const first=targetByKey.get(location.hash.slice(1));
  if (first) zoomToPlanet(first,true);
  else {
    selectNav(null);
    if (!paused) primeSurfaces();
  }
  ready=true;
  renderFrame(performance.now());
}
init().catch(error=>{
  console.error(error);
  ready=false;
  setNotice('星图载入失败，请检查 assets/solar 目录和 WebGL 支持。',()=>location.reload());
});
