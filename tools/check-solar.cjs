// Run with Playwright available on NODE_PATH. No network or running server required.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
const url = pathToFileURL(path.resolve(__dirname, '../solar-system.html')).href;
const shots = process.env.SHOTS;
const errors = [];

async function open(browser, options) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(14000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  await page.context().setOffline(true);
  await page.goto(url);
  await page.waitForFunction(() => document.querySelectorAll('#bodies button').length === 25);
  return page;
}
async function shot(page, key) {
  if (!shots) return;
  await page.mouse.move(1,1);
  await page.screenshot({ path:path.join(shots, key+'.png') });
}
async function checkPanels(page, key, near) {
  await page.waitForFunction(({key,near})=>panel.classList.contains('open') &&
    !panel.inert && panelBody.querySelector('.p-en')?.textContent===key.toUpperCase() &&
    featurePanel.classList.contains('open')===near &&
    panel.getBoundingClientRect().right===innerWidth-16 &&
    (near ? featurePanel.getBoundingClientRect().left===16 : featurePanel.getBoundingClientRect().right<=0),
    {key,near});
  const problems=await page.evaluate(({key,near})=>{
    const issues=[];
    const p=bodies.find(b=>planetKey(b)===key);
    const text=sel=>panelBody.querySelector(sel)?.textContent;
    const stats=[...panelBody.querySelectorAll('.p-stat')];
    const paragraphs=panelBody.querySelectorAll('.p-section p');
    if (document.querySelector('[data-section],[role=tab],.sections')) issues.push('tabs');
    if (text('.p-name')!==p.name || text('.p-tagline')!==p.tagline ||
      paragraphs[0]?.textContent!==p.desc || paragraphs[1]?.textContent!==p.geology) issues.push('incomplete description');
    if (stats.length!==p.stats.length || stats.some((row,i)=>
      row.querySelector('.p-stat-label').textContent!==p.stats[i].label ||
      row.querySelector('.p-stat-value').textContent!==p.stats[i].value)) issues.push('incomplete stats');
    const right=panel.getBoundingClientRect();
    if (right.width!==320 || right.top!==92 || right.bottom>innerHeight-16 ||
      stats.at(-1).getBoundingClientRect().bottom>right.bottom || panelBody.scrollTop) issues.push('right panel overflow');
    if (near) {
      const features=PLANET_DEFS[key].features;
      const items=[...fpBody.querySelectorAll('.fp-feature')];
      const left=featurePanel.getBoundingClientRect();
      if (items.length!==features.length || items.some((el,i)=>
        el.querySelector('.fp-feature-title').textContent!==features[i].title ||
        el.querySelector('.fp-feature-desc').textContent!==features[i].desc ||
        el.querySelector('canvas')?.width!==112 ||
        el.querySelector('canvas')?.getBoundingClientRect().width!==56)) issues.push('incomplete feature list');
      if (left.width!==260 || left.top!==right.top || left.bottom>innerHeight-16 ||
        items.at(-1).getBoundingClientRect().bottom>left.bottom || fpBody.scrollTop) issues.push('left panel overflow');
      const {x,y,size}=framing();
      if (x-size/2<=left.right || x+size/2>=right.left || y<size/2) issues.push('body behind panel');
    }
    return issues;
  },{key,near});
  assert.deepEqual(problems,[],key+' '+problems.join(', '));
}
async function settled(page, key) {
  await page.waitForFunction(key => zoomedPlanet && !fly &&
    zoomedPlanet.model.userData.body.name === key && !modelRequests.size, key);
  await checkPanels(page,key,true);
  assert.ok(await page.locator('#bodies').isHidden());
  assert.equal(await page.locator('#bodies [aria-pressed=true]').getAttribute('data-key'),key);
  assert.ok(await page.evaluate(() => detailModels.size <= 3 &&
    bodies.every(p => p===zoomedPlanet || p.model === p.low) &&
    satellites.filter(m => m.parent === zoomedPlanet).every(m => m.mesh.visible)));
}
async function run(browser) {
  const page = await open(browser, {viewport:{width:1440,height:900}});
  assert.ok(await page.evaluate(()=>!zoomedPlanet && !fly && detailModels.size===0 && !modelRequests.size));
  assert.equal(await page.locator('.window:visible').count(),0);
  // A permanent name layer is invisible to hover-only text comparisons.
  assert.deepEqual(await page.locator('body > canvas').evaluateAll(list=>list.map(c=>c.id)),['space']);
  assert.ok(await page.evaluate(()=>panel.inert && !document.querySelector('.open')));
  assert.ok(await page.evaluate(()=>{
    const left=featurePanel.getBoundingClientRect(), right=panel.getBoundingClientRect();
    return left.left===-340 && right.right===innerWidth+380 &&
      [panel,featurePanel].every(el=>{
        const style=getComputedStyle(el);
        return style.transitionProperty==='transform' && style.transitionDuration==='0.42s' &&
          style.willChange==='transform';
      });
  }),'Initial panel travel, duration and compositing hint');
  await shot(page,'landing');
  assert.ok(await page.evaluate(async()=>{
    const p=targetByKey.get('earth');
    openPanel(p,{deferFirstPaint:true});
    const selected=overviewPose().archive===p && !panelBody.childElementCount;
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    await new Promise(requestAnimationFrame);
    return selected && !inspected && panel.inert && !panelBody.childElementCount &&
      !panel.classList.contains('open');
  }),'A quick Escape must cancel the first archive paint without losing the initial selection');
  await page.locator('#settings').click();
  await page.locator('#play').click();
  assert.ok(await page.evaluate(()=>paused));
  await page.keyboard.press(' ');
  assert.ok(await page.evaluate(()=>!paused));
  await page.keyboard.press(' ');
  assert.ok(await page.evaluate(()=>paused));
  assert.ok(await page.evaluate(()=>{
    const byEn=name=>planetMeshes.find(p=>p.en===name);
    const frontDx=p=>{
      const before=new THREE.Vector3(0,0,1).applyEuler(p.axis.rotation).x;
      const e=p.axis.rotation.clone();
      e.y+=0.05*(p.spin || 1);
      return new THREE.Vector3(0,0,1).applyEuler(e).x-before;
    };
    return byEn('Jupiter').spin>byEn('Earth').spin && frontDx(byEn('Venus'))<0 && frontDx(byEn('Earth'))>0;
  }));
  assert.equal(await page.getByRole('button',{name:'天体名称'}).count(),0);
  const orbits=page.locator('#orbits');
  await orbits.click();
  assert.equal(await orbits.getAttribute('aria-pressed'),'false');
  assert.ok(await page.evaluate(()=>!orbitLines.visible));
  await orbits.click();
  assert.equal(await orbits.getAttribute('aria-pressed'),'true');
  assert.ok(await page.evaluate(()=>orbitLines.visible));
  await page.locator('#plus').click();
  await page.waitForFunction(()=>Math.abs(camDist-startDistance()*.8)<.1);
  assert.equal(await page.locator('#magnification').textContent(),'1.25×');
  await page.locator('#minus').click();
  await page.waitForFunction(()=>Math.abs(camDist-startDistance())<.1);
  assert.equal(await page.locator('#magnification').textContent(),'1.00×');
  await page.locator('#clear-view').click();
  assert.ok(await page.evaluate(()=>!orbitLines.visible));
  await page.keyboard.press('Escape');
  assert.ok(await page.evaluate(()=>orbitLines.visible));
  await page.keyboard.press(' ');
  assert.ok(await page.evaluate(()=>!paused));
  await page.keyboard.press(' ');
  assert.ok(await page.evaluate(()=>paused));
  assert.ok(await page.evaluate(()=>{
    const byEn=name=>planetMeshes.find(p=>p.en===name);
    const frontDx=p=>{
      const before=new THREE.Vector3(0,0,1).applyEuler(p.axis.rotation).x;
      const e=p.axis.rotation.clone();
      e.y+=0.05*(p.spin || 1);
      return new THREE.Vector3(0,0,1).applyEuler(e).x-before;
    };
    return byEn('Jupiter').spin>byEn('Earth').spin && frontDx(byEn('Venus'))<0 && frontDx(byEn('Earth'))>0;
  }));
  await shot(page,'overview');
  const earth = await page.evaluate(() => {
    const p=planetMeshes.find(p=>p.en==='Earth').mesh.position.clone().project(camera);
    return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2};
  });
  await page.mouse.click(earth.x,earth.y);
  await checkPanels(page,'earth',false);
  const archive=page.locator('#panel');
  const mapBounds=await archive.boundingBox();
  assert.ok(await page.evaluate(()=>!zoomedPlanet && !detailModels.size));
  await shot(page,'archive');
  await page.locator('.p-subtitle-link').click();
  await checkPanels(page,'moon',false);
  assert.ok(await page.evaluate(() => !zoomedPlanet && MOON_DATA.mesh!==MOON_DATA.parentPlanet.mesh));
  await page.locator('.p-subtitle-link').click();
  await checkPanels(page,'earth',false);
  await page.mouse.dblclick(earth.x,earth.y);
  await settled(page, 'earth');
  assert.deepEqual(await archive.boundingBox(),mapBounds,'archive moved entering close-up');
  await shot(page, 'earth');
  await page.keyboard.press('h');
  assert.ok(await page.locator('#feature-panel').isHidden() && await page.locator('#panel').isHidden());
  await page.keyboard.press('h');
  await checkPanels(page,'earth',true);
  await page.locator('#panel-close').click();
  assert.ok(await page.evaluate(()=>panel.inert && featurePanel.classList.contains('open')));
  await page.locator('#archive').click();
  await checkPanels(page,'earth',true);
  // Both the old and new contents overflow here. Replacing them alone
  // must not leave the next target part-way down either column.
  assert.ok(await page.evaluate(()=>{
    for (const body of [fpBody,panelBody]) {
      body.style.maxHeight='150px';
      body.scrollTop=100;
    }
    return fpBody.scrollTop>0 && panelBody.scrollTop>0;
  }));
  await page.keyboard.press('3');
  assert.ok(await page.evaluate(()=>{
    const top=fpBody.scrollTop===0 && panelBody.scrollTop===0;
    fpBody.style.maxHeight=panelBody.style.maxHeight='';
    return top;
  }),'Reopening a target resets both scrollers');
  await page.locator('.p-subtitle-link').click();
  await settled(page, 'moon');
  assert.ok(await page.evaluate(() => camera.position.distanceTo(MOON_DATA.mesh.position)>MOON_DATA.r));
  await shot(page, 'moon');
  await page.locator('.p-subtitle-link').click();
  await settled(page, 'earth');
  await page.mouse.dblclick(345,76);
  await page.waitForFunction(()=>!zoomedPlanet && !fly);
  await checkPanels(page,'earth',false);
  assert.deepEqual(await archive.boundingBox(),mapBounds,'archive moved returning to map');
  await page.locator('.p-subtitle-link').click();
  await checkPanels(page,'moon',false);
  assert.ok(await page.evaluate(()=>!zoomedPlanet && !location.hash));
  await page.locator('.p-subtitle-link').click();
  await checkPanels(page,'earth',false);
  await page.mouse.move(510,350);
  await page.mouse.down();
  await page.mouse.move(568,385,{steps:7});
  await page.mouse.up();
  await page.mouse.wheel(0,80);
  await page.waitForFunction(()=>rotY!==0 && targetDist>startDistance());
  await page.evaluate(()=>{ rotY=4*Math.PI+.3; });
  await page.locator('#settings').click();
  await page.locator('#recenter').click();
  await page.waitForFunction(()=>fly && Math.abs(fly.toY-fly.y)<=Math.PI+1e-6);
  await page.waitForFunction(()=>!fly);
  assert.ok(await page.evaluate(()=>Math.abs(rotY)<1e-6));
  for (const key of ['sun','mercury','venus','mars','jupiter','saturn','uranus','neptune']) {
    await page.locator('#catalog').click();
    await page.locator('#bodies [data-key='+key+']').click();
    await settled(page,key);
    await shot(page,key);
  }
  await page.keyboard.press('3');
  await settled(page,'earth');
  await page.keyboard.press('ArrowRight');
  await settled(page,'mars');
  await page.evaluate(() => {
    for (const key of ['earth','mercury','sun','saturn','earth','moon'])
      zoomToPlanet(bodies.find(p=>planetKey(p)===key));
  });
  await settled(page,'moon');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!fly && !zoomedPlanet && !departing);
  assert.ok(await page.evaluate(()=>bodies.every(p=>p.model===p.low && p.mesh.visible)));
  await page.waitForFunction(()=>[panel,featurePanel].every(el=>{
    const style=getComputedStyle(el);
    return el.inert && style.visibility==='hidden' && style.willChange==='auto';
  }));
  await page.keyboard.press('3');
  await settled(page,'earth');
  for (const [width,height] of [[1280,720],[1366,768],[1440,900],[1920,1080],[1024,768]]) {
    await page.setViewportSize({width,height});
    await checkPanels(page,'earth',true);
  }
  await page.locator('#panel-close').click();
  await page.locator('#reset').click();
  await page.waitForFunction(()=>!zoomedPlanet && !fly);
  // A single click opens the right archive exactly where Saturn sits. It must not eat the second click.
  const saturn=await page.evaluate(()=>{
    const p=planetMeshes.find(p=>p.en==='Saturn').mesh.position.clone().project(camera);
    return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2};
  });
  await page.mouse.dblclick(saturn.x,saturn.y,{delay:75});
  await settled(page,'saturn');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!zoomedPlanet && !fly);
  const ring=await page.evaluate(()=>{
    const saturn=planetMeshes.find(p=>p.en==='Saturn');
    const c=saturn.mesh.position.clone().project(camera);
    const x=(1+c.x)*innerWidth/2, y=(1-c.y)*innerHeight/2;
    for (let dx=95;dx>45;dx-=3) for (let dy=-45;dy<=45;dy+=3) {
      if (!getRayHit(x+dx,y+dy) && getRayHit(x+dx,y+dy,true)===saturn) return [x+dx,y+dy];
    }
    return null;
  });
  assert.ok(ring,'Missing visible Saturn ring pixel');
  await page.mouse.move(...ring);
  assert.equal(await page.evaluate(()=>canvas.style.cursor),'pointer');
  await page.mouse.click(...ring);
  await checkPanels(page,'saturn',false);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>panel.inert);
  await page.mouse.dblclick(...ring,{delay:75});
  await settled(page,'saturn');
  assert.equal(await page.evaluate(()=>location.hash),'#saturn');
  await page.goBack();
  await page.waitForFunction(()=>!zoomedPlanet && !fly && !location.hash);
  await page.goForward();
  await settled(page,'saturn');
  assert.equal(await page.evaluate(()=>location.hash),'#saturn');
  await page.close();

  // Exercise the right-edge path before either column has ever opened.
  const fresh=await open(browser,{viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await fresh.waitForFunction(()=>ready && paused && !nextFrame);
  const edge=await fresh.evaluate(()=>{
    const p=targetByKey.get('saturn').mesh.position.clone().project(camera);
    let clicks=0;
    canvas.addEventListener('pointerup',function interrupt(){
      if (++clicks!==2) return;
      canvas.removeEventListener('pointerup',interrupt);
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
    });
    return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];
  });
  assert.ok(edge[0]>=1440-320-16);
  await fresh.mouse.dblclick(...edge,{delay:20});
  assert.ok(await fresh.evaluate(async()=>{
    await new Promise(requestAnimationFrame);
    return !zoomedPlanet && !inspected && !panelBody.childElementCount && !fpBody.childElementCount;
  }),'Escape cancels a pending right-edge double click');
  await fresh.mouse.dblclick(...edge,{delay:20});
  await settled(fresh,'saturn');
  await fresh.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: offline, overview landing, single-click details, dual close-up panels, full text and stats, clear view, 10 close-ups, cache, Earth/Moon, picking, drag, wheel, reset, keyboard, layers, desktop windows, no JS or WebGL errors.');
}
(async () => {
  const browser = await chromium.launch({ headless:true });
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(err=>{console.error(err,errors.slice(0,4));process.exitCode=1;});
