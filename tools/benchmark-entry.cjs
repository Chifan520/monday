// A fresh renderer and model cache for every first visit. Optionally compare
// an earlier solar-system.html, alternating the order between runs.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const current=path.resolve(__dirname,'../solar-system.html');
const previous=process.argv[2];
const targets=process.argv.length>3 ? process.argv.slice(3) : ['sun','earth','jupiter','saturn'];
const count=Number(process.env.RUNS || 3);
const wheel=process.env.ENTRY==='wheel';

async function measure(file,key,version,run) {
  const browser=await chromium.launch({headless:true});
  try {
    const page=await browser.newPage({
      viewport:{width:1280,height:800},deviceScaleFactor:2,reducedMotion:'no-preference'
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
    await page.goto(pathToFileURL(file).href+'#overview');
    await page.waitForFunction(()=>ready && !fly);
    const sample=await page.evaluate(async ({key,wheel})=>{
      const frame=()=>new Promise(requestAnimationFrame);
      const body=typeof targetByKey==='undefined' ? bodies.find(b=>planetKey(b)===key) : targetByKey.get(key);
      if (!body || paused || zoomedPlanet || detailModels.size) throw Error('Expected a cold, playing map');
      await document.fonts.ready;
      await frame();
      await frame();
      const readyMs=Math.round(performance.now());
      const steps=[];
      let last=await frame();
      if (wheel) {
        const p=body.mesh.getWorldPosition(new THREE.Vector3()).project(camera);
        canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:-220,cancelable:true,
          clientX:(1+p.x)*innerWidth/2,clientY:(1-p.y)*innerHeight/2}));
      } else zoomToPlanet(body);
      if (zoomedPlanet!==body) throw Error('Did not select '+key);
      do {
        const now=await frame();
        steps.push(now-last);
        last=now;
        if (steps.length>500) throw Error('Timed out entering '+key);
      } while(fly || modelRequests.size || body.model.userData.detail.value<1);
      if (body.model===body.low || camDist!==closeDistance(body) || canvas.style.transform)
        throw Error('Incomplete close-up for '+key);
      const ordered=steps.slice().sort((a,b)=>a-b);
      const ms=p=>+ordered[Math.ceil(p*ordered.length)-1].toFixed(1);
      return {readyMs,frames:steps.length,p95Ms:ms(.95),maxMs:ms(1),
        slowestFrame:steps.indexOf(ordered.at(-1))+1};
    },{key,wheel});
    assert.deepEqual(errors,[]);
    assert.deepEqual(loads,['overview.glb.js',key+'.glb.js']);
    console.log(JSON.stringify({version,key,run,wheel,...sample}));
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
