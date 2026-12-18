// Exercise the real offline renderer at fixed phases. SHOTS is optional and
// never used as input. No view matrices, production clocks or meshes are mocked.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const url=pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href;
const dir=process.env.SHOTS;
const errors=[];

async function settled(page) {
  await page.waitForFunction(()=>ready && paused && !fly && !modelRequests.size && !nextFrame && !cameraMoving());
}

async function shot(page,name) {
  if (!dir) return;
  mkdirSync(dir,{recursive:true});
  await page.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
}

async function picking(page) {
  for(const [width,height] of [[960,640],[1024,768],[1280,720],[1440,900],[1920,1080],[2560,1080]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>viewport.x===w,width);
    await settled(page);
    const result=await page.evaluate(()=>{
      const project=point=>{
        const q=point.clone().project(camera);
        return [(q.x+1)*innerWidth/2,(1-q.y)*innerHeight/2];
      };
      const hits=bodies.filter(p=>{
        const [x,y]=project(p.mesh.position);
        return x>0 && x<innerWidth && y>0 && y<innerHeight &&
          document.elementFromPoint(x,y)===canvas && getRayHit(x,y,true)===p;
      });
      // Use the real ray/ellipse/ring selection at later phases, including
      // the original near-conjunction of Jupiter and Mars at two minutes.
      for(let i=0;i<=120;i++) {
        for (const p of planetMeshes) Orbits.place(p.path,p.path.start+i*p.path.rate,p.mesh.position);
        for (const m of satellites) {
          m.angle=m.start-i*m.speed;
          placeSatellite(m,0);
        }
        scene.updateMatrixWorld(true);
        for(const p of planetMeshes) {
          const [x,y]=project(p.mesh.position);
          const target=getRayHit(x,y,true);
          if (p===MOON_DATA.parentPlanet && target===MOON_DATA) continue;
          if (target!==p) throw Error(p.en+' hidden by '+target?.en+' at '+i+' s');
        }
      }
      for(const p of planetMeshes) Orbits.place(p.path,p.mean,p.mesh.position);
      for(const m of satellites) m.angle=m.start;
      advanceSatellites(0);
      scene.updateMatrixWorld(true);
      const saturn=planetMeshes.find(p=>p.en==='Saturn');
      const rings=saturn.model.getObjectByName('rings_low');
      const bands=[.15,.48,.694,.82,.937,.96,.998].map(u=>{
        const v=new THREE.Vector3(1.17+1.2*u,0,0).applyMatrix4(saturn.axis.matrixWorld);
        const [x,y]=project(v);
        const hit=getRayHit(x,y,true)===saturn;
        const triangle=raycaster.intersectObject(rings,false).length>0;
        return [hit,triangle];
      });
      // At the pole an oblate globe has a smaller silhouette than a sphere.
      // Cross-check the analytic boundary against actual mesh triangles.
      const [x,y]=project(saturn.mesh.position);
      let polarMisses=0,consistent=0;
      const outer=new THREE.Sphere(saturn.mesh.position,saturn.r);
      const size=innerHeight*saturn.r/(-saturn.mesh.position.clone().applyMatrix4(camera.matrixWorldInverse).z);
      for(let i=0;i<48;i++) {
        const a=TAU*i/48;
        for(let k=0;k<24;k++) {
          const d=size*(1+k*.013);
          const hit=getRayHit(x+d*Math.cos(a),y+d*Math.sin(a))===saturn;
          const tri=raycaster.intersectObject(saturn.model.userData.body,false).length>0;
          if(!hit && !tri && raycaster.ray.intersectsSphere(outer)) polarMisses++;
          if(hit===tri) consistent++;
        }
      }
      return {keys:hits.map(planetKey),bands,polarMisses,agreement:consistent/(48*24)};
    });
    assert.equal(result.keys.length,10,JSON.stringify({width,result}));
    assert.deepEqual(result.bands,[true,true,false,true,false,true,false].map(x=>[x,x]));
    assert.ok(result.polarMisses>0 && result.agreement>.975,JSON.stringify(result));
  }
  console.log('PASS: opening targets, 121 phases, four Saturn bands, gaps and oblate silhouette at six desktop sizes.');
}

