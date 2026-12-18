// Camera, framing and level-of-detail transitions.
let fly = null, portrait = 0;
let camDist = startDistance(), targetDist = camDist;
let rotX = startElevation(), rotY = 0, velX = 0, velY = 0;
const isolateAt=.32;
const focus = new THREE.Vector3();
const destination = new THREE.Vector3();
function startDistance(w=innerWidth,h=innerHeight) { return Math.max(88,157*h/w); }
function startElevation() { return .375; }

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
  const rise=Math.min(dt*4,p.model.userData.maxDetailStep ?? 1);
  detail.value=THREE.MathUtils.clamp(goal,detail.value-dt*4,detail.value+rise);
}

// Keep the original side panels clear of the globe. Hiding a panel never moves the camera.
function framing(w=innerWidth,h=innerHeight) {
  const left=16+260+16, right=w-16-320-16;
  const size=Math.max(64,Math.min(right-left,h*.76,h-104));
  return {x:Math.min(w*.5,right-size*.5), y:h*.5, size};
}
function closeDistance(p,w=innerWidth,h=innerHeight) {
  const tanHalf = Math.tan(camera.fov * Math.PI / 360);
  const {x, y, size} = framing(w,h);
  const dGlobe = Math.hypot(p.r, p.r * h / tanHalf / size);
  // Leave room for the two tails at first sight, and for polar plumes.
  if (p.comet) return p.r*5*h/tanHalf/size;
  if (p.anchor) return dGlobe*(p.key==='enceladus' ? 1.34 :
    p.key==='io' || p.key==='triton' ? 1.15 : p.parentPlanet.en==='Mars' ? 1.10 : 1.015);
  if (p.en !== 'Saturn') return dGlobe;
  const left = 16 + 260 + 16, right = w - 16 - 320 - 16;
  const halfW = Math.max(48, Math.min(x - left, right - x));
  const halfH = Math.max(48, Math.min(y - 44, h - y - 44, h * .42));
  const dW = 2.08 * h * .5 / tanHalf / halfW + .95;
  const dH = 1.34 * h * .5 / tanHalf / halfH + .95;
  return Math.max(dGlobe, p.r * Math.max(dW, dH));
}
function minCloseDistance(p) {
  const tanHalf = Math.tan(camera.fov * Math.PI / 360);
  if (p.en === 'Saturn') return Math.hypot(p.r, p.r * innerHeight / tanHalf / framing().size);
  if (p.anchor) return Math.max(1.88*p.r, .65*Math.hypot(p.r,p.r*innerHeight/tanHalf/framing().size));
  return Math.max(p.r * 1.65, closeDistance(p) * .65);
}

function beginFly(distance, x, y, duration) {
  const startY = rotY - Math.round((rotY - y) / TAU) * TAU;
  fly = { t:0, duration:matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : duration, start:focus.clone(), distance:camDist, x:rotX, y:startY,
    toX:x, toY:y, portrait, target:distance,
    fromMap:!!zoomedPlanet && portrait===0, lastStep:0, offset:0 };
  targetDist = distance;
  velX = velY = 0;
  requestScene();
}

// Keep a single long frame from skipping the start of the ease-in. Reuse
// the preceding step once, then spread the difference over the rest of
// the flight. The original clock still determines the arrival time.
function flightProgress(f,dt) {
  if (!f.duration) return 1;
  const step=Math.min(dt,.05);
  if (f.fromMap && !f.slope && !f.offset && f.t<.1 && f.lastStep>0 &&
      step>Math.max(.028,2*f.lastStep) && step<f.duration) {
    f.offset=step-f.lastStep;
  }
  f.t+=step;
  f.lastStep=step;
  return Math.min(1,(f.t-f.offset)/(f.duration-f.offset));
}

function updateCamera(dt) {
  if (zoomedPlanet) zoomedPlanet.mesh.getWorldPosition(destination);
  else destination.set(0,0,0);
  if (fly) {
    const u=flightProgress(fly,dt);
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
      fly.onLand?.();
      fly = null;
      if (!zoomedPlanet) {
        if (departing) {
          showModel(departing,departing.low);
          present(departing,0,0);
          SmallWorlds.detach(departing);
        }
        departing = null;
        home = null;
      }
    }
  } else {
    focus.copy(destination);
    camDist += (targetDist-camDist)*(1-Math.exp(-7*dt));
    if (Math.abs(targetDist-camDist)<1e-6) camDist=targetDist;
    if (!dragging) {
      velX *= Math.exp(-7*dt);
      velY *= Math.exp(-7*dt);
      if (Math.abs(velX)+Math.abs(velY)<1e-6) velX=velY=0;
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
  let {x,y,size}=framing();
  const subject=zoomedPlanet || departing;
  if (subject?.comet) {
    // Shift the nucleus back to centre as the tails move out of frame.
    const u=THREE.MathUtils.smoothstep(camDist/closeDistance(subject),.22,1);
    x-=size*.216*u;
    y+=size*.123*u;
  } else if (subject?.key==='enceladus') y-=size*.062;
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth*.5-x)*portrait,
    (innerHeight*.5-y)*portrait,innerWidth,innerHeight);
  camera.updateMatrixWorld();
}
