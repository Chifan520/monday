// Confirm shader and vertex motion without moving the camera, the light rig
// or even the rotation axes. Separately exercise the real pause/resume path.
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');

// Executed in the page. Change only the shared shader time, so orbital motion,
// axial spin and moving labels cannot produce a false positive.
function measureMotion() {
  const gl=renderer.getContext(), w=gl.drawingBufferWidth, h=gl.drawingBufferHeight;
  const targets=zoomedPlanet ? [zoomedPlanet] : bodies;
  const matrices=[camera.matrixWorld,camera.projectionMatrix,...targets.map(p=>p.axis.matrixWorld)];
  const fixed=matrices.map(m=>m.clone());
  function capture(t) {
    SolarMaterials.time.value=t;
    renderer.render(scene,camera);
    const bytes=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
    return bytes;
  }
  const a=capture(0),b=capture(1.3),c=capture(0);
  // A thin orbit line or a point star has its own alpha edge. Isolate the
  // complete solar group (including the glow sprite) for the fade check.
  let solar=a;
  if (targets.includes(SUN_DATA)) {
    const background=scene.children.filter(child=>child.visible && child!==SUN_DATA.mesh);
    try {
      for (const child of background) child.visible=false;
      solar=capture(0);
    } finally {
      for (const child of background) child.visible=true;
    }
  }
  SolarMaterials.time.value=elapsed;
  const changed=new Uint8Array(w*h);
  let changes=0, unstable=0;
  for (let i=0;i<a.length;i+=4) {
    if (Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))>6) {
      changes++;
      changed[i/4]=1;
    }
    if (a[i]!==c[i] || a[i+1]!==c[i+1] || a[i+2]!==c[i+2] || a[i+3]!==c[i+3]) unstable++;
  }

  const regions={};
  let edge;
  for (const p of targets) {
    const center=p.mesh.getWorldPosition(new THREE.Vector3());
    const z=center.clone().applyMatrix4(camera.matrixWorldInverse).z;
    const ndc=center.project(camera);
    const x=(1+ndc.x)*w/2, y=(1+ndc.y)*h/2;
    const focal=camera.projectionMatrix.elements[5]*h/2;
    // The solar mesh, corona and picking silhouette share the same map scale.
    const worldRadius=p.r*p.mesh.scale.x;
    const radius=focal*worldRadius/Math.sqrt(z*z-worldRadius*worldRadius);
    function region(name,inner,outer) {
      const r=outer*radius;
      let n=0,total=0;
      for(let j=Math.max(0,Math.floor(y-r));j<Math.min(y+r,h);j++){
        for(let i=Math.max(0,Math.floor(x-r));i<Math.min(x+r,w);i++){
          const d=(i+.5-x)**2+(j+.5-y)**2;
          if(d>r*r || d<(inner*radius)**2) continue;
          n+=changed[j*w+i];
          total++;
        }
      }
      regions[name]={n,total};
    }
    const key=planetKey(p);
    region(key,0,.92);
    if (key==='saturn') region('rings',1.25,2.25);
    if (key!=='sun') continue;
    region('corona',1.02,1.22);

    // A transparent canvas may look correct against black while still being
    // opaque at the shell boundary. Sample raw alpha across that boundary.
    // Use the 75th percentile to ignore isolated prominence tips.
    const steps=[], opacity=[];
    for (let k=0;k<32;k++) {
      const angle=k*Math.PI/16;
      let previous,step=0;
      for(let d=Math.floor(radius*1.20);d<=radius*1.39;d++){
        const i=Math.floor(x+d*Math.cos(angle)), j=Math.floor(y+d*Math.sin(angle));
        const alpha=solar[(j*w+i)*4+3];
        if(previous!==undefined) step=Math.max(step,Math.abs(alpha-previous));
        previous=alpha;
      }
      steps.push(step);
      opacity.push(previous);
    }
    const p75=values=>values.sort((a,b)=>a-b)[23];
    edge={step:p75(steps),outer:p75(opacity)};
  }
  return {changes,unstable,regions,edge,glError:gl.getError(),
    fixed:matrices.every((m,i)=>fixed[i].equals(m))};
}

async function checkFrame(page,key) {
  const sample=await page.evaluate(measureMotion);
  assert.equal(sample.glError,0);
  assert.ok(sample.fixed && sample.changes>100 && !sample.unstable,JSON.stringify(sample));
  for(const [name,{n,total}] of Object.entries(sample.regions)){
    assert.ok(n>=Math.max(4,.005*total),key+' '+name+' changed only '+n+' of '+total);
  }
  if (sample.edge) {
    assert.ok(sample.edge.step<24 && sample.edge.outer<110,JSON.stringify(sample.edge));
    console.log(key,'corona alpha',sample.edge);
  }
  console.log(key,'changed pixels',Object.entries(sample.regions).map(([name,r])=>name+' '+r.n).join(', '));
}

async function checkPlayback(page) {
  const playback=await page.evaluate(async()=>{
    const frames=async n=>{while(n--)await new Promise(requestAnimationFrame);};
    const dist=camDist, button=document.getElementById('play');
    const target=zoomedPlanet || SUN_DATA;
    const start=SolarMaterials.time.value, initial=target.axis.rotation.y;
    button.click();
    await frames(6);
    button.click();
    const frozen=SolarMaterials.time.value, angle=target.axis.rotation.y;
    await frames(5);
    return {advanced:frozen>start && angle!==initial,
      paused:paused && frozen===SolarMaterials.time.value && angle===target.axis.rotation.y,
      steady:Math.abs(camDist-dist)<1e-6 && !fly};
  });
  assert.deepEqual(playback,{advanced:true,paused:true,steady:true});
}

async function run(browser) {
  const page=await browser.newPage({
    viewport:{width:1440,height:900}, deviceScaleFactor:1, reducedMotion:'reduce'
  });
  const errors=[],loads=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{
    if (/^https?:/.test(r.url())) errors.push(r.url());
    if (r.url().endsWith('.glb.js')) loads.push(path.basename(r.url()));
  });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href);
  await page.waitForFunction(()=>ready && !fly);
  assert.ok(await page.evaluate(()=>paused && !detailModels.size));
  const subjects=await page.evaluate(()=>bodies.map(planetKey));
  assert.equal(subjects.length,10);
  assert.deepEqual(await page.evaluate(()=>[camDist,rotX,rotY,camera.fov]),[98.125,.375,0,45]);
  assert.equal(await page.evaluate(()=>SUN_DATA.mesh.scale.x),.655);
  await checkFrame(page,'overview');
  await checkPlayback(page);
  assert.deepEqual(loads,['overview.glb.js']);
  assert.deepEqual(errors,[]);

  await page.setViewportSize({width:960,height:640});
  await page.waitForFunction(()=>canvas.width===960 && Math.abs(camDist-startDistance())<1e-6);
  for (const key of subjects) {
    await page.evaluate(name=>zoomToPlanet(bodies.find(p=>planetKey(p)===name),true),key);
    await page.waitForFunction(name=>!fly && !modelRequests.size &&
      zoomedPlanet.model.userData.body.name===name,key);
    await checkFrame(page,key);
    assert.deepEqual(errors,[]);
  }
  await checkPlayback(page);
  await page.evaluate(()=>zoomOut());
  await page.waitForFunction(()=>!fly && !zoomedPlanet && bodies.every(p=>p.model===p.low));
  await checkFrame(page,'overview after cache eviction');
  assert.deepEqual(errors,[]);
  console.log('PASS: both resolutions, solar fade, fixed camera and axes, repeatable frames, pause/resume, offline.');
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