function checkMotion() {
  const moon=satellites.find(m=>m.lunar);
  const opening=new THREE.Vector3(3.92*Math.cos(.53),.23*Math.sin(.53),3.92*Math.sin(.53));
  if (opening.add(moon.parent.mesh.position).distanceTo(moon.mesh.position)>1e-9)
    throw Error('Lunar opening position moved');
  const axis=new THREE.Vector3(),toParent=new THREE.Vector3();
  let minDot=1;
  for (const amount of [0,.5,1]) for(let i=0;i<128;i++) {
    moon.angle=TAU*i/128;
    placeSatellite(moon,amount);
    axis.set(0,0,1).applyQuaternion(MOON_DATA.axis.quaternion);
    toParent.copy(moon.parent.mesh.position).sub(moon.mesh.position).normalize();
    minDot=Math.min(minDot,axis.dot(toParent));
  }
  moon.angle=moon.start;
  placeSatellite(moon,0);
  const textures=satellites.filter(m=>!m.lunar).map(m=>{
    const {albedo,tile}=m.mesh.material.uniforms;
    const image=albedo.value.image, {x,y}=tile.value;
    const cell=document.createElement('canvas');
    cell.width=248; cell.height=120;
    const ctx=cell.getContext('2d');
    ctx.drawImage(image,x*256+4,y*128+4,248,120,0,0,248,120);
    const pixels=ctx.getImageData(0,0,248,120).data;
    const levels=new Set();
    let hash=0;
    for (let i=0;i<pixels.length;i+=4) {
      levels.add(pixels[i]);
      hash=Math.imul(hash,31)+pixels[i]+pixels[i+1]*256+pixels[i+2]*65536;
    }
    return {key:m.key,levels:levels.size,hash};
  });
  const tails=COMETS.map(c=>{
    const u=c.tail.material.uniforms;
    let last=Infinity;
    const values=[];
    for(let i=0;i<=64;i++) {
      c.phase=Math.PI*i/64;
      updateComet(c,0);
      const activity=u.activity.value;
      if (c.tail.visible!==(activity>0) || c.tail.position.distanceToSquared(c.head.position)>1e-10 ||
          c.tail.scale.x<u.tailLen.value+1.39 || activity>last+1e-8 || u.antiSun.value.dot(c.head.position.clone().normalize())<.999999 ||
          Math.abs(u.lag.value.dot(u.antiSun.value))>1e-6 ||
          u.headPos.value.distanceTo(c.head.position)>1e-8) throw Error('Comet direction or activity');
      last=activity;
      values.push(activity);
    }
    c.phase=c.start;
    updateComet(c,0);
    return [values[0],values.at(-1)];
  });
  return {minDot,textures,tails};
}

// Advance the page to the same positions that its orbit equations produce
// during playback. Only used by the optional manual-review screenshots.
function mapAt(seconds) {
  for (const p of planetMeshes) p.mean=p.path.start+seconds*p.path.rate;
  for (const p of bodies) if(p!==MOON_DATA) p.axis.rotation.y=seconds*.08*(p.spin || 1);
  for (const m of satellites) m.angle=m.start-seconds*m.speed;
  for (const c of COMETS) {
    c.phase=c.start;
    for(let i=0;i<seconds*60;i++) updateComet(c,1);
    updateComet(c,0);
  }
  elapsed=seconds;
  animate(performance.now(),0);
}

// Test light travelling in both directions. Leave the geometry, materials,
// camera and time fixed; remove a single blocker and measure the pixels lit up.
function shadowPixels(reverse) {
  const p=zoomedPlanet;
  const m=satellites.find(m=>m.parent===p);
  const model=p.model.userData;
  const b=reverse ? m.eclipse.blockers.value[0] : model.eclipse.blockers.value[m.index];
  const light=model.eclipse.illumination.value;
  let best=-Infinity,phase;
  for(let i=0;i<720;i++) {
    m.angle=i*TAU/720;
    placeSatellite(m,1);
    showSatellites();
    if(b.w<=0) continue;
    const delta=m.mesh.position.clone().sub(p.mesh.position)
      .applyMatrix3(new THREE.Matrix3().setFromMatrix4(camera.matrixWorldInverse)).divideScalar(p.r);
    const perp=delta.clone().addScaledVector(light,-delta.dot(light));
    const r=perp.length();
    if(r>=.96) continue;
    const point=perp.addScaledVector(light,Math.sqrt(1-r*r));
    const score=reverse ? Math.hypot(delta.x,delta.y)+.1*delta.z-.5*r :
      point.z+.6*Math.sqrt(1-r*r);
    if(score>best) {best=score;phase=m.angle;}
  }
  if (phase===undefined) throw Error(p.en+' no eclipse at any phase');
  m.angle=phase;
  placeSatellite(m,1);
  showSatellites();
  const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  function pixels() {
    renderer.render(scene,camera);
    const out=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);
    return out;
  }
  const radius=b.w,a=pixels();
  b.w=0;
  // Instanced moons read a snapshot of each blocker, not a live uniform.
  // Resubmit the attributes on both changes without recomputing shadows.
  SatelliteMaps.update();
  const lit=pixels();
  b.w=radius;
  SatelliteMaps.update();
  renderer.render(scene,camera);
  let darker=0,brighter=0;
  for(let i=0;i<a.length;i+=4) {
    const d=lit[i]+lit[i+1]+lit[i+2]-a[i]-a[i+1]-a[i+2];
    if (d>20) darker++;
    if (d< -20) brighter++;
  }
  return {phase,darker,brighter,radius,gl:gl.getError()};
}

