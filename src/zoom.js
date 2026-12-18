// The mesh anchor stays put when swapping LODs, including when switching Earth ↔ Moon.
let zoomedPlanet = null, departing = null, fly = null;
let home = null, portrait = 0;
const focus = new THREE.Vector3();
const destination = new THREE.Vector3();
const detailModels = new Map();
const modelRequests = new Map();
const isolateAt=.32;

async function prepareMaps(model, key) {
  const maps=new Set();
  model.traverse(({material})=>{
    for (const u of Object.values(material?.uniforms || {})) {
      if (!u.shared && u.value?.isTexture) maps.add(u.value);
    }
  });
  for (const map of maps) {
    // Spread the uploads and mip generation over successive animation frames.
    if (zoomedPlanet && planetKey(zoomedPlanet)===key) {
      await new Promise(requestAnimationFrame);
      renderer.initTexture(map);
    }
  }
}

function loadDetail(key) {
  if (detailModels.has(key)) {
    const model = detailModels.get(key);
    detailModels.delete(key);
    detailModels.set(key, model);
    return Promise.resolve(model);
  }
  if (modelRequests.has(key)) return modelRequests.get(key);
  const task = SolarAssets.load(key).then(async parts => {
    const owner=bodies.find(p=>planetKey(p)===key);
    const model = SolarMaterials.model(key, parts, owner.low);
    await prepareMaps(model,key);
    detailModels.set(key,model);
    // Keep at most three close-ups. Never evict the active model.
    while (detailModels.size > 3) {
      const oldest = [...detailModels.keys()].find(k => k !== key &&
        (!zoomedPlanet || k !== planetKey(zoomedPlanet)) &&
        (!departing || k !== planetKey(departing)));
      SolarAssets.release(detailModels.get(oldest));
      detailModels.delete(oldest);
    }
    return model;
  }).finally(() => modelRequests.delete(key));
  modelRequests.set(key, task);
  return task;
}

function showModel(p, model) {
  if (p.model===model) return;
  p.axis.remove(p.model);
  p.axis.add(model);
  p.model = model;
}

// Keep the existing axial phase, including when reversing a half-finished
// flight. Only the framing offset is interpolated between the two views.
function present(p, amount, dt) {
  const {portrait:light,detail}=p.model.userData;
  light.value=amount;
  p.model.rotation.y=p.longitude+amount*p.turn;
  if (p.model===p.low) return;
  const goal=THREE.MathUtils.smoothstep(amount,isolateAt,.9);
  // A slow file read can finish after the camera. Never pop in a full layer.
  detail.value=THREE.MathUtils.clamp(goal,detail.value-dt*4,detail.value+dt*4);
}

// Keep the original side panels clear of the globe. Hiding a panel never moves the camera.
function framing() {
  const w=innerWidth,h=innerHeight;
  const left=16+260+16, right=w-16-320-16;
  const size=Math.max(64,Math.min(right-left,h*.76,h-104));
  return {x:Math.min(w*.5,right-size*.5), y:h*.5, size};
}
function closeDistance(p) {
  const tanHalf = Math.tan(camera.fov * Math.PI / 360);
  const {x, y, size} = framing();
  const dGlobe = Math.hypot(p.r, p.r * innerHeight / tanHalf / size);
  if (p.en !== 'Saturn') return dGlobe;
  const left = 16 + 260 + 16, right = innerWidth - 16 - 320 - 16;
  const halfW = Math.max(48, Math.min(x - left, right - x));
  const halfH = Math.max(48, Math.min(y - 44, innerHeight - y - 44, innerHeight * .42));
  const dW = 2.08 * innerHeight * .5 / tanHalf / halfW + .95;
  const dH = 1.34 * innerHeight * .5 / tanHalf / halfH + .95;
  return Math.max(dGlobe, p.r * Math.max(dW, dH));
}
function minCloseDistance(p) {
  const tanHalf = Math.tan(camera.fov * Math.PI / 360);
  if (p.en === 'Saturn') return Math.hypot(p.r, p.r * innerHeight / tanHalf / framing().size);
  return Math.max(p.r * 1.65, closeDistance(p) * .65);
}

function beginFly(distance, x, y, duration) {
  const startY = rotY - Math.round((rotY - y) / TAU) * TAU;
  fly = { t:0, duration:matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : duration, start:focus.clone(), distance:camDist, x:rotX, y:startY,
    toX:x, toY:y, portrait, target:distance };
  targetDist = distance;
  velX = velY = 0;
}

function overviewPose() {
  return {x:rotX, y:rotY, dist:targetDist, archive:!panel.inert};
}

let syncingHash = false;
function syncHash(key) {
  const want = key ? '#' + key : '';
  const current = location.hash === '#overview' ? '' : location.hash;
  if (current === want) return;
  const next = want || (location.pathname + location.search);
  try {
    history.pushState(null, '', next);
  } catch {
    syncingHash = true;
    location.hash = key || 'overview';
    setTimeout(() => { syncingHash = false; }, 0);
  }
}

