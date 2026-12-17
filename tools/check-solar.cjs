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
  await page.waitForFunction(() => document.querySelectorAll('#bodies button').length === 10);
  return page;
}
async function shot(page, key) {
  if (!shots) return;
  await page.mouse.move(1,1);
  await page.screenshot({ path:path.join(shots, key+'.png') });
}
async function settled(page, key) {
  await page.waitForFunction(key => zoomedPlanet && !fly &&
    zoomedPlanet.model.userData.body.name === key && !modelRequests.size, key);
  assert.equal(await page.locator('#target-en').textContent(), key.toUpperCase());
  assert.ok(await page.locator('#bodies').isHidden());
  assert.equal(await page.locator('#bodies [aria-pressed=true]').getAttribute('data-key'),key);
  assert.ok(await page.locator('#panel').evaluate(p=>p.inert));
  assert.ok(await page.evaluate(() => detailModels.size <= 3 &&
    bodies.every(p => p===zoomedPlanet || p.model === p.low)));
}
async function run(browser) {
  const page = await open(browser, {viewport:{width:1440,height:900}});
  assert.ok(await page.evaluate(()=>!zoomedPlanet && !fly && detailModels.size===0 && !modelRequests.size));
  assert.equal(await page.locator('.window:visible').count(),0);
  await shot(page,'landing');
  await page.locator('#settings').click();
  await page.locator('#play').click();
  assert.ok(await page.evaluate(()=>paused));
  for (const id of ['orbits','names']) {
    const control=page.locator('#'+id);
    await control.click();
    assert.equal(await control.getAttribute('aria-pressed'),'false');
    if (id==='orbits') assert.ok(await page.evaluate(()=>!orbitLines.visible));
    else await page.waitForFunction(()=>!lctx.getImageData(0,0,labelCanvas.width,labelCanvas.height).data.some(n=>n));
    await control.click();
  }
  await page.locator('#plus').click();
  await page.waitForFunction(()=>camDist<startDistance()-.3);
  await page.locator('#minus').click();
  await page.waitForFunction(()=>Math.abs(camDist-startDistance())<.1);
  await page.locator('#clear-view').click();
  assert.ok(await page.evaluate(()=>!orbitLines.visible));
  await page.keyboard.press('Escape');
  assert.ok(await page.evaluate(()=>orbitLines.visible));
  await shot(page,'overview');
  const earth = await page.evaluate(() => {
    const p=planetMeshes.find(p=>p.en==='Earth').mesh.position.clone().project(camera);
    return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2};
  });
  await page.mouse.click(earth.x,earth.y);
  assert.equal(await page.locator('.p-en').textContent(), 'EARTH');
  await page.locator('.p-subtitle-link').click();
  assert.equal(await page.locator('.p-en').textContent(), 'MOON');
  assert.ok(await page.evaluate(() => !zoomedPlanet && MOON_DATA.mesh!==MOON_DATA.parentPlanet.mesh));
  await page.locator('#panel-close').click();
  await page.mouse.dblclick(earth.x,earth.y);
  await settled(page, 'earth');
  await shot(page, 'earth');
  await page.locator('#archive').click();
  await page.locator('[data-section=stats]').click();
  assert.equal(await page.locator('.p-stat').count(),6);
  await page.locator('[data-section=features]').click();
  assert.ok(await page.locator('.fp-feature').count()>=3);
  await page.locator('.p-subtitle-link').click();
  await settled(page, 'moon');
  assert.ok(await page.evaluate(() => camera.position.distanceTo(MOON_DATA.mesh.position)>MOON_DATA.r));
  await shot(page, 'moon');
  await page.locator('#archive').click();
  await page.locator('.p-subtitle-link').click();
  await settled(page, 'earth');
  await page.mouse.dblclick(345,76);
  await page.waitForFunction(()=>!zoomedPlanet && !fly);
  await page.mouse.move(510,350);
  await page.mouse.down();
  await page.mouse.move(568,385,{steps:7});
  await page.mouse.up();
  await page.mouse.wheel(0,80);
  await page.waitForFunction(()=>rotY!==0 && targetDist>startDistance());
  await page.locator('#settings').click();
  await page.locator('#recenter').click();
  await page.waitForFunction(()=>!fly);
  for (const key of ['sun','mercury','venus','mars','jupiter','saturn','uranus','neptune']) {
    await page.locator('#catalog').click();
    await page.locator('#bodies [data-key='+key+']').click();
    await settled(page,key);
    await shot(page,key);
    await page.locator('#archive').click();
    assert.equal(await page.locator('.p-en').textContent(),key.toUpperCase());
    await page.locator('[data-section=features]').click();
    assert.ok(await page.locator('.fp-feature').count() >= 3);
    await page.locator('#panel-close').click();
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
  await page.keyboard.press('3');
  await settled(page,'earth');
  await page.locator('#archive').click();
  for (const [width,height] of [[1280,720],[1366,768],[1440,900],[1920,1080],[1024,768]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
      const r=panel.getBoundingClientRect(), {x,y,size}=framing();
      return r.left>x+size/2 && r.right<innerWidth && r.top>0 && r.bottom<innerHeight &&
        r.width<=302 && r.height<=innerHeight*.46 && x>size/2 && y>size/2;
    });
  }
  await page.locator('#panel-close').click();
  await page.locator('#reset').click();
  await page.waitForFunction(()=>!zoomedPlanet && !fly);
  await page.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: offline, overview landing, compact panels, clear view, archive, 10 close-ups, cache, Earth/Moon, picking, drag, wheel, reset, keyboard, layers, desktop windows, no JS or WebGL errors.');
}
(async () => {
  const browser = await chromium.launch({ headless:true });
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(err=>{console.error(err,errors.slice(0,4));process.exitCode=1;});
