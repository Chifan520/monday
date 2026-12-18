// Navigation combinations, dormant rendering and offline failure recovery.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const url=pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href;
const errors=[];
const desktop={width:1440,height:900};

async function open(browser,setup,allowWebGLError=false) {
  const page=await browser.newPage({viewport:desktop,deviceScaleFactor:2,reducedMotion:'reduce'});
  await page.context().setOffline(true);
  page.setDefaultTimeout(18000);
  page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error' && !(allowWebGLError && m.text().includes('WebGL context'))) errors.push(m.text());
  });
  if (setup) await page.addInitScript(setup);
  await page.goto(url);
  return page;
}

async function idle(page) {
  await page.waitForFunction(()=>ready && !fly && !modelRequests.size && !nextFrame && !cameraMoving());
  const result=await page.evaluate(async()=>{
    const before=renderer.info.render.frame, time=elapsed;
    for(let i=0;i<12;i++) await new Promise(requestAnimationFrame);
    return {draws:renderer.info.render.frame-before,paused,still:elapsed===time,scale:travelScale};
  });
  assert.deepEqual(result,{draws:0,paused:true,still:true,scale:1});
}

async function navigation(browser) {
  const page=await open(browser);
  await idle(page);
  const pose=()=>page.evaluate(()=>[targetDist,rotX,rotY]);
  const start=await pose();
  await page.mouse.move(360,165);
  await page.mouse.wheel(0,140);
  await page.waitForFunction(()=>targetDist>startDistance());
  await page.mouse.down();
  await page.mouse.move(403,212,{steps:6});
  await idle(page);
  const held=await pose();
  await page.mouse.up();
  await idle(page);
  const custom=await pose();
  assert.deepEqual(custom,held,'released a stationary pointer');
  assert.ok(custom.every((n,i)=>Math.abs(n-start[i])>.02));
  await page.keyboard.press('6');
  await idle(page);
  await page.mouse.move(720,450);
  await page.mouse.wheel(0,-120);
  await page.waitForFunction(()=>targetDist<closeDistance(zoomedPlanet)-1);
  await idle(page);
  const near=await pose();
  const relative=()=>page.evaluate(()=>[targetDist/closeDistance(zoomedPlanet),home.dist/startDistance()]);
  const ratios=await relative();
  const checkPose=(actual,expected)=>assert.ok(actual.every((x,i)=>Math.abs(x-expected[i])<1e-6),JSON.stringify({actual,expected}));
  await page.setViewportSize({width:1920,height:1080});
  await page.waitForFunction(()=>viewport.x===1920);
  await idle(page);
  checkPose(await relative(),ratios);
  if (await page.evaluate(()=>document.fullscreenEnabled)) {
    await page.locator('#settings').click();
    await page.locator('#fullscreen').click();
    await page.waitForFunction(()=>!!document.fullscreenElement);
    await idle(page);
    checkPose(await relative(),ratios);
    await page.locator('#fullscreen').click();
    await page.waitForFunction(()=>!document.fullscreenElement);
    await page.keyboard.press('Escape');
    await idle(page);
    checkPose(await relative(),ratios);
    console.log('PASS: fullscreen and exit preserved the close-up and map zoom ratios.');
  }
  await page.setViewportSize(desktop);
  await page.waitForFunction(()=>viewport.x===1440);
  await idle(page);
  checkPose(await pose(),near);
  await page.keyboard.press('Escape');
  await idle(page);
  checkPose(await pose(),custom);
  await page.evaluate(()=>resetView());
  await idle(page);
  checkPose(await pose(),start);

  const [x,y]=await page.evaluate(()=>{
    const q=MOON_DATA.parentPlanet.mesh.position.clone().project(camera);
    return [(1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2];
  });
  await page.mouse.click(x,y);
  await page.keyboard.press('3');
  await idle(page);
  await page.goBack();
  await page.waitForFunction(()=>!zoomedPlanet && !fly && inspected?.en==='Earth');
  await page.locator('.p-subtitle-link').click();
  assert.ok(await page.evaluate(()=>!zoomedPlanet && inspected?.en==='Moon' && featurePanel.inert && !location.hash));
  await page.goForward();
  await page.waitForFunction(()=>zoomedPlanet?.en==='Earth');
  await idle(page);
  assert.ok(await page.evaluate(()=>inspected===zoomedPlanet && !featurePanel.inert));
  await page.keyboard.press('h');
  await idle(page);
  await page.keyboard.press('h');
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>!paused && elapsed>.05);
  await page.keyboard.press('Space');
  await idle(page);
  const adaptive=await page.evaluate(()=>{
    velX=.01;
    updateResolution(.04);
    const initial=travelScale;
    for (let i=0;i<4;i++) updateResolution(.04);
    const slow=travelScale;
    for (let i=0;i<11;i++) updateResolution(.01);
    const fast=travelScale;
    velX=0;
    updateResolution(.016);
    return slow>initial && fast<slow && travelScale===1 && !canvas.style.transform;
  });
  assert.ok(adaptive);
  await page.close();
  console.log('PASS: paused WebGL drew 0 frames over 12 callbacks, wake, drag, adaptive DPR, viewport round trip, history and retained links.');
}

