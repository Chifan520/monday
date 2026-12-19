// The complete catalogue, through the real file:// entry. Run with Playwright.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(__dirname,'../solar-system.html')).href;
const families={
  earth:['moon'],mars:['phobos','deimos'],jupiter:['io','europa','ganymede','callisto'],
  saturn:['mimas','enceladus','titan'],uranus:['miranda','titania'],neptune:['triton']
};
const primaries=['sun','mercury','venus',...Object.keys(families)];
const comets=['halley','hale-bopp','67p'];
const all=[...primaries,...Object.values(families).flat(),...comets];
const small=all.slice(10);
const errors=[];
async function start(browser,hash='') {
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  await page.context().setOffline(true);
  const loads=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text());});
  page.on('request',r=>{
    if (/^https?:/.test(r.url())) errors.push(r.url());
    if (r.url().endsWith('.glb.js')) loads.push(path.basename(r.url()));
  });
  await page.goto(url+hash);
  await page.waitForFunction(()=>ready && paused && !fly && !modelRequests.size && !nextFrame);
  return {page,loads};
}
async function settled(page,id) {
  await page.waitForFunction(id=>!fly && !nextFrame && !modelRequests.size && notice.hidden &&
    (id ? zoomedPlanet?.model.userData.body.name===id && zoomedPlanet.model.userData.detail.value===1 :
      !zoomedPlanet && !departing),id);
}
function archiveChecks(keys) {
  const problems=[], illustrations=new Set(), counts=[0,0];
  const expect=(condition,message)=>{ if (!condition) problems.push(message); };
  const checkFits=(el,key)=>{
    expect(el.scrollHeight<=el.clientHeight && el.scrollWidth<=el.clientWidth,key+' overflow '+el.id);
  };
  for (const key of keys) {
    const p=targetByKey.get(key);
    expect(planetKey(p)===key && p.source && p.kind && p.name && p.en && p.tagline &&
      p.desc && p.geology && p.stats.length===6 && p.stats.every(s=>s.label && s.value) &&
      new Set(p.stats.map(s=>s.label)).size===6,key+' missing fields');
    openPanelForZoom(p);
    checkFits(panelBody,key);
    checkFits(fpBody,key);
    const gap=document.getElementById('controls').getBoundingClientRect().top-
      featurePanel.getBoundingClientRect().bottom;
    expect(gap>=12,key+' bottom clearance '+gap);
    const h=panelBody.querySelectorAll('.p-section-title');
    expect([...h].map(n=>n.textContent).join()===SECTIONS[p.kind].join(),key+' sections');
    const stats=panelBody.querySelectorAll('.p-stat');
    expect(stats.length===6 && [...stats].every((s,i)=>
      s.querySelector('.p-stat-label').textContent===p.stats[i].label &&
      s.querySelector('.p-stat-value').textContent===p.stats[i].value),key+' stats');
    expect(panelBody.querySelector('.p-name').textContent===p.name &&
      panelBody.querySelector('.p-en').textContent===p.en.toUpperCase() &&
      panelBody.querySelector('.p-tagline').textContent===p.tagline &&
      panelBody.textContent.includes(p.desc) && panelBody.textContent.includes(p.geology),key+' text');
    expect(!!panelBody.querySelector('.p-simulation')===!!p.comet,key+' demo note');
    for (const link of panelBody.querySelectorAll('.p-subtitle-link')) {
      const target=targetByKey.get(link.dataset.target);
      expect(!link.title && link.getAttribute('aria-label')===target.name+' '+target.en,key+' related body label');
    }
    expect(fpBody.children.length===(key==='sun' ? 4 : 3),key+' features');
    for (const [i,entry] of [...fpBody.children].entries()) {
      const art=entry.querySelector('canvas'), box=art.getBoundingClientRect();
      const head=entry.querySelector('.fp-feature-title');
      const body=entry.querySelector('.fp-feature-desc');
      const f=PLANET_DEFS[key].features[i];
      const en=entry.querySelector('.fp-feature-en');
      expect(f.desc && f.title && f.en && body.textContent===f.desc && head.textContent===f.title &&
        en.textContent===f.en && en.getBoundingClientRect().height===15,key+' caption '+f.key);
      const text=document.createRange();
      text.selectNodeContents(body);
      const lines=[...text.getClientRects()];
      const title=head.getBoundingClientRect(), english=en.getBoundingClientRect();
      expect(art.width===112 && art.height===112 && box.width===56 && box.height===56 &&
        title.left>=box.right+12 && title.left===english.left && title.bottom<english.top &&
        Math.abs(title.top+english.bottom-box.top-box.bottom)<1,key+' bilingual layout');
      counts[0]++;
      if (lines[0].top>=box.bottom+8 && lines.every(r=>Math.abs(r.left-box.left)<1)) counts[1]++;
      const pixels=art.getContext('2d').getImageData(0,0,art.width,art.height).data;
      let hash=1;
      for(const n of pixels) hash=Math.imul(hash,31)+n|0;
      expect(!illustrations.has(hash),key+' duplicate illustration '+i);
      illustrations.add(hash);
    }
  }
  closePanel();closeFeaturePanel();
  featurePanel.inert=true;
  return {problems,counts};
}

