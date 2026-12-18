// One pending frame at most. A still, paused view has no animation callback.
let nextFrame=0, lastFrame=null, contextLost=false;
function requestScene() {
  if (ready && !nextFrame && !contextLost && !document.hidden) {
    nextFrame=requestAnimationFrame(renderFrame);
  }
}
function renderFrame(now) {
  nextFrame=0;
  if (!ready || contextLost || document.hidden) return;
  const dt=lastFrame===null ? 0 : Math.max(0,Math.min((now-lastFrame)/1000,.1));
  lastFrame=now;
  animate(now,dt);
  const model=zoomedPlanet?.model;
  const blending=model && model!==zoomedPlanet.low && model.userData.detail.value<1;
  if (!paused || fly || blending || cameraMoving()) requestScene();
  else lastFrame=null;
}
function cameraMoving(epsilon=1e-6) {
  if (Math.abs(camDist-targetDist)>epsilon) return true;
  // Sample consecutive frames during a paused drag, then return to full
  // quality even if the user holds the button down without moving.
  if (dragging) return lastFrame!==null && lastFrame-lastDrag<dragGraceMs;
  return Math.abs(velX)+Math.abs(velY)>epsilon;
}

// Change only the 3D sample density during motion. Long and short frame
// streaks use different thresholds to avoid alternating quality every frame.
let travelScale=1, movingDpr=1, slowFrames=0, fastFrames=0;
// Framebuffer pixels per CSS pixel, including the temporary canvas stretch.
const renderDensity={value:1};
function updateResolution(dt) {
  const dpr=renderer.getPixelRatio();
  const moving=!!fly || cameraMoving(.0001);
  if (moving) {
    slowFrames=dt>.028 ? slowFrames+1 : 0;
    fastFrames=dt>0 && dt<.018 ? fastFrames+1 : 0;
    if (slowFrames>=4) {
      movingDpr=Math.max(.8,movingDpr-.2);
      slowFrames=0;
    } else if (fastFrames>=10) {
      movingDpr=Math.min(1.25,movingDpr+.2);
      fastFrames=0;
    }
  } else {
    movingDpr=1;
    slowFrames=fastFrames=0;
  }
  const scale=moving ? Math.max(1,dpr/movingDpr) : 1;
  if (scale===travelScale) return;
  travelScale=scale;
  renderDensity.value=dpr/scale;
  renderer.setViewport(0,0,innerWidth/scale,innerHeight/scale);
  canvas.style.transformOrigin='left bottom';
  canvas.style.transform=scale===1 ? '' : 'scale('+scale+')';
}

function resizeAll() {
  if (!innerWidth || !innerHeight) return;
  const scale=Math.min(devicePixelRatio,1.75);
  resizeView(viewport.x,viewport.y);
  viewport.set(innerWidth,innerHeight);
  renderer.setPixelRatio(scale);
  renderer.setSize(innerWidth,innerHeight);
  travelScale=0;
  updateResolution(0);
  labelCanvas.width=Math.round(innerWidth*scale);
  labelCanvas.height=Math.round(innerHeight*scale);
  lctx.setTransform(scale,0,0,scale,0,0);
  requestScene();
}

function bindRenderer() {
  resizeAll();
  window.addEventListener('resize',resizeAll);
  document.addEventListener('visibilitychange',()=>{
    lastFrame=null;
    requestScene();
  });
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    contextLost=true;
    lastFrame=null;
    setNotice('图形连接中断，正在等待恢复。',()=>location.reload());
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false;
    setNotice('');
    resizeAll();
  });
}