async function recovery(browser) {
  const blocked=await open(browser,()=>{
    if (window.name==='webgl-available') return;
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind.includes('webgl') ? null : get.call(this,kind,...args);
    };
  },true);
  await blocked.locator('#notice button').waitFor();
  assert.match(await blocked.locator('#notice').innerText(),/WebGL/);
  await blocked.evaluate(()=>{window.name='webgl-available';});
  await Promise.all([blocked.waitForEvent('load'),blocked.locator('#notice button').click()]);
  await idle(blocked);
  assert.ok(await blocked.evaluate(()=>ready && notice.hidden && bodies.length===10));
  await blocked.close();

  const page=await open(browser,()=>{
    window.Worker=undefined;
    Uint8Array.fromBase64=undefined;
    const failures=new Set(['earth','enceladus','67p']);
    const append=Node.prototype.appendChild;
    Node.prototype.appendChild=function(child) {
      const key=child.src?.match(/\/([^/]+)\.glb\.js$/)?.[1];
      if (failures.delete(key)) {
        queueMicrotask(()=>child.dispatchEvent(new Event('error')));
        return child;
      }
      return append.call(this,child);
    };
  });
  await idle(page);
  for (const key of ['earth','enceladus','67p']) {
    if (key==='earth') await page.keyboard.press('3');
    else await page.evaluate(k=>zoomToPlanet(targetByKey.get(k)),key);
    await page.locator('#notice button').waitFor();
    await idle(page);
    assert.ok(await page.evaluate(k=>{
      const p=zoomedPlanet;
      return p===targetByKey.get(k) && p.model===p.low && p.mesh.visible &&
        p.model.userData.body.visible && notice.textContent.includes('全景模型') &&
        (!p.anchor || p.model.userData.body.material.uniforms.albedo.value.image.width===1024);
    },key));
    await page.locator('#notice button').click();
    await page.waitForFunction(()=>zoomedPlanet.model!==zoomedPlanet.low && notice.hidden);
    await idle(page);
  }
  await page.close();
  console.log('PASS: unavailable WebGL, missing local HD package, retry, worker-free and atob fallback.');
}

async function streaming(browser) {
  const page=await open(browser);
  await idle(page);
  let workers=0;
  const requests=[];
  page.on('worker',()=>workers++);
  page.on('request',r=>{if (r.url().endsWith('.glb.js')) requests.push(path.basename(r.url()));});
  const uploads=await page.evaluate(async()=>{
    const frames=[];
    const initTexture=renderer.initTexture.bind(renderer);
    renderer.initTexture=texture=>{
      frames.push(document.timeline.currentTime);
      initTexture(texture);
    };
    // Only the last selection in a single turn should touch a GLB file.
    for (const i of [4,1,5,4,3]) zoomToPlanet(bodies[i]);
    await modelRequests.get('earth');
    renderer.initTexture=initTexture;
    return frames;
  });
  await idle(page);
  assert.deepEqual(requests,['earth.glb.js']);
  assert.equal(workers,1);
  assert.ok(uploads.length>=5 && new Set(uploads).size===uploads.length,JSON.stringify(uploads));
  assert.ok(await page.evaluate(()=>detailModels.size===1 && zoomedPlanet.model.userData.body.name==='earth'));
  const lose=await page.evaluate(()=>{
    const ext=renderer.getContext().getExtension('WEBGL_lose_context');
    if (!ext) return false;
    canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),150),{once:true});
    ext.loseContext();
    return true;
  });
  if (lose) {
    await page.waitForFunction(()=>contextLost && !notice.hidden);
    await page.waitForFunction(()=>!contextLost && notice.hidden && !nextFrame);
    await idle(page);
    assert.ok(await page.evaluate(()=>zoomedPlanet.en==='Earth' && renderer.info.render.calls>0 &&
      renderer.getContext().getError()===0));
  }
  await page.close();
  console.log('PASS: coalesced selections, offline worker,',uploads.length,'uploads in distinct frames. Context restore:',lose?'passed':'unavailable');
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    await navigation(browser);
    await recovery(browser);
    await streaming(browser);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error,errors);process.exitCode=1});
