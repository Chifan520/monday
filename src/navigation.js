// The target, return pose, archive, and outstanding gestures belong to one navigation session.
let zoomedPlanet = null, departing = null, home = null, inspected = null;
let lastTap = null, gesture = null;

function cancelInput() {
  gesture=null;
  lastTap=null;
  hideHint();
}

// Resize the stored map zoom relative to the new viewport, never its angles.
// Resizing while returning must update the flight destination as well.
function resizeView(oldWidth,oldHeight) {
  cancelInput();
  if (!oldWidth || !oldHeight) return;
  const base=startDistance();
  if (home) {
    home.dist=THREE.MathUtils.clamp(home.zoom*base,20,520);
    home.pointer=null;
  }
  if (zoomedPlanet) {
    const near=closeDistance(zoomedPlanet);
    const ratio=targetDist/closeDistance(zoomedPlanet,oldWidth,oldHeight);
    targetDist=THREE.MathUtils.clamp(near*ratio,minCloseDistance(zoomedPlanet),near);
  } else {
    const ratio=targetDist/startDistance(oldWidth,oldHeight);
    targetDist=THREE.MathUtils.clamp(base*ratio,20,520);
  }
  if (fly) fly.target=targetDist;
  else camDist=targetDist;
}

const orderedTargets=[], smallTargets=[];
function buildNavigation() {
  const nav=document.getElementById('bodies');
  // Keep the original 0–9 bindings and arrow order. The menu groups children
  // with their parent, without adding keyboard shortcuts to double-digit rows.
  orderedTargets.push(...targetByKey.values());
  smallTargets.push(...orderedTargets.filter(p=>p.anchor || p===MOON_DATA));
  function family(title,members) {
    const row=document.createElement('div');
    row.className='family';
    row.setAttribute('role','group');
    row.setAttribute('aria-label',title || members[0].name);
    if (title) {
      const label=document.createElement('span');
      label.textContent=title;
      row.append(label);
    }
    for (const p of members) {
      const btn=document.createElement('button');
      btn.dataset.key=planetKey(p);
      btn.title='查看'+p.name+'近景';
      btn.setAttribute('aria-pressed','false');
      const index=bodies.indexOf(p);
      if (index>=0) btn.setAttribute('aria-keyshortcuts',String(index));
      btn.setAttribute('aria-label',btn.title);
      btn.textContent=p.name;
      btn.onclick=()=>zoomToPlanet(p);
      row.append(btn);
    }
    nav.append(row);
  }
  family('恒星',[SUN_DATA]);
  family('内行星',planetMeshes.slice(0,2));
  for (const p of planetMeshes.slice(2)) family('',[p,...p.moons]);
  family('彗星',COMETS.map(c=>c.target));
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
  cancelInput();
  Instruments.dismiss();
  closePanel();
  if (zoomedPlanet) zoomOut();
  else {
    beginFly(startDistance(),startElevation(),0,.7);
    for (const p of planetMeshes) p.mean=p.path.start;
    for (const m of satellites) m.angle=m.start;
    for (const c of COMETS) {
      c.phase=c.start;
      updateComet(c,0);
    }
  }
}
function overviewPose() {
  return {x:rotX, y:rotY, dist:targetDist, zoom:targetDist/startDistance(), archive:inspected};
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
  cancelInput();
  Instruments.dismiss();
  if (zoomedPlanet === p) {
    openPanelForZoom(p);
    return;
  }
  const previous = zoomedPlanet || departing;
  departing = null;
  if (!previous && !home) home = origin || overviewPose();
  home.pointer=null;
  if (!home.poses) home.poses=new Map();
  if (previous && previous!==p) {
    if (zoomedPlanet) home.poses.set(previous,{
      x:fly ? fly.toX : rotX, y:fly ? fly.toY : rotY,
      ratio:targetDist/closeDistance(previous)
    });
    SmallWorlds.detach(previous);
    showModel(previous, previous.low);
    present(previous,0,0);
  }
  zoomedPlanet = p;
  SmallWorlds.attach(p);
  document.body.classList.add('zoom');
  const key = planetKey(p);
  if (previous && previous!==p && portrait>isolateAt) {
    // A direct change from the Sun to a small moon must not fly through the Sun.
    // The Moon returns to its map orbit when it becomes the target itself.
    if (p.satellite) placeSatellite(p.satellite,0);
    p.mesh.getWorldPosition(focus);
    camDist=closeDistance(p)*1.45;
    portrait=1;
  }
  const saved=home.poses.get(p);
  const distance=THREE.MathUtils.clamp(closeDistance(p)*(saved?.ratio || 1),minCloseDistance(p),closeDistance(p));
  const pitch=key==='saturn' ? .38 : key==='enceladus' ? -.46 : key==='triton' ? -.22 : .13;
  beginFly(distance,saved?.x ?? pitch,saved?.y ?? 0,instant ? 0 : previous ? .52 : 1.05);
  const immediate=fly.duration===0;
  openPanelForZoom(p);
  selectNav(p);
  if (!fromHistory) syncHash(key);
  setNotice('');
  requestDetail(p,immediate);
}

function requestDetail(p,immediate) {
  const key=planetKey(p);
  loadDetail(key).then(model => {
    if (zoomedPlanet !== p || !model) return;
    if (model!==p.model) model.userData.detail.value=immediate ? 1 : 0;
    if (immediate) {
      showModel(p,model);
      present(p,portrait,0);
    }
    setNotice('');
    requestScene();
  }).catch(err => {
    console.warn(err);
    if (zoomedPlanet === p) setNotice('高清模型未能载入，正在显示全景模型',()=>{
      if (zoomedPlanet!==p) return;
      setNotice('正在载入高清模型');
      requestDetail(p,immediate);
    });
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

// A retained archive can outlive the flight that created its link.
function switchZoomTarget(p) {
  if (zoomedPlanet) zoomToPlanet(p);
  else openPanel(p);
}

function zoomOut({history=false,restoreArchive=false}={}) {
  if (!zoomedPlanet) return;
  cancelInput();
  departing = zoomedPlanet;
  zoomedPlanet = null;
  document.body.classList.remove('zoom');
  Instruments.dismiss();
  closeFeaturePanel();
  featurePanel.inert=true;
  selectNav(null);
  if (restoreArchive) {
    if (home.archive) openPanel(home.archive);
    else closePanel();
  }
  if (!history) syncHash('');
  setNotice('');
  beginFly(home.dist, home.x, home.y, .92);
}

function applyHash() {
  if (!ready || syncingHash) return;
  const key = location.hash.slice(1);
  const target = targetByKey.get(key);
  if (target) {
    if (zoomedPlanet !== target) zoomToPlanet(target, false, null, true);
  } else if (zoomedPlanet) {
    zoomOut({history:true,restoreArchive:true});
  }
}
function bindNavigation() {
  buildNavigation();
  window.addEventListener('popstate', applyHash);
  window.addEventListener('hashchange', applyHash);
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
  document.getElementById('play').onclick=()=>{
    paused=!paused;
    displayPlayback();
    requestScene();
  };
}

function displayPlayback() {
  const button=document.getElementById('play');
  button.setAttribute('aria-pressed',String(paused));
  button.textContent=button.title=paused?'继续运行':'暂停运行';
  button.setAttribute('aria-label',button.title);
}
