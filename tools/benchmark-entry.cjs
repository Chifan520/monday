// A fresh renderer and model cache for every first visit. Optionally compare
// an earlier solar-system.html, alternating the order between runs.
const {launch,metal,metalInfo}=require('./browser.cjs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const current=path.resolve(__dirname,'../solar-system.html');
const previous=process.argv[2];
const targets=process.argv.length>3 ? process.argv.slice(3) : ['sun','earth','jupiter','saturn'];
const count=Number(process.env.RUNS || 3);
const entry=process.env.ENTRY || 'direct';
assert.ok(['direct','mouse','wheel','dblclick'].includes(entry),'Unknown entry method: '+entry);
const mouse=entry==='mouse' || entry==='dblclick';
const wheel=entry==='mouse' || entry==='wheel';
const [width,height]=(process.env.VIEWPORT || '1280x800').split('x').map(Number);
const tracing=metal==='trace';

// Exercise hover hit testing and native browser input, absent from dispatchEvent().
async function enterWithMouse(page,key) {
  await page.waitForFunction(()=>window.waitingForInput);
  const point=()=>page.evaluate(key=>{
    const body=targetByKey.get(key);
    const p=(body.anchor || body.mesh).getWorldPosition(new THREE.Vector3()).project(camera);
    if (Math.abs(p.x)>=1 || Math.abs(p.y)>=1 || Math.abs(p.z)>1)
      throw Error(key+' is outside the initial viewport. Use direct entry.');
    return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];
  },key);
  await page.mouse.move(...await point());
  await page.waitForTimeout(200);
  if (!wheel) return page.mouse.dblclick(...await point(),{delay:20});
  await page.mouse.move(...await point());
  // At DPR 2 the headless shell delivers -220 CSS pixels.
  await page.mouse.wheel(0,-440);
}

// The callback clock can stay smooth while the GPU process is still busy
// rasterising the panels. Measure submissions to Core Animation separately.
async function traceCommits(session) {
  const commits=[];
  let start,end;
  session.on('Tracing.dataCollected',({value})=>{
    for (const event of value) {
      if (event.name==='CommitPresentedFrameToCA' && event.ph==='X') commits.push(event.ts);
      if (event.name==='entry-start') start=event.ts;
      if (event.name==='entry-end') end=event.ts;
    }
  });
  await session.send('Tracing.start',{categories:'gpu,blink.user_timing',transferMode:'ReportEvents'});
  return async()=>{
    const done=new Promise(resolve=>session.once('Tracing.tracingComplete',resolve));
    await session.send('Tracing.end');
    await done;
    const times=commits.filter(t=>t>=start && t<=end).sort((a,b)=>a-b);
    assert.ok(times.length>1,'Missing Core Animation submissions');
    const gaps=times.map((t,i)=>(t-(times[i-1] ?? start))/1000);
    const peak=Math.max(...gaps);
    return {commits:times.length,maxCommitMs:+peak.toFixed(1),
      peakAtMs:Math.round((times[gaps.indexOf(peak)]-start)/1000),
      over33ms:gaps.filter(t=>t>1000/30).length};
  };
}

