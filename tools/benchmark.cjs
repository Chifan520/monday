// Compare a directory containing the previous solar-system.html to the current page.
// New browser context per sample, fixed viewport and seed, no remote requests.
const {launch,metal,metalInfo}=require('./browser.cjs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const count=Number(process.env.SAMPLES||90);
const runs=Number(process.env.RUNS||3);
const before=process.argv[2];
const after=path.resolve(__dirname,'..');

async function measure(browser,root,version,id){
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
  await page.context().setOffline(true);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
    let seed=4924;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    let draws=0;
    for(const api of [WebGLRenderingContext, WebGL2RenderingContext]){
      for(const fn of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
        const old=api.prototype[fn];
        if(!old) continue;
        api.prototype[fn]=function(...args){draws++;return old.apply(this,args);};
      }
    }
    window.framesMeasured=[];
    function log(){
      if(draws) window.framesMeasured.push({t:performance.now(),draws});
      draws=0;
      requestAnimationFrame(log);
    }
    requestAnimationFrame(log);
  });
  // Start on the same map for all revisions, including those with a different default.
  await page.goto(pathToFileURL(path.join(root,'solar-system.html')).href+'#overview',{timeout:90000});
  await page.waitForFunction(()=>window.framesMeasured.length>=12,null,{timeout:60000});
  const init=await page.evaluate(()=>{
    const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {firstMs:Math.round(framesMeasured[0].t),gpu:ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)};
  });
  const sample=()=>page.evaluate(async count=>{
    framesMeasured.length=0;
    while(framesMeasured.length<count+1) await new Promise(requestAnimationFrame);
    const data=framesMeasured.slice(0,count+1);
    const ms=data.slice(1).map((d,i)=>d.t-data[i].t).sort((a,b)=>a-b);
    const draws=data.map(d=>d.draws).sort((a,b)=>a-b);
    return {fps:+(1000*count/(data[count].t-data[0].t)).toFixed(2),
      frameP95Ms:+ms[Math.ceil(count*.95)-1].toFixed(2),draws:draws[Math.floor(count/2)]};
  },count);
  const overview=await sample();
  await page.evaluate(()=>zoomToPlanet(planetMeshes.find(p=>p.en==='Earth')));
  await page.waitForFunction(()=>!fly,null,{timeout:60000});
  if(version==='after') await page.waitForFunction(()=>zoomedPlanet.model.userData.body.name==='earth');
  await page.evaluate(async()=>{for(let i=0;i<48;i++)await new Promise(requestAnimationFrame);});
  const earth=await sample();
  if (metal) Object.assign(init,await metalInfo(page));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({version,id,count,...init,overview,earth}));
  await page.close();
}

(async()=>{
  const browser=await launch();
  try {
    for(let i=0;i<runs;i++){
      const entries=before ? [[before,'before'],[after,'after']] : [[after,'after']];
      for(const [dir,version] of (i%2 ? entries.reverse() : entries))
        await measure(browser,dir,version,i+1);
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