// A few large square sprites can escape the full-screen difference budget.
// Look straight at a real belt particle and sample its footprint in isolation.
function beltPixels() {
  const isolated=new THREE.Scene(), view=camera.clone();
  const dust=system.children.find(node=>node.isPoints).clone();
  isolated.add(dust);
  const geo=dust.geometry, point=new THREE.Vector3().fromBufferAttribute(geo.attributes.position,0);
  const gl=renderer.getContext(), pixels=new Uint8Array(16*16*4);
  renderer.render(isolated,camera);
  const {calls,points}=renderer.info.render;
  function sample(depth) {
    view.position.copy(point);
    view.position.z+=depth;
    view.lookAt(point);
    renderer.render(isolated,view);
    gl.readPixels(gl.drawingBufferWidth/2-8,gl.drawingBufferHeight/2-8,16,16,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let radius=0,peak=0,light=0;
    for(let i=0;i<256;i++) {
      const red=pixels[i*4];
      if (!red) continue;
      radius=Math.max(radius,Math.abs(i%16-7.5),Math.abs(Math.floor(i/16)-7.5));
      peak=Math.max(peak,red);
      light+=red;
    }
    return {radius,peak,light};
  }
  try {
    geo.setDrawRange(0,1);
    const far=sample(64), near=sample(8), close=sample(4.5), inside=sample(1);
    fadeSystem(.5);
    return {calls,points,far,near,close,inside,transition:sample(8)};
  } finally {
    geo.setDrawRange(0,Infinity);
    fadeSystem(1);
    renderer.render(scene,camera);
  }
}

// Render each of the two ribbons alone. This also catches equal-looking
// tails when the vertex attribute for the second ribbon is lost.
function cometPixels() {
  const c=COMETS[0], geo=c.tail.geometry;
  const count=geo.index.count/2;
  const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  const out=new Uint8Array(w*h*4);
  const isolated=new THREE.Scene();
  const mesh=c.tail.clone();
  isolated.add(mesh);
  const colours=[];
  try {
    for (let i=0;i<2;i++) {
      geo.setDrawRange(i*count,count);
      renderer.render(isolated,camera);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,out);
      let red=0,blue=0;
      for(let j=0;j<out.length;j+=4) {red+=out[j];blue+=out[j+2];}
      colours.push([red,blue]);
    }
  } finally {
    geo.setDrawRange(0,Infinity);
    renderer.render(scene,camera);
  }
  return colours;
}