async function measure(file,key,version,run) {
  const browser=await launch();
  try {
    const page=await browser.newPage({
      viewport:{width,height},deviceScaleFactor:2,reducedMotion:'no-preference'
    });
    const errors=[], loads=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
    page.on('request',r=>{
      if (/^https?:/.test(r.url())) errors.push(r.url());
      if (r.url().endsWith('.glb.js')) loads.push(path.basename(r.url()));
    });
    await page.context().setOffline(true);
    await page.addInitScript(()=>{
      let seed=4924;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
    const session=tracing && await browser.newBrowserCDPSession();
    await page.goto(pathToFileURL(file).href+'#overview');
    await page.waitForFunction(()=>ready && !fly);
    const finishTrace=tracing && await traceCommits(session);
    const measuring=page.evaluate(async ({key,wheel,mouse,tracing})=>{
      const frame=()=>new Promise(requestAnimationFrame);
      const body=typeof targetByKey==='undefined' ? bodies.find(b=>planetKey(b)===key) : targetByKey.get(key);
      if (!body || paused || zoomedPlanet || detailModels.size) throw Error('Expected a cold, playing map');
      await document.fonts.ready;
      await frame();
      await frame();
      const readyMs=Math.round(performance.now());
      const steps=[];
      // Track the scene separately from the panel animation. Projection
      // only uses existing matrices and does not wait for a GPU readback.
      const point=new THREE.Vector3(), previous=new THREE.Vector3();
      const project=()=>point.setFromMatrixPosition((body.anchor || body.mesh).matrixWorld).project(camera);
      let distance,maxMovePx=0,maxZoomPct=0,earlyFrames=0;
      let last=await frame(),start;
      function begin() {
        start=performance.now();
        if (tracing) performance.mark('entry-start');
        previous.copy(project());
        distance=camDist;
      }
      if (mouse) {
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('Missed '+key)),5000);
          // A double click can open the archive on the first release.
          // Measure that work too, including the wait for the second click.
          canvas.addEventListener(wheel?'wheel':'pointerup',event=>{
            clearTimeout(timeout);
            if (!event.isTrusted || (wheel ? event.deltaY!==-220 : event.button!==0))
              return reject(Error('Unexpected mouse input'));
            last=document.timeline.currentTime;
            begin();
            resolve();
          },{capture:true,once:true,passive:true});
          window.waitingForInput=true;
        });
      } else begin();
      let wall=start,maxWallMs=0;
      if (!mouse && wheel) {
        const p=body.mesh.getWorldPosition(new THREE.Vector3()).project(camera);
        canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:-220,cancelable:true,
          clientX:(1+p.x)*innerWidth/2,clientY:(1-p.y)*innerHeight/2}));
      } else if (!mouse) zoomToPlanet(body);
      do {
        const now=await frame();
        const callback=performance.now();
        const betweenClicks=mouse && !wheel && !zoomedPlanet && callback-start<1000;
        if (!betweenClicks && zoomedPlanet!==body) throw Error('Did not select '+key);
        if (callback-start<=100) {
          project();
          const dx=(point.x-previous.x)*innerWidth/2, dy=(point.y-previous.y)*innerHeight/2;
          maxMovePx=Math.max(maxMovePx,Math.hypot(dx,dy));
          maxZoomPct=Math.max(maxZoomPct,100*(1-camDist/distance));
          previous.copy(point);
          distance=camDist;
          earlyFrames++;
        }
        maxWallMs=Math.max(maxWallMs,callback-wall);
        wall=callback;
        steps.push(now-last);
        last=now;
        if (steps.length>500) throw Error('Timed out entering '+key);
      } while(!zoomedPlanet || fly || modelRequests.size || body.model.userData.detail.value<1);
      if (body.model===body.low || camDist!==closeDistance(body) || canvas.style.transform)
        throw Error('Incomplete close-up for '+key);
      if (tracing) {
        // Include the last full-resolution frame in the compositor sample.
        for (let i=0;i<8;i++) await frame();
        performance.mark('entry-end');
      }
      const ordered=steps.slice().sort((a,b)=>a-b);
      const ms=p=>+ordered[Math.ceil(p*ordered.length)-1].toFixed(1);
      return {readyMs,frames:steps.length,p95Ms:ms(.95),maxMs:ms(1),
        maxWallMs:+maxWallMs.toFixed(1),settledMs:Math.round(wall-start),
        earlyFrames,maxMovePx:earlyFrames ? +maxMovePx.toFixed(2) : null,
        maxZoomPct:earlyFrames ? +maxZoomPct.toFixed(2) : null,
        slowestFrame:steps.indexOf(ordered.at(-1))+1};
    },{key,wheel,mouse,tracing});
    const [sample]=await Promise.all([measuring,mouse && enterWithMouse(page,key)]);
    if (tracing) Object.assign(sample,await finishTrace());
    if (metal) {
      const device=await metalInfo(page);
      assert.deepEqual(device.buffer,[Math.floor(width*1.75),Math.floor(height*1.75)]);
      Object.assign(sample,device);
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(loads,['overview.glb.js',key+'.glb.js']);
    console.log(JSON.stringify({version,key,run,wheel,mouse,width,height,...sample}));
  } finally { await browser.close(); }
}

(async()=>{
  for(let i=0;i<count;i++) for (const key of targets) {
    const pair=[[current,'after']];
    if (previous) pair.unshift([previous,'before']);
    if (i%2) pair.reverse();
    for(const [file,label] of pair) await measure(file,key,label,i+1);
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
