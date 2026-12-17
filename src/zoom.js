// The mesh anchor stays put when swapping LODs, including when switching Earth ↔ Moon.
let zoomedPlanet = null, departing = null, fly = null;
let home = null, portrait = 0;
const focus = new THREE.Vector3();
const destination = new THREE.Vector3();
const detailModels = new Map();
const modelRequests = new Map();

function loadDetail(key) {
  if (detailModels.has(key)) {
    const model = detailModels.get(key);
    detailModels.delete(key);
    detailModels.set(key, model);
    return Promise.resolve(model);
  }
  if (modelRequests.has(key)) return modelRequests.get(key);
  const task = SolarAssets.load(key).then(parts => {
    const model = SolarMaterials.model(key, parts, true);
    detailModels.set(key,model);
    // Keep at most three close-ups. Never evict the active model.
    while (detailModels.size > 3) {
      const oldest = [...detailModels.keys()].find(k => k !== key &&
        (!zoomedPlanet || k !== planetKey(zoomedPlanet)));
      SolarAssets.release(detailModels.get(oldest));
      detailModels.delete(oldest);
    }
    return model;
  }).finally(() => modelRequests.delete(key));
  modelRequests.set(key, task);
  return task;
}

function showModel(p, model) {
  p.axis.remove(p.model);
  p.axis.add(model);
  p.model = model;
  model.userData.portrait.value = portrait;
}

// The same centered desktop framing applies at every window size.
function framing() {
  const w=innerWidth,h=innerHeight;
  const field=zoomedPlanet && !panel.hidden ? w-354 : w;
  const size=Math.max(64,Math.min(field*.82,h*.76,h-104));
  return {x:Math.min(w*.5,field-size*.5-12), y:h*.5, size};
}
function fitObservation() {
  if (!zoomedPlanet) return;
  targetDist=closeDistance(zoomedPlanet);
  if (fly) fly.target=targetDist;
  else camDist=targetDist;
}
function closeDistance(p) {
  const radius=p.r*(p.en==='Saturn' ? 2.22 : 1);
  return Math.hypot(p.r,radius*innerHeight/Math.tan(camera.fov*Math.PI/360)/framing().size);
}

function beginFly(distance, x, y, duration) {
  fly = { t:0, duration:matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : duration, start:focus.clone(), distance:camDist, x:rotX, y:rotY,
    toX:x, toY:y, portrait, target:distance };
  targetDist = distance;
  velX = velY = 0;
}

function zoomToPlanet(p, instant=false) {
  Instruments.dismiss();
  if (zoomedPlanet === p) {
    openPanelForZoom(p);
    return;
  }
  closePanel();
  const previous = zoomedPlanet || departing;
  departing = null;
  if (!previous && !home) home = { x:rotX, y:rotY, dist:targetDist };
  if (previous) {
    showModel(previous, previous.low);
    previous.low.userData.portrait.value = 0;
  }
  zoomedPlanet = p;
  document.body.classList.add('zoom');
  // Start on a photogenic longitude. The user's drag always takes priority.
  const key = planetKey(p);
  p.axis.rotation.y = ({earth:-1.64,jupiter:.79,moon:0,saturn:0})[key] || 0;
  if (previous && portrait>.24) {
    // A direct change from the Sun to a small moon must not fly through the Sun.
    p.mesh.getWorldPosition(focus);
    camDist=closeDistance(p)*1.45;
    portrait=1;
  }
  beginFly(closeDistance(p), p.en==='Saturn' ? .34 : .13, 0, instant ? 0 : previous ? .52 : 1.05);
  Instruments.subject(p);
  selectNav(p);
  setNotice('正在载入高清模型');
  loadDetail(key).then(model => {
    if (zoomedPlanet !== p) return;
    showModel(p,model);
    setNotice('');
  }).catch(err => {
    console.warn(err);
    if (zoomedPlanet === p) setNotice('高清模型未能载入，正在显示全景模型');
  });
}

function switchZoomTarget(p) { zoomToPlanet(p); }

function zoomOut() {
  if (!zoomedPlanet) return;
  departing = zoomedPlanet;
  zoomedPlanet = null;
  showModel(departing,departing.low);
  document.body.classList.remove('zoom');
  Instruments.dismiss();
  Instruments.subject(null);
  closePanel();
  selectNav(null);
  setNotice('');
  beginFly(home.dist, home.x, home.y, .92);
}

function updateCamera(dt) {
  if (zoomedPlanet) zoomedPlanet.mesh.getWorldPosition(destination);
  else destination.set(0,0,0);
  if (fly) {
    fly.t += dt;
    const u = fly.duration ? Math.min(1,fly.t/fly.duration) : 1;
    const e = u*u*(3-2*u);
    const follow = zoomedPlanet ? 1-Math.pow(1-e,3) : e*e;
    focus.lerpVectors(fly.start,destination,follow);
    camDist = THREE.MathUtils.lerp(fly.distance,fly.target,e);
    rotX = THREE.MathUtils.lerp(fly.x,fly.toX,e);
    rotY = THREE.MathUtils.lerp(fly.y,fly.toY,e);
    portrait = THREE.MathUtils.lerp(fly.portrait,zoomedPlanet ? 1 : 0,e);
    if (u>=1) {
      fly = null;
      if (!zoomedPlanet) {
        if (departing) departing.low.userData.portrait.value=0;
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
  if (zoomedPlanet) zoomedPlanet.model.userData.portrait.value = portrait;
  if (departing) departing.model.userData.portrait.value = portrait;
  camera.position.set(Math.sin(rotY)*Math.cos(rotX),Math.sin(rotX),Math.cos(rotY)*Math.cos(rotX))
    .multiplyScalar(camDist).add(focus);
  camera.lookAt(focus);
  const {x,y}=framing();
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth*.5-x)*portrait,
    (innerHeight*.5-y)*portrait,innerWidth,innerHeight);
  camera.updateMatrixWorld();
}
