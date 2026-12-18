// One long-lived map. Cycle more targets than the three-entry cache can hold.
// Measure only steady playback, with the normal panels visible. For cold
// transitions and real wheel input use benchmark-entry and check-atlas.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href;
const keys=process.argv.length>2 ? process.argv.slice(2) : ['phobos','europa','enceladus','67p'];
const count=Number(process.env.SAMPLES||60);
const runs=Number(process.env.RUNS||3);

async function sample({key,count,closest}) {
  const target=zoomedPlanet;
  if (target.key!==key || target.model===target.low) throw Error('Missing portrait '+key);
  camDist=targetDist=closest ? minCloseDistance(target) : closeDistance(target);
  paused=false;
  requestScene();
  const frame=()=>new Promise(requestAnimationFrame);
  for(let i=0;i<8;i++) await frame();
  let last=performance.now();
  const start=last, times=[];
  for(let i=0;i<count;i++) {
    await frame();
    const now=performance.now();
    times.push(now-last);
    last=now;
    if (travelScale!==1 || focus.distanceToSquared(target.mesh.position)>1e-10)
      throw Error('Unstable pose '+key);
  }
  paused=true;
  times.sort((a,b)=>a-b);
  return {fps:+(1000*count/(last-start)).toFixed(2),p95Ms:+times[Math.ceil(count*.95)-1].toFixed(2),
    draws:renderer.info.render.calls,cache:detailModels.size,...renderer.info.memory,
    programs:renderer.info.programs.length};
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'reduce'});
    const errors=[],high=new Map();
    await page.context().setOffline(true);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
    page.on('request',r=>{ if(/^https?:/.test(r.url())) errors.push(r.url()); });
    await page.goto(url);
    await page.waitForFunction(()=>ready && !nextFrame);
    const initial=await page.evaluate(()=>renderer.info.memory.textures);
    for (let run=1;run<=runs;run++) {
      for (const key of keys) {
        await page.evaluate(k=>zoomToPlanet(targetByKey.get(k)),key);
        await page.waitForFunction(()=>!fly && !nextFrame && !modelRequests.size && notice.hidden);
        for (const closest of [false,true]) {
          const data=await page.evaluate(sample,{key,count,closest});
          assert.ok(data.cache<=3 && data.draws<=5 && data.textures<=initial+6);
          if (run>=2) {
            const allocations=[data.textures,data.geometries,data.programs];
            const id=key+closest;
            if (high.has(id)) assert.deepEqual(allocations,high.get(id),id+' resource growth');
            high.set(id,allocations);
          }
          console.log(JSON.stringify({run,key,closest,count,...data}));
          await page.waitForFunction(()=>!nextFrame);
        }
      }
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
