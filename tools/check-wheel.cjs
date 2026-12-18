// Drive the real desktop wheel listener, including the point where the side
// panels cover the original mouse position. No direct calls to zoomToPlanet.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

async function check(browser) {
  const page=await browser.newPage({
    viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'no-preference'
  });
  const errors=[], loads=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
  page.on('request',r=>{
    if (/^https?:/.test(r.url())) errors.push(r.url());
    if (r.url().endsWith('.glb.js')) loads.push(path.basename(r.url()));
  });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href);
  await page.waitForFunction(()=>ready && !fly);
  await page.evaluate(()=>document.getElementById('play').click());
  const pose=()=>page.evaluate(()=>[camDist,targetDist,rotX,rotY,camera.fov,...camera.matrixWorld.toArray()]);
  const start=await pose();
  async function point(key,ring=false) {
    const coords=await page.evaluate(({key,ring})=>{
      const p=bodies.find(b=>planetKey(b)===key);
      const c=p.mesh.getWorldPosition(new THREE.Vector3()).project(camera);
      const x=(1+c.x)*innerWidth/2,y=(1-c.y)*innerHeight/2;
      if (!ring) return getRayHit(x,y)===p ? [x,y] : null;
      // Pick an actual ring triangle beyond the planet's limb.
      const rings=p.model.getObjectByName('rings_low');
      for (let dx=95;dx>45;dx-=3) for (let dy=-45;dy<=45;dy+=3) {
        if (!getRayHit(x+dx,y+dy) && raycaster.intersectObject(rings,false).length)
          return [x+dx,y+dy];
      }
    },{key,ring});
    assert.ok(coords,'Missing visible target '+key);
    await page.mouse.move(...coords);
    return coords;
  }
  async function wheel(delta,count=1) {
    for (let i=0;i<count;i++) await page.mouse.wheel(0,delta);
  }
  async function portraitReady(key) {
    await page.waitForFunction(key=>!fly && !modelRequests.size && zoomedPlanet &&
      zoomedPlanet.model.userData.body.name===key && zoomedPlanet.model.userData.detail.value===1 &&
      !featurePanel.inert && !panel.inert,key);
    assert.ok(await page.evaluate(()=>detailModels.size<=3 &&
      camDist===closeDistance(zoomedPlanet) && Math.abs(zoomedPlanet.mesh.scale.x-1)<1e-9));
  }
  async function mapReady(archive=false) {
    await page.waitForFunction(()=>!zoomedPlanet && !departing && !fly && !modelRequests.size &&
      bodies.every(p=>p.model===p.low) && featurePanel.inert);
    assert.deepEqual(await pose(),start);
    assert.deepEqual(await page.evaluate(()=>[!panel.inert,SUN_DATA.mesh.scale.x]),[archive,.655]);
  }
  await point('sun');
  await wheel(-12);
  await page.waitForFunction(()=>targetDist<startDistance());
  assert.deepEqual(loads,['overview.glb.js']);
  assert.ok(await page.evaluate(()=>!zoomedPlanet && !fly));
  // Separate notches can arrive after the gesture accumulator expires.
  // Let the initial zoom settle, then continue over the same body.
  await page.waitForFunction(()=>Math.abs(camDist-targetDist)<.01);
  await wheel(-100,2);
  await portraitReady('sun');
  await wheel(100);
  await mapReady();

  await page.mouse.move(310,206);
  await wheel(-120,6);
  await portraitReady('sun');
  await wheel(100);
  await mapReady();
  await point('sun');
  await wheel(-260);
  await page.waitForFunction(()=>!!fly && portrait>.15);
  await wheel(100);
  await mapReady();

  // Turn around twice before landing. The original map pose must survive.
  await point('sun');
  await wheel(-220);
  await page.waitForFunction(()=>!!fly && portrait>.45);
  await wheel(120);
  await page.waitForFunction(()=>!!departing && portrait<.32);
  await wheel(-120);
  await portraitReady('sun');
  await wheel(120);
  await mapReady();

  for (const name of ['earth','saturn','mercury','venus','mars','jupiter','uranus','neptune','moon','rings']) {
    const key=name==='rings' ? 'saturn' : name;
    const coords=await point(key,name==='rings');
    await wheel(-100);
    await portraitReady(key);
    if (name==='saturn') {
      // The right panel has slid underneath the mouse. Make it scrollable
      // and verify that native reading takes priority over returning.
      assert.ok(await page.evaluate(([x,y])=>{
        panelBody.style.maxHeight='300px';
        return panelBody.contains(document.elementFromPoint(x,y)) &&
          panelBody.scrollHeight>panelBody.clientHeight;
      },coords));
      await wheel(100);
      await page.waitForFunction(()=>panelBody.scrollTop>0);
      assert.ok(await page.evaluate(()=>!fly && !!zoomedPlanet));
      await page.evaluate(()=>{panelBody.style.maxHeight='';});
      // The same pointer must also zoom in once the archive no longer scrolls.
      await wheel(-120);
      await page.waitForFunction(()=>targetDist<closeDistance(zoomedPlanet)-1);
      await page.mouse.move(720,450);
      await wheel(-120,4);
      await page.waitForFunction(()=>zoomedPlanet?.en==='Saturn' && targetDist<closeDistance(zoomedPlanet)-1 && Math.abs(camDist-targetDist)<.2);
      await wheel(120,8);
      await page.waitForFunction(()=>zoomedPlanet?.en==='Saturn' && !fly && Math.abs(targetDist-closeDistance(zoomedPlanet))<1e-6);
      await page.waitForTimeout(260);
      await page.mouse.move(...coords);
    }
    await wheel(100);
    await mapReady();
  }
  await page.mouse.click(...await point('earth'));
  await page.waitForFunction(()=>!panel.inert);
  await wheel(-100);
  await portraitReady('earth');
  await wheel(100);
  await mapReady(true);
  await page.keyboard.press('Escape');

  await page.emulateMedia({reducedMotion:'reduce'});
  await point('sun');
  await wheel(-9,26);
  await portraitReady('sun');
  await wheel(7,14);
  await mapReady();
  assert.deepEqual(errors,[]);
  console.log('PASS: wheel to all ten bodies and rings, map zoom, reverse mid-flight, '+
    'exact return, archive, small deltas, reduced motion, cache and offline loading.');
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try { await check(browser); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
