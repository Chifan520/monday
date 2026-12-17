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
  if (shots) await page.screenshot({ path:path.join(shots, key+'.png') });
}
async function settled(page, key) {
  await page.waitForFunction(key => zoomedPlanet && !fly &&
    zoomedPlanet.model.userData.body.name === key && !modelRequests.size, key);
  assert.equal(await page.locator('.p-en').textContent(), key.toUpperCase());
  assert.ok(await page.locator('.fp-feature').count() >= 3);
  assert.ok(await page.evaluate(() => detailModels.size <= 3 &&
    bodies.every(p => p===zoomedPlanet || p.model === p.low)));
}
async function run(browser) {
  const page = await open(browser, {viewport:{width:1440,height:900}});
  await page.locator('#play').click();
  await shot(page, 'overview');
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
  await page.locator('.p-subtitle-link').click();
  await settled(page, 'moon');
  assert.ok(await page.evaluate(() => camera.position.distanceTo(MOON_DATA.mesh.position)>MOON_DATA.r));
  await shot(page, 'moon');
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
  await page.locator('#reset').click();
  await page.waitForFunction(()=>!fly);
  for (const key of ['sun','mercury','venus','mars','jupiter','saturn','uranus','neptune']) {
    await page.locator('#bodies [data-key='+key+']').click();
    await settled(page,key);
    await shot(page,key);
  }
  await page.evaluate(() => {
    for (const key of ['earth','mercury','sun','saturn','earth','moon'])
      zoomToPlanet(bodies.find(p=>planetKey(p)===key));
  });
  await settled(page,'moon');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!fly && !zoomedPlanet && !departing);
  assert.ok(await page.evaluate(()=>bodies.every(p=>p.model===p.low && p.mesh.visible)));
  await page.close();
  const mobile = await open(browser,{viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
  await shot(mobile,'mobile-overview');
  await mobile.locator('#bodies [data-key=earth]').tap();
  await settled(mobile,'earth');
  assert.ok(await mobile.locator('#panel-scroll #fp-body').isVisible());
  await shot(mobile,'mobile-earth');
  await mobile.locator('.p-subtitle-link').tap();
  await settled(mobile,'moon');
  await mobile.locator('#reset').tap();
  await mobile.waitForFunction(()=>!zoomedPlanet && !fly);
  await mobile.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: offline, 10 close-ups, cache, Earth/Moon, picking, drag, wheel, reset, touch, no JS or WebGL errors.');
}
(async () => {
  const browser = await chromium.launch({ headless:true });
  try { await run(browser); }
  finally { await browser.close(); }
})().catch(err=>{console.error(err,errors.slice(0,4));process.exitCode=1;});
