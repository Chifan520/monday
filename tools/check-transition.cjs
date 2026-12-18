// Exercise the real frame loop, including cold loads, the reverse flight and
// an interrupted transition. No screenshot reads during the timing samples.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

async function run(browser) {
  const page=await browser.newPage({
    viewport:{width:1280,height:800},deviceScaleFactor:2,reducedMotion:'no-preference'
  });
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href+'#overview');
  await page.waitForFunction(()=>ready && !fly);
  const start=await page.evaluate(()=>{
    document.getElementById('play').click();
    return [camDist,rotX,rotY,camera.fov,canvas.width,canvas.height];
  });
  assert.deepEqual(start,[98.125,.375,0,45,2240,1400]);

  // Replay a missed frame without making the assertions depend on CPU speed.
  const timing=await page.evaluate(()=>{
    function run(steps,options={}) {
      const flight={t:0,duration:1,fromMap:true,lastStep:0,offset:0,...options};
      return steps.map(ms=>+flightProgress(flight,ms/1000).toFixed(6));
    }
    const early=[10,10,50];
    return {
      delayed:run([...early,...Array(93).fill(10)]),
      steady:run([33,33,33,33]),
      later:run([50,50,10,50]),
      returning:run(early,{fromMap:false}),
      rolling:run(early,{slope:.8}),
      instant:run([0],{duration:0})
    };
  });
  assert.ok(timing.delayed.every((u,i,a)=>u>(a[i-1] || 0) && u-(a[i-1] || 0)<.013));
  assert.equal(timing.delayed.at(-1),1,'A slow start must not delay arrival');
  assert.deepEqual(timing.steady,[.033,.066,.099,.132]);
  assert.deepEqual(timing.later,[.05,.1,.11,.16]);
  assert.deepEqual(timing.returning,[.01,.02,.07]);
  assert.deepEqual(timing.rolling,timing.returning);
  assert.deepEqual(timing.instant,[1]);

  for(const key of ['sun','earth','jupiter','saturn','sun']) {
    const runs=await page.evaluate(async key=>{
      const p=bodies.find(b=>planetKey(b)===key);
      const frame=()=>new Promise(requestAnimationFrame);
      const home=camDist, phase=p.axis.rotation.y;
      const near=closeDistance(p);
      // Switching to individual moon draws mid-flight used to stall the
      // second frame. Check the draw structure without a device-specific timer.
      const moons=satellites.filter(m=>!m.lunar && m.mesh.geometry===MOON_DATA.low.userData.body.geometry);
      const batches=scene.children.filter(m=>m.isInstancedMesh && m.geometry.hasAttribute('tile'));
      if (moons.length!==10 || batches.length!==1) throw Error('Expected one batch of ten round moons');
      const [batch]=batches;
      function checkMoons() {
        const tile=batch.geometry.getAttribute('tile');
        let visible=0;
        for (const {mesh} of moons) {
          if (mesh.parent) throw Error('Moon attached separately during '+key+' flight');
          if (!mesh.visible) continue;
          const {visibility}=mesh.material.uniforms;
          if (Math.abs(tile.getW(visible++)-visibility.value)>1e-6)
            throw Error('Incorrect per-moon fade during '+key+' flight');
        }
        if (batch.visible!==(visible>0) || (visible && batch.count!==visible))
          throw Error('Incorrect visible moon count during '+key+' flight');
      }
      const results=[];
      for (const entering of [true,false]) {
        for(let i=0;i<4;i++) await frame();
        const frames=[];
        const snapshot=(dt)=>({
          dt, amount:portrait, detail:p.model.userData.detail.value,
          angle:p.axis.rotation.y+p.model.rotation.y, distance:camDist,
          surrounding:systemOpacity.value, radius:p.mesh.scale.x,
          light:p.model.userData.sceneLight.value
        });
        let last=await frame();
        frames.push(snapshot(0));
        if(entering) zoomToPlanet(p);
        else {zoomOut();closePanel();}
        do {
          const now=await frame();
          checkMoons();
          frames.push(snapshot(now-last));
          last=now;
          if(frames.length>500) throw Error('Flight did not settle');
        } while(fly || modelRequests.size || (entering && p.model.userData.detail.value<1));
        results.push({entering,frames,expected:entering?near:home,
          pose:p.axis.rotation.y===phase,full:!canvas.style.transform && canvas.width===2240 &&
            renderer.getCurrentViewport(new THREE.Vector4()).z===2240,
          correct:entering ? p.model.userData.body.name===key : p.model===p.low});
      }
      return results;
    },key);
    for(const {entering,frames,expected,pose,full,correct} of runs) {
      const name=key+(entering?' in':' out');
      assert.ok(pose && full && correct,name+' pose, resolution or model');
      assert.ok(Math.abs(frames.at(-1).distance-expected)<1e-6,name+' lens distance');
      assert.ok(frames.some(f=>f.detail>0 && f.detail<1),name+' missed detail blend');
      assert.ok(frames.some(f=>f.surrounding>0 && f.surrounding<1),name+' background popped');
      if (key==='sun') {
        // Starting at the default map distance, lighting and apparent radius
        // should track this same flight, even when the physical mesh changes.
        for (const f of frames) {
          assert.ok(Math.abs(f.light-f.amount)<1e-6,name+' light discontinuity');
          assert.ok(Math.abs(f.radius-Math.pow(.655,1-f.amount))<1e-6,name+' radius discontinuity');
        }
      }
      const direction=entering ? 1 : -1;
      for(let i=1;i<frames.length;i++){
        const a=frames[i-1], b=frames[i];
        assert.ok(direction*(a.distance-b.distance)>=-1e-6,name+' overshoot');
        assert.ok(direction*(b.detail-a.detail)>=-1e-6,name+' detail reversal');
        assert.ok(Math.abs(b.detail-a.detail)<=.401,name+' single-frame LOD jump');
        assert.ok(Math.abs(b.angle-a.angle)<.15,name+' longitude jump');
      }
      const times=frames.slice(1).map(f=>f.dt).sort((a,b)=>a-b);
      const pct=p=>times[Math.ceil(p*times.length)-1].toFixed(1);
      console.log(name,times.length,'frames, ms median',pct(.5),'p95',pct(.95),'max',pct(1));
    }
  }

  const interrupt=await page.evaluate(async()=>{
    let remaining=600;
    function frame() {
      if (!remaining--) throw Error('Timed out reversing the flight');
      return new Promise(requestAnimationFrame);
    }
    const p=SUN_DATA;
    zoomToPlanet(p);
    while(portrait<.60) await frame();
    zoomOut();
    while(portrait>.44) await frame();
    const d=camDist;
    zoomToPlanet(p);
    const continuous=Math.abs(d-camDist)<1e-6;
    while(fly || modelRequests.size || p.model.userData.detail.value<1) await frame();
    // Same physical pose, light and field of view. Check colour independently
    // of texture content and of the changing size of the projected disc.
    const colors=[];
    const gl=renderer.getContext();
    const center=p.mesh.position.clone().project(camera);
    const x=Math.round((1+center.x)*gl.drawingBufferWidth/2);
    const y=Math.round((1+center.y)*gl.drawingBufferHeight/2);
    const side=2*Math.floor(framing().size*renderer.getPixelRatio()*.31);
    const bytes=new Uint8Array(side*side*4);
    for(let step=0;step<=4;step++){
      p.model.userData.detail.value=step/4;
      renderer.render(scene,camera);
      gl.readPixels(x-side/2,y-side/2,side,side,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      const sum=[0,0,0];
      for(let i=0;i<bytes.length;i+=4)for(let c=0;c<3;c++)sum[c]+=bytes[i+c];
      colors.push(sum.map(v=>+(v/(side*side)).toFixed(2)));
    }
    zoomOut();closePanel();
    while(fly) await frame();
    return {continuous,colors,error:gl.getError(),
      end:[camDist,rotX,rotY,camera.fov,canvas.width,canvas.height]};
  });
  console.log('Solar RGB through blend',JSON.stringify(interrupt.colors));
  assert.deepEqual(interrupt.end,start);
  assert.ok(interrupt.continuous);
  assert.equal(interrupt.error,0);
  for (let c=0;c<3;c++){
    const values=interrupt.colors.map(rgb=>rgb[c]);
    assert.ok(Math.max(...values)-Math.min(...values)<12,'solar colour discontinuity');
  }
  const linked=await page.evaluate(async()=>{
    const earth=MOON_DATA.parentPlanet;
    const frame=()=>new Promise(requestAnimationFrame);
    zoomToPlanet(earth);
    while (fly || modelRequests.size || earth.model.userData.detail.value<1) await frame();
    let maxOffset=0;
    for (const target of [MOON_DATA,earth]) {
      document.querySelector('.p-subtitle-link').click();
      if (zoomedPlanet!==target || inspected!==target) throw Error('wrong link target');
      do {
        await frame();
        const q=target.mesh.position.clone().project(camera);
        const dx=(q.x+1)*innerWidth/2-framing().x, dy=(1-q.y)*innerHeight/2-framing().y;
        maxOffset=Math.max(maxOffset,Math.hypot(dx,dy));
      } while (fly || modelRequests.size || target.model.userData.detail.value<1);
    }
    zoomOut();closePanel();
    while (fly) await frame();
    return {maxOffset,end:[camDist,rotX,rotY,camera.fov,canvas.width,canvas.height]};
  });
  assert.deepEqual(linked.end,start);
  assert.ok(linked.maxOffset<.01,'lost target during Earth/Moon switch '+linked.maxOffset);
  const comet=await page.evaluate(async()=>{
    const p=targetByKey.get('halley');
    const frame=()=>new Promise(requestAnimationFrame);
    const layers=[];
    let remaining=500;
    zoomToPlanet(p);
    do {
      if (!remaining--) throw Error('Comet did not settle');
      await frame();
      if (p.model===p.low) continue;
      const {plumes,tails}=p.model.userData;
      layers.push([plumes.visible,tails.visible,plumes.material.uniforms.detail.value,
        tails.material.uniforms.amount.value]);
    } while (fly || modelRequests.size || p.model.userData.detail.value<1);
    zoomOut();
    closePanel();
    while (fly) await frame();
    return {layers,detached:!p.mesh.parent};
  });
  const plume=comet.layers.findIndex(([visible])=>visible);
  const tail=comet.layers.findIndex(([,visible])=>visible);
  assert.ok(plume>0 && tail>plume && comet.detached,'Expected separate first draws for the nucleus, jets and tails');
  assert.deepEqual(comet.layers.at(-1),[true,true,1,1]);
  for(let i=1;i<comet.layers.length;i++) for (const j of [2,3])
    assert.ok(comet.layers[i][j]>=comet.layers[i-1][j],'Comet effect faded in reverse');
  console.log('PASS: instanced moon fades and separate comet layer draws at HD frames',1,plume+1,tail+1);
  assert.deepEqual(errors,[]);
  console.log('PASS: fixed endpoints, smooth material and lighting changes, preserved phase, interrupted return, offline.');
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