// Draw only the gas layer. Transparent parts of its quad must preserve the
// page background even when additive blending is enabled.
function tailChecks() {
  const source=zoomedPlanet.model.userData.tails;
  const isolated=new THREE.Scene();
  const mesh=new THREE.Mesh(source.geometry,source.material);
  mesh.frustumCulled=mesh.matrixAutoUpdate=false;
  mesh.matrix.copy(source.matrixWorld);
  isolated.add(mesh);
  const gl=renderer.getContext(), pixel=new Uint8Array(4);
  function rgba(x,y) {
    const m=mesh.modelViewMatrix;
    const point=new THREE.Vector3(x,y,-.04).multiplyScalar(new THREE.Vector3().setFromMatrixColumn(m,0).length());
    point.add(new THREE.Vector3().setFromMatrixPosition(m)).applyMatrix4(camera.projectionMatrix);
    gl.readPixels((1+point.x)*gl.drawingBufferWidth/2,(1+point.y)*gl.drawingBufferHeight/2,
      1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    return [...pixel];
  }
  try {
    renderer.render(isolated,camera);
    return {coma:rgba(0,0),ion:rgba(1.65,.9),corners:[rgba(-2.5,-2.5),rgba(6.85,4.9),rgba(6.85,-2.5)]};
  } finally {renderer.render(scene,camera);}
}

// Image-backed geometry and true screen resolution, at the closest permitted distance.
function portraitChecks() {
  const p=zoomedPlanet;
  const {body,tails}=p.model.userData;
  const u=body.material.uniforms;
  const maps=new Set([u.albedo.value,u.slopes.value]);
  const data={name:body.name,vertices:body.geometry.attributes.position.count,
    maps:[...maps].map(m=>[m.image.width,m.image.height,
      m.magFilter===THREE.LinearFilter && m.minFilter===THREE.LinearMipmapLinearFilter]),
    calls:renderer.info.render.calls,cache:detailModels.size,owners:orderedTargets.filter(q=>q.model!==q.low).length,
    attached:smallTargets.filter(t=>t.anchor && t.mesh.parent).length,tail:!!tails?.visible,
    tracking:p.mesh.position.distanceTo(focus),points:renderer.info.render.points};
  const gl=renderer.getContext();
  const pixels=new Uint8Array(112*112*4);
  function read(){
    renderer.render(scene,camera);
    gl.readPixels(gl.drawingBufferWidth/2-56,gl.drawingBufferHeight/2-56,112,112,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let bright=0,edges=0;
    for(let i=0;i<pixels.length;i+=4) {
      const value=pixels[i]+pixels[i+1]+pixels[i+2];
      if(value>36) bright++;
      if(i && Math.abs(pixels[i]-pixels[i-4])>1) edges++;
    }
    return {bright,edges};
  }
  data.texture=read();
  data.full=travelScale===1 && renderer.getCurrentViewport(new THREE.Vector4()).z===gl.drawingBufferWidth;
  data.error=gl.getError();
  return data;
}

async function inspect(browser) {
  const {page,loads}=await start(browser);
  const nav=page.locator('#bodies');
  await page.locator('#catalog').click();
  assert.deepEqual(await nav.locator('button').evaluateAll(list=>list.map(b=>b.dataset.key).sort()),[...all].sort());
  assert.ok(await nav.locator('button').evaluateAll(list=>list.every(b=>
    !b.title && b.getAttribute('aria-label')==='查看'+b.textContent+'近景')));
  assert.deepEqual(await nav.locator('[aria-keyshortcuts]').evaluateAll(list=>list.map(b=>
    [Number(b.getAttribute('aria-keyshortcuts')),b.dataset.key]).sort()),all.slice(0,10).map((key,i)=>[i,key]));
  assert.ok(await nav.evaluate(el=>el.scrollHeight===el.clientHeight && el.scrollWidth===el.clientWidth));
  await page.keyboard.press('Escape');
  for (const [width,height] of [[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080]]) {
    await page.setViewportSize({width,height});
    await page.waitForFunction(w=>viewport.x===w,width);
    const {problems,counts}=await page.evaluate(archiveChecks,all);
    assert.deepEqual(problems,[]);
    assert.deepEqual(counts,[76,76]);
    console.log(width+'×'+height,counts[0]+' distinct high-density illustrations, both panels fit, full-width text below each bilingual heading.');
  }
  // Check the continuous spacing adjustment and scrolling on shorter windows.
  for (const height of [721,736,751,640]) {
    await page.setViewportSize({width:1280,height});
    await page.waitForFunction(h=>viewport.y===h,height);
    const fit=await page.evaluate(()=>{
      openPanelForZoom(SUN_DATA);
      const gap=document.getElementById('controls').getBoundingClientRect().top-
        featurePanel.getBoundingClientRect().bottom;
      const overflow=fpBody.scrollHeight>fpBody.clientHeight;
      fpBody.scrollTop=fpBody.scrollHeight;
      const last=fpBody.lastElementChild.getBoundingClientRect().bottom;
      const visible=last<=fpBody.getBoundingClientRect().bottom;
      closeFeaturePanel(); closePanel(); featurePanel.inert=true;
      return {clear:gap>=12,overflow,visible};
    });
    assert.deepEqual(fit,{clear:true,overflow:height<720,visible:true});
  }
  await page.setViewportSize({width:1280,height:720});
  for (const [parent,children] of Object.entries(families)) {
    await page.evaluate(key=>openPanel(targetByKey.get(key)),parent);
    const related=page.locator('.p-subtitle-link');
    assert.deepEqual(await related.evaluateAll(list=>list.map(el=>el.dataset.target)),children);
    for (const child of children) {
      await related.filter({hasText:await page.evaluate(k=>targetByKey.get(k).name,child)}).press('Enter');
      assert.ok(await page.evaluate(k=>planetKey(inspected)===k && !zoomedPlanet && featurePanel.inert,child));
      assert.equal(await related.getAttribute('data-target'),parent);
      await related.press('Space');
      assert.ok(await page.evaluate(k=>planetKey(inspected)===k && paused,parent));
    }
  }
  assert.deepEqual(loads,['overview.glb.js']);
  assert.ok(await page.evaluate(()=>!detailModels.size && !modelRequests.size && renderer.info.render.calls<=36));
  console.log('PASS: all families, keyboard links, one offline map payload and no HD downloads on inspection.');
  for (const key of small) {
    await page.locator('#catalog').click();
    await nav.locator('[data-key="'+key+'"]').click();
    await settled(page,key);
    assert.ok(await page.evaluate(key=>location.hash==='#'+key && inspected===zoomedPlanet &&
      !!zoomedPlanet.model.userData.tails?.visible===!!zoomedPlanet.comet &&
      camDist===closeDistance(zoomedPlanet) && panelBody.scrollTop===0 && fpBody.scrollTop===0,key));
    if (comets.includes(key)) {
      const {coma,ion,corners}=await page.evaluate(tailChecks);
      assert.ok(coma[3]>120 && ion[2]>ion[0],key+' coma and ion tail');
      assert.ok(corners.every(px=>px.every(v=>v<=1)),key+' visible tail quad '+JSON.stringify(corners));
    }
    console.log('Inspecting',key);
    await page.mouse.move(612,332);
    await page.mouse.wheel(0,-900);
    await page.waitForFunction(()=>!nextFrame && camDist===minCloseDistance(zoomedPlanet));
    const data=await page.evaluate(portraitChecks);
    assert.equal(data.name,key);
    assert.ok(data.vertices>=8192 && data.calls<=5 && data.cache<=3 && !data.error,JSON.stringify(data));
    assert.equal(data.maps.length,key==='titan'?1:2);
    assert.ok(data.maps.every(([w,h,filter])=>w>=2048 && h>=1024 && filter),JSON.stringify(data));
    assert.ok(data.owners===1 && data.attached===1 && data.full && !data.tail && data.tracking<1e-6);
    assert.ok(data.texture.bright>9000 && (key==='titan' || data.texture.edges>300),JSON.stringify(data));
    // The comet portrait travels ~7.3× between the tail and the nucleus.
    await page.mouse.wheel(0,comets.includes(key) ? 5600 : 900);
    await page.waitForFunction(()=>!nextFrame && camDist===closeDistance(zoomedPlanet));
  }
  assert.deepEqual(loads.slice(1),small.map(key=>key+'.glb.js'));
  await page.keyboard.press('ArrowRight');
  await settled(page,'sun');
  await page.keyboard.press('ArrowLeft');
  await settled(page,'67p');
  await page.keyboard.press('Escape');
  await settled(page,null);
  assert.ok(await page.evaluate(()=>orderedTargets.every(p=>p.model===p.low && (!p.anchor || !p.mesh.parent))));
  console.log('PASS: fifteen HD targets, 2K mipmapped maps, full resolution, closest zoom, bounded cache and arrow wrap.');
  await page.close();
}

// Use the projected map or host-planet position, not the isolated model.
async function point(page,key,dx=0) {
  return page.evaluate(([key,dx])=>{
    const p=targetByKey.get(key);
    const q=(p.anchor || p.mesh).position.clone().project(camera);
    const x=Math.round((1+q.x)*innerWidth/2)+dx, y=Math.round((1-q.y)*innerHeight/2);
    if (getRayHit(x,y,true)!==p || document.elementFromPoint(x,y)!==canvas) {
      throw Error('Expected '+key+' at '+x+','+y+', hit '+getRayHit(x,y,true)?.en+' in '+document.elementFromPoint(x,y)?.id);
    }
    return [x,y];
  },[key,dx]);
}

async function hover(page,key,dx=0) {
  const position=await point(page,key,dx);
  const text=await page.locator('body').innerText();
  await page.mouse.move(...position);
  assert.equal(await page.evaluate(()=>getComputedStyle(canvas).cursor),'pointer',key);
  assert.equal(await page.locator('body').innerText(),text,key+' hover changed visible text');
  assert.equal(await page.locator('#space[title], [role=tooltip]').count(),0,key);
  return position;
}

async function interactions(browser) {
  const {page,loads}=await start(browser);
  const link=key=>page.locator('[data-target="'+key+'"]');
  const pose=()=>page.evaluate(()=>[rotX,rotY,camDist]);
  const map=await pose();
  // Pull back and rotate to expose all three nuclei and the moons hidden at startup.
  await page.evaluate(()=>{
    rotX=-.4;rotY=2.4;
    camDist=targetDist=190;
    requestScene();
  });
  await settled(page,null);
  for (const key of all) await hover(page,key);
  assert.ok(await page.evaluate(()=>!inspected && !zoomedPlanet));
  await page.evaluate(()=>resetView());
  await settled(page,null);
  assert.deepEqual(await pose(),map);
  console.log('PASS: all 25 targets show a pointer without a tooltip or selection.');

  // A tiny nucleus is selectable within 10 CSS pixels. The tail, empty sky
  // and a moon hidden behind the body must not trigger a satellite visit.
  assert.ok(await page.evaluate(()=>{
    const c=targetByKey.get('halley').comet, u=c.tail.material.uniforms;
    const pick=v=>{
      const q=v.clone().project(camera);
      return getRayHit((1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2,true);
    };
    const outside=c.head.position.clone().addScaledVector(u.antiSun.value,.68*u.tailLen.value);
    const io=targetByKey.get('io');
    const phobos=targetByKey.get('phobos'),q=phobos.anchor.position.clone().project(camera);
    const edge=getRayHit(Math.round((1+q.x)*innerWidth/2)+5,Math.round((1-q.y)*innerHeight/2),true);
    return edge===phobos.parentPlanet && pick(c.head.position)===c.target && pick(outside)!==c.target &&
      pick(io.anchor.position)===io.parentPlanet;
  }));
  const [x,y]=await hover(page,'halley',6);
  await page.mouse.click(x,y);
  await page.waitForFunction(()=>panel.getBoundingClientRect().right===innerWidth-16);
  assert.ok(await page.evaluate(()=>inspected===targetByKey.get('halley') && !zoomedPlanet && featurePanel.inert));
  assert.deepEqual(loads,['overview.glb.js']);
  await page.mouse.wheel(0,-140);
  await settled(page,'halley');
  assert.ok(await page.evaluate(()=>zoomedPlanet.model.userData.tails.visible && !featurePanel.inert));
  await page.mouse.wheel(0,120);
  await settled(page,null);
  assert.deepEqual(await pose(),map);
  assert.ok(await page.evaluate(()=>inspected===targetByKey.get('halley')));
  await page.mouse.dblclick(...await point(page,'phobos',-5));
  await settled(page,'phobos');
  await page.locator('#panel-close').click();
  await page.mouse.click(640,360);
  assert.ok(await page.evaluate(()=>inspected===zoomedPlanet && zoomedPlanet.key==='phobos'));
  console.log('PASS: visible nucleus, projected hit area, hover, occlusion, single/double click and wheel return.');

  await page.keyboard.press('5');
  await settled(page,'jupiter');
  const child=await hover(page,'io');
  await page.mouse.click(...child);
  assert.ok(await page.evaluate(()=>inspected.key==='io' && inspected.parentPlanet===zoomedPlanet &&
    fpBody.querySelector('.fp-feature-title').textContent===PLANET_DEFS.jupiter.features[0].title));
  await page.mouse.wheel(0,-140);
  await settled(page,'io');
  await link('jupiter').click();
  await settled(page,'jupiter');
  await page.mouse.dblclick(...await point(page,'ganymede'));
  await settled(page,'ganymede');
  await link('jupiter').click();
  await settled(page,'jupiter');
  await page.evaluate(()=>{
    rotX+=.1;rotY=.32;
    targetDist=camDist=closeDistance(zoomedPlanet)*.9;
    requestScene();
  });
  const origin=await pose();
  await link('europa').click();
  await settled(page,'europa');
  await page.goBack();
  await settled(page,'jupiter');
  assert.deepEqual(await pose(),origin);
  await page.goForward();
  await settled(page,'europa');
  await link('jupiter').click();
  await settled(page,'jupiter');
  assert.deepEqual(await pose(),origin);
  await page.keyboard.press('Escape');
  await settled(page,null);
  assert.deepEqual(await pose(),map);
  console.log('PASS: planet-view satellite picks, history, parent link and saved camera angles/zoom.');
  await page.close();
}

async function changes(browser) {
  const {page,loads}=await start(browser,'#67p');
  await settled(page,'67p');
  await page.evaluate(keys=>{
    for (const key of keys) zoomToPlanet(targetByKey.get(key));
  },small.slice(0,-1));
  await settled(page,'hale-bopp');
  assert.deepEqual(loads,['overview.glb.js','67p.glb.js','hale-bopp.glb.js']);
  await page.evaluate(async keys=>{
    for (const key of keys) {
      zoomToPlanet(targetByKey.get(key));
      await new Promise(requestAnimationFrame);
    }
  },small.concat(small.slice().reverse()));
  await settled(page,'phobos');
  assert.ok(await page.evaluate(()=>detailModels.size<=3 && renderer.info.memory.textures<=22 &&
    smallTargets.filter(p=>p.anchor && p.mesh.parent).length===1 && inspected===zoomedPlanet &&
    !document.head.querySelector('script[src*=".glb.js"]')));
  console.log('PASS: direct comet entry, coalesced requests and 30 changes during active loading.');
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    await interactions(browser);
    await changes(browser);
    await inspect(browser);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