function ringShadowPixels() {
  const p=zoomedPlanet, body=p.model.userData.body, map=body.material.uniforms.ringMap;
  const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  const empty=new THREE.DataTexture(new Uint8Array(4),1,1);
  empty.needsUpdate=true;
  const saved=map.value, pitch=rotX, yaw=rotY;
  function capture(texture) {
    map.value=texture;
    renderer.render(scene,camera);
    const rgba=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return rgba;
  }
  const checks=[];
  try {
    for(const [x,y] of [[-.38,Math.PI/4],[-.68,Math.PI],[-1.06,Math.PI]]) {
      rotX=x;rotY=y;
      animate(performance.now(),0);
      const lit=capture(empty), shadow=capture(saved);
      const pole=new THREE.Vector3(0,1,0).transformDirection(body.modelViewMatrix);
      const light=p.model.userData.eclipse.illumination.value;
      const sy=pole.dot(light);
      let darkened=0, correct=0, checked=0;
      for(let i=0;i<lit.length;i+=4) {
        if (lit[i]-shadow[i]<5) continue;
        // At high latitudes only a sliver of the shaded hemisphere is visible.
        if (++darkened>96 && darkened%37) continue;
        const uv=new THREE.Vector2(((i/4)%w+.5)*2/w-1,(Math.floor(i/4/w)+.5)*2/h-1);
        raycaster.setFromCamera(uv,camera);
        const hit=raycaster.intersectObject(body,false)[0];
        if (!hit) continue;
        // Tracing a ray to the light can only cross the rings from the
        // opposite side of the equatorial plane.
        if(body.worldToLocal(hit.point).y*sy<0) correct++;
        checked++;
      }
      checks.push({sy,darkened,correct,checked});
    }
  } finally {
    map.value=saved;
    empty.dispose();
    rotX=pitch;rotY=yaw;
    animate(performance.now(),0);
  }
  return checks;
}

async function run(browser) {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await page.context().setOffline(true);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
  await page.goto(url);
  await settled(page);
  await picking(page);
  const {minDot,textures,tails}=await page.evaluate(checkMotion);
  assert.ok(minDot>1-1e-10);
  assert.ok(tails.length===3 && tails.every(([near,far])=>near>.6 && far===0));
  assert.equal(textures.length,12);
  assert.equal(new Set(textures.map(t=>t.hash)).size,12);
  assert.ok(textures.every(t=>t.levels>20),JSON.stringify(textures));
  console.log('PASS: locked lunar meridian at 384 poses, twelve unique textures and three anti-solar tails.');
  await page.setViewportSize({width:1280,height:720});
  await page.waitForFunction(()=>viewport.x===1280);
  await settled(page);
  const dust=await page.evaluate(beltPixels);
  console.log('Belt dust',dust);
  assert.equal(dust.calls,1);
  assert.equal(dust.points,2200);
  assert.ok(dust.far.light>0 && dust.far.radius<dust.near.radius && dust.near.radius<=2.5);
  // A solid square of the same span would have uniform brightness.
  assert.ok(dust.near.light<dust.near.peak*(dust.near.radius*2+1)**2*.85);
  assert.equal(dust.inside.light,0);
  for (const sample of [dust.close,dust.transition])
    assert.ok(Math.abs(sample.light/dust.near.light-.5)<.08);
  const [[ionRed,ionBlue],[dustRed,dustBlue]]=await page.evaluate(cometPixels);
  assert.ok(ionBlue>ionRed*1.6 && dustRed>dustBlue*1.4 && dustBlue>0);
  if (dir) for(const seconds of [0,30,75,120,180,240,0]){
    await page.evaluate(mapAt,seconds);
    await shot(page,'map-'+seconds);
  }
  for(const [key,name] of [['3','earth'],['5','jupiter']]) {
    await page.keyboard.press(key);
    await settled(page);
    assert.ok(await page.evaluate(()=>zoomedPlanet.model!==zoomedPlanet.low));
    await shot(page,name+'-start');
    for(const reverse of [false,true]) {
      const result=await page.evaluate(shadowPixels,reverse);
      console.log(name,reverse?'eclipsed moon':'shadow on planet',result);
      await shot(page,name+(reverse?'-eclipse':'-shadow'));
      assert.ok(result.radius>0 && !result.gl && !result.brighter && result.darker>20);
    }
  }
  await page.keyboard.press('6');
  await settled(page);
  const sides=await page.evaluate(ringShadowPixels);
  console.log('Ring shadows',sides);
  assert.ok(sides[0].sy*sides[1].sy<0 && sides.every(s=>s.checked>3 && s.correct===s.checked));
  if (dir) for(const [name,x,y] of [['north',-.38,Math.PI/4],['south',-.68,Math.PI]]) {
    await page.evaluate(([x,y])=>{rotX=x;rotY=y;animate(performance.now(),0);},[x,y]);
    await shot(page,'saturn-'+name);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: blue ion and warm dust tails, both signs of ring illumination, satellite shadows and eclipses, offline.');
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {await run(browser);} finally {await browser.close();}
})().catch(e=>{console.error(e,errors);process.exitCode=1;});
