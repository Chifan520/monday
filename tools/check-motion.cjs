// Confirm shader and vertex motion without moving the camera, the light rig
// or even the rotation axes. Separately exercise the real pause/resume path.
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');

async function run(browser) {
  const page=await browser.newPage({
    viewport:{width:960,height:640}, deviceScaleFactor:1, reducedMotion:'reduce'
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href);
  await page.waitForFunction(()=>ready && !fly);
  assert.ok(await page.evaluate(()=>paused && !detailModels.size));
  const subjects=await page.evaluate(()=>bodies.map(planetKey));
  assert.equal(subjects.length,10);
  for (const key of subjects) {
    await page.evaluate(name=>zoomToPlanet(bodies.find(p=>planetKey(p)===name),true),key);
    await page.waitForFunction(name=>!fly && !modelRequests.size &&
      zoomedPlanet.model.userData.body.name===name,key);
    const sample=await page.evaluate(()=>{
      const gl=renderer.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
      function capture(t) {
        SolarMaterials.time.value=t;
        renderer.render(scene,camera);
        const bytes=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        return bytes;
      }
      const view=camera.matrixWorld.clone();
      const projection=camera.projectionMatrix.clone();
      const axis=zoomedPlanet.axis.matrixWorld.clone();
      const a=capture(0),b=capture(1.3),c=capture(0);
      let changes=0,unstable=0;
      for (let i=0;i<a.length;i+=4) {
        if (Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>6) changes++;
        if (a[i]!==c[i] || a[i+1]!==c[i+1] || a[i+2]!==c[i+2]) unstable++;
      }
      return {changes,unstable,glError:gl.getError(),fixed:view.equals(camera.matrixWorld) &&
        projection.equals(camera.projectionMatrix) && axis.equals(zoomedPlanet.axis.matrixWorld)};
    });
    console.log(key,sample.changes,'pixels changed at fixed pose');
    assert.deepEqual(errors,[]);
    assert.equal(sample.glError,0);
    assert.ok(sample.fixed && sample.changes>100 && !sample.unstable,JSON.stringify(sample));
  }

  const playback=await page.evaluate(async()=>{
    const frames=async n=>{while(n--)await new Promise(requestAnimationFrame);};
    const dist=camDist, button=document.getElementById('play');
    button.click();
    await frames(6);
    button.click();
    const frozen=SolarMaterials.time.value, angle=zoomedPlanet.axis.rotation.y;
    await frames(5);
    return {advanced:frozen>0,paused:paused && frozen===SolarMaterials.time.value &&
      angle===zoomedPlanet.axis.rotation.y,steady:Math.abs(camDist-dist)<1e-6 && !fly};
  });
  assert.deepEqual(playback,{advanced:true,paused:true,steady:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: 10 moving close-ups, fixed camera and axes, repeatable frames, pause/resume, offline.');
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
