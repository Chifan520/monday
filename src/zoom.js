// ── Zoom mode: texture loading + camera zoom ──────────────────────────────────
// Panel functions live in src/panels/panel.js / feature-panel.js / detail-panel.js

const _texLoader = new THREE.TextureLoader();
const REAL_TEX = {};

// 按需加载；URL 来自各天体定义文件
function loadTexIfNeeded(key) {
  if (REAL_TEX[key]) return Promise.resolve(REAL_TEX[key]);
  const url = PLANET_DEFS[key] && PLANET_DEFS[key].texUrl;
  if (!url) return Promise.reject(new Error('no url: ' + key));
  return new Promise((resolve, reject) =>
    _texLoader.load(url, tex => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      if (typeof renderer !== 'undefined' && renderer.capabilities) {
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      }
      REAL_TEX[key] = tex;
      resolve(tex);
    }, undefined, reject));
}

// 放大时被替换掉的材质（退出/切换时恢复）
let prevMat = null;

// ── Core zoom helpers ─────────────────────────────────────────────────────────
const _worldPos = new THREE.Vector3();

// 相机距离系数：小行星拉近、大行星略远（土星需容纳光环）
const ZOOM_DIST_OVERRIDES = { sun: 3.0, jupiter: 4.0, saturn: 5.0, uranus: 4.4, neptune: 4.4 };
function zoomDistFactor(key) {
  return ZOOM_DIST_OVERRIDES[key] || 3.6;
}

// 高光锐度：岩质粗糙、气态/冰巨星略光滑
function zoomShininess(key) {
  if (key === 'sun') return 24;
  if (['jupiter', 'saturn', 'uranus', 'neptune'].indexOf(key) !== -1) return 14;
  return 6;
}

// 放大材质：行星用 Phong（保留昼夜交界）；太阳自发光，用 Basic（无光照）
function makeZoomMaterial(p, map) {
  if (planetKey(p) === 'sun') {
    return new THREE.MeshBasicMaterial({ map: map, fog: false });
  }
  return new THREE.MeshPhongMaterial({
    map: map,
    shininess: zoomShininess(planetKey(p)),
    specular: new THREE.Color(0x333333),
  });
}

function _cleanupLayers() {
  surfaceAnimLayers.forEach(l => l.mesh.parent && l.mesh.parent.remove(l.mesh));
  surfaceAnimLayers.length = 0;
}

function _applyZoom(p, mat) {
  const key = planetKey(p);
  loadTexIfNeeded(key).then(tex => {
    if (zoomedPlanet !== p) return;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    mat.map = tex; mat.needsUpdate = true;
  }).catch(() => {});
  const def = PLANET_DEFS[key];
  if (def && def.buildLayers) def.buildLayers(p.mesh, p.r || 1, surfaceAnimLayers);
}

function zoomToPlanet(p) {
  if (zoomedPlanet === p) return;
  _cleanupLayers();
  zoomedPlanet = p;
  p.mesh.getWorldPosition(_worldPos);
  targetCamPos.copy(_worldPos);
  targetDist = (p.r || 6) * zoomDistFactor(planetKey(p));
  prevMat = p.mesh.material;
  const mat = makeZoomMaterial(p, prevMat.map);
  p.mesh.material = mat;
  _applyZoom(p, mat);
  beginFly(1.2);
  openFeaturePanel(p);
  openPanelForZoom(p);
}

function zoomOut() {
  if (!zoomedPlanet) return;
  const p = zoomedPlanet;
  closeFeaturePanel();
  _cleanupLayers();
  if (prevMat) {
    p.mesh.material.dispose();
    p.mesh.material = prevMat;
    prevMat = null;
  }
  zoomedPlanet = null;
  targetDist = 73;
  targetCamPos.set(0, 0, 0);
  beginFly(1.0);
}

// ── Earth ↔ Moon switch (triggered by detail-panel link) ─────────────────────
function switchZoomTarget(target) {
  if (!zoomedPlanet) return;
  _cleanupLayers();
  if (prevMat) {
    zoomedPlanet.mesh.material.dispose();
    zoomedPlanet.mesh.material = prevMat;
    prevMat = null;
  }
  zoomedPlanet = target;
  target.mesh.getWorldPosition(_worldPos);
  targetCamPos.copy(_worldPos);
  targetDist = (target.r || 6) * zoomDistFactor(planetKey(target));
  prevMat = target.mesh.material;
  const mat = makeZoomMaterial(target, prevMat.map);
  target.mesh.material = mat;
  _applyZoom(target, mat);
  beginFly(1.0);
  openFeaturePanel(target);
  openPanelForZoom(target);
}