function zoomToPlanet(p, instant=false, origin=null, fromHistory=false) {
  Instruments.dismiss();
  if (zoomedPlanet === p) {
    openPanelForZoom(p);
    return;
  }
  const previous = zoomedPlanet || departing;
  departing = null;
  if (!previous && !home) home = origin || overviewPose();
  if (previous && previous!==p) {
    showModel(previous, previous.low);
    present(previous,0,0);
  }
  zoomedPlanet = p;
  document.body.classList.add('zoom');
  const key = planetKey(p);
  if (previous && previous!==p && portrait>isolateAt) {
    // A direct change from the Sun to a small moon must not fly through the Sun.
    p.mesh.getWorldPosition(focus);
    camDist=closeDistance(p)*1.45;
    portrait=1;
  }
  beginFly(closeDistance(p), p.en==='Saturn' ? .38 : .13, 0, instant ? 0 : previous ? .52 : 1.05);
  const immediate=fly.duration===0;
  openPanelForZoom(p);
  selectNav(p);
  if (!fromHistory) syncHash(key);
  setNotice('');
  loadDetail(key).then(model => {
    if (zoomedPlanet !== p) return;
    if (model!==p.model) model.userData.detail.value=immediate ? 1 : 0;
    if (immediate) {
      showModel(p,model);
      present(p,portrait,0);
    }
    setNotice('');
  }).catch(err => {
    console.warn(err);
    if (zoomedPlanet === p) setNotice('高清模型未能载入，正在显示全景模型');
  });
}

function zoomFromWheel(p, origin, pointer) {
  const from=targetDist;
  zoomToPlanet(p,false,origin);
  home.pointer=pointer;
  if (!fly?.duration) return;
  // Carry the map's existing inward movement into the flight to the Sun.
  // Use a bounded initial slope so the interpolation can only approach its target.
  const travel=Math.log(Math.max(1,camDist/fly.target));
  fly.duration=Math.min(.98,.57+.15*travel);
  if (p===SUN_DATA && travel>0) {
    const speed=7*(camDist-from)/camDist;
    fly.slope=THREE.MathUtils.clamp(speed*fly.duration/travel,0,1.8);
  }
}

function switchZoomTarget(p) { zoomToPlanet(p); }

function zoomOut(fromHistory=false) {
  if (!zoomedPlanet) return;
  departing = zoomedPlanet;
  zoomedPlanet = null;
  document.body.classList.remove('zoom');
  Instruments.dismiss();
  closeFeaturePanel();
  featurePanel.inert=true;
  selectNav(null);
  if (!fromHistory) syncHash('');
  setNotice('');
  beginFly(home.dist, home.x, home.y, .92);
}

function applyHash() {
  if (!ready || syncingHash) return;
  const key = location.hash.slice(1);
  const target = bodies.find(p => planetKey(p) === key);
  if (target) {
    if (zoomedPlanet !== target) zoomToPlanet(target, false, null, true);
  } else if (zoomedPlanet) {
    const keepArchive = !!home?.archive;
    zoomOut(true);
    if (!keepArchive) closePanel();
  }
}
window.addEventListener('popstate', applyHash);
window.addEventListener('hashchange', applyHash);

function updateCamera(dt) {
  if (zoomedPlanet) zoomedPlanet.mesh.getWorldPosition(destination);
  else destination.set(0,0,0);
  if (fly) {
    fly.t += Math.min(dt,.05);
    const u = fly.duration ? Math.min(1,fly.t/fly.duration) : 1;
    const e = u*u*(3-2*u)+(fly.slope || 0)*u*(1-u)*(1-u);
    // Interpolate apparent scale and position together. This avoids nearly
    // all of the growth of a small planet happening in the last few frames.
    const ratio=fly.target/fly.distance;
    camDist = u>=1 ? fly.target : fly.distance*Math.pow(ratio,e);
    const follow = zoomedPlanet ? 1-(1-e)*camDist/fly.distance : e*camDist/fly.target;
    focus.lerpVectors(fly.start,destination,follow);
    rotX = THREE.MathUtils.lerp(fly.x,fly.toX,e);
    rotY = THREE.MathUtils.lerp(fly.y,fly.toY,e);
    portrait = THREE.MathUtils.lerp(fly.portrait,zoomedPlanet ? 1 : 0,e);
    if (u>=1) {
      fly = null;
      if (!zoomedPlanet) {
        if (departing) {
          showModel(departing,departing.low);
          present(departing,0,0);
        }
        departing = null;
        home = null;
      }
    }
  } else {
    focus.copy(destination);
    camDist += (targetDist-camDist)*(1-Math.exp(-7*dt));
    if (!dragging) {
      velX *= Math.exp(-7*dt);
      velY *= Math.exp(-7*dt);
      rotX = THREE.MathUtils.clamp(rotX+velX*dt*60,-1.43,1.43);
      rotY += velY*dt*60;
    }
  }
  if (zoomedPlanet) {
    const high=detailModels.get(planetKey(zoomedPlanet));
    // Avoid changing the whole draw list and binding the HD mesh on the
    // same frame. The Sun keeps its neighbours longer, past the swap.
    const isolated=!system.visible || zoomedPlanet===SUN_DATA || !fly;
    if (high && portrait>=isolateAt && isolated) showModel(zoomedPlanet,high);
    present(zoomedPlanet,portrait,dt);
    if (zoomedPlanet.model===zoomedPlanet.low && (!fly || fly.t>.4) &&
        modelRequests.has(planetKey(zoomedPlanet)) && notice.hidden) setNotice('正在载入高清模型');
  }
  if (departing) {
    if (portrait<isolateAt) showModel(departing,departing.low);
    present(departing,portrait,dt);
  }
  camera.position.set(Math.sin(rotY)*Math.cos(rotX),Math.sin(rotX),Math.cos(rotY)*Math.cos(rotX))
    .multiplyScalar(camDist).add(focus);
  camera.lookAt(focus);
  const {x,y}=framing();
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth*.5-x)*portrait,
    (innerHeight*.5-y)*portrait,innerWidth,innerHeight);
  camera.updateMatrixWorld();
}
