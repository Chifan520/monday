const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const hitPoint = new THREE.Vector3();
const hitSphere = new THREE.Sphere(new THREE.Vector3(),1);
const hitRay = new THREE.Ray();
const hitInverse = new THREE.Matrix4();
let lastDrag=-Infinity;
const dragGraceMs=90;
function getRayHit(x,y,includeRings=false) {
  mouse.set(x/innerWidth*2-1,1-y/innerHeight*2);
  raycaster.setFromCamera(mouse,camera);
  let best = null, bestDistSq = Infinity;
  for (const p of bodies) {
    if ((zoomedPlanet && p!==zoomedPlanet) || !p.mesh.visible) continue;
    hitInverse.copy(p.axis.matrixWorld).invert();
    hitRay.copy(raycaster.ray).applyMatrix4(hitInverse);
    // Undo the model's polar flattening before intersecting a unit sphere.
    hitRay.origin.y/=p.polar;
    hitRay.direction.y/=p.polar;
    hitRay.direction.normalize();
    if (hitRay.intersectSphere(hitSphere,hitPoint)) {
      hitPoint.y*=p.polar;
      const d2 = hitPoint.applyMatrix4(p.axis.matrixWorld).distanceToSquared(raycaster.ray.origin);
      if (d2 < bestDistSq) { best = p; bestDistSq = d2; }
    }
    if (includeRings && p.en==='Saturn') {
      hitRay.copy(raycaster.ray).applyMatrix4(hitInverse);
      if (Math.abs(hitRay.direction.y) > 1e-6) {
        const t = -hitRay.origin.y / hitRay.direction.y;
        if (t > 0) {
          const rx = hitRay.origin.x + t * hitRay.direction.x;
          const rz = hitRay.origin.z + t * hitRay.direction.z;
          const u=(Math.hypot(rx,rz)-1.17)/1.2;
          for (const band of RING_BANDS) {
            if (u<band[0] || u>band[1]) continue;
            const d2=hitPoint.set(rx,0,rz).applyMatrix4(p.axis.matrixWorld).distanceToSquared(raycaster.ray.origin);
            if (d2<bestDistSq) { best=p; bestDistSq=d2; }
            break;
          }
        }
      }
    }
  }
  return best;
}

function scrollDistance(d) {
  lastTap=null;
  if (!zoomedPlanet && !fly) {
    targetDist=THREE.MathUtils.clamp(targetDist+d,20,520);
    requestScene();
  }
}
function bindWheelZoom() {
  let ignoreOutwardUntil=0, ignoreInwardUntil=0;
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
        requestScene();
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
        requestScene();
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
      zoomOut({restoreArchive:true});
      // A short touchpad tail can reach JS only after an expensive redraw.
      // Start the grace period when the map has landed, even for instant motion.
      const tail=Math.abs(pixels)<40 ? 420 : 185;
      fly.onLand=()=>{ignoreOutwardUntil=performance.now()+tail;};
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
      if (!pointer || !zoomedPlanet || text.scrollHeight>text.clientHeight+1) return;
      if (Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)<=24) onWheel(e);
    },{passive:false});
  }
  window.addEventListener('pointerdown',cancel);
  window.addEventListener('keydown',cancelInput);
}

function bindInput() {
  const pointers=new Map();
  const doubleClickMs=360;
  let moved=false;
  // A delayed right-edge pick is invalid once the user starts another action.
  window.addEventListener('pointerdown',e=>{ if (e.target!==canvas) lastTap=null; });
  const pinch=()=> {
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  };
  bindWheelZoom();
  canvas.addEventListener('pointerdown',e=>{
    if (e.button!==0 || !ready) return;
    // The second press starts the double click. Its release can be delayed by
    // a held button or a busy rendering frame on a software WebGL backend.
    if (lastTap && e.timeStamp-lastTap.t>=doubleClickMs) lastTap=null;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
    dragging=true;
    moved=pointers.size>1;
    velX=velY=0;
  });
  canvas.addEventListener('pointermove',e=>{
    const pointer=pointers.get(e.pointerId);
    if (!pointer) {
      const hover=getRayHit(e.clientX,e.clientY,true);
      canvas.style.cursor=hover?'pointer':'grab';
      return;
    }
    const dist=pointers.size===2 ? pinch() : 0;
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
    pointer.x=e.clientX;pointer.y=e.clientY;
    if (Math.hypot(pointer.x-pointer.startX,pointer.y-pointer.startY)>4) moved=true;
    if (pointers.size===2) scrollDistance((dist-pinch())*.24);
    else if (moved && !fly) {
      lastDrag=performance.now();
      velY=-dx*.004;
      velX=dy*.004;
      rotY+=velY;
      rotX=THREE.MathUtils.clamp(rotX+velX,-1.43,1.43);
      requestScene();
      canvas.style.cursor='grabbing';
    }
  });
  function pointerEnd(e) {
    if (!pointers.delete(e.pointerId)) return;
    dragging=pointers.size!==0;
    if (performance.now()-lastDrag>=dragGraceMs) velX=velY=0;
    if (moved) requestScene();
    canvas.style.cursor='grab';
    if (moved || dragging || e.type==='pointercancel') { lastTap=null; return; }
    if (Instruments.dismiss() || Instruments.restore()) { lastTap=null; return; }
    const p=getRayHit(e.clientX,e.clientY,true);
    if (lastTap && Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<16) {
      if (p || lastTap.p) zoomToPlanet(p || lastTap.p);
      else zoomOut();
      lastTap=null;
    } else {
      lastTap={x:e.clientX,y:e.clientY,t:e.timeStamp,p};
      if (p && !zoomedPlanet) {
        // A right-edge planet must still receive the second click as the archive slides in.
        if (e.clientX>=innerWidth-panel.offsetWidth-16) {
          const tap=lastTap;
          setTimeout(()=>{
            if (lastTap===tap && !dragging && !zoomedPlanet) openPanel(p);
          },doubleClickMs);
        } else openPanel(p);
      } else if (p && zoomedPlanet && !inspected) openPanel(p);
      else if (!p && !zoomedPlanet) closePanel();
    }
  }
  canvas.addEventListener('pointerup',pointerEnd);
  canvas.addEventListener('pointercancel',pointerEnd);
}
