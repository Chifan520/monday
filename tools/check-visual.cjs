// Render deterministic reference views with a real WebGL context. Never replace a baseline here.
const { launch,metal,metalInfo } = require('./browser.cjs');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const capture = process.argv.includes('--capture');
const source = capture && process.argv[process.argv.indexOf('--capture')+1];
const url = pathToFileURL(source || path.join(root,'solar-system.html')).href;
const reference = path.join(root,'doc/design/reference');
const output = fs.mkdtempSync(path.join(os.tmpdir(),'monday-visual-'));
const cases = [
  ['overview',1440,900,''],
  ['sun',1440,900,'#sun'],
  ['earth',1440,900,''],
  ['saturn',1440,900,'#saturn'],
  ['desktop-wide',1920,1080,''],
  ['archive',1440,900,''],
  ['belt',1920,1080,''],
  ['enceladus',1440,900,'#enceladus'],
  ['67p',1440,900,'#67p'],
  ['67p-nucleus',1440,900,'#67p']
];

async function compare(page, name, actual) {
  const expected = fs.readFileSync(path.join(reference,name+'.png'));
  const delta = await page.evaluate(async ([a,b])=>{
    async function pixels(data) {
      const img=new Image();
      img.src='data:image/png;base64,'+data;
      await img.decode();
      const c=document.createElement('canvas');
      c.width=img.naturalWidth;
      c.height=img.naturalHeight;
      if(c.width!==innerWidth || c.height!==innerHeight) throw Error('截图尺寸发生变化');
      const g=c.getContext('2d');
      g.drawImage(img,0,0);
      return g.getImageData(0,0,c.width,c.height).data;
    }
    const before=await pixels(a), after=await pixels(b);
    let changed=0;
    for(let i=0;i<before.length;i+=4){
      if (Math.abs(before[i]-after[i])>26 || Math.abs(before[i+1]-after[i+1])>26 ||
        Math.abs(before[i+2]-after[i+2])>26) changed++;
    }
    return changed/(before.length/4);
  },[expected.toString('base64'),actual.toString('base64')]);
  console.log(name,(delta*100).toFixed(3)+'% changed');
  if(delta>.008) process.exitCode=1;
}

async function check(browser,[name,width,height,hash]) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,
    reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if (m.type()==='error') errors.push(m.text()); });
  page.on('request',r=>{ if (/^https?:/.test(r.url())) errors.push(r.url()); });
  try {
    page.setDefaultTimeout(14000);
    await page.context().setOffline(true);
    await page.clock.setFixedTime(new Date('2026-12-17T08:12:40Z'));
    await page.addInitScript(()=>{
      let seed=4924;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      // Capture the final positions without caching text at a fractional step of the slide.
      // The interaction suite uses the unmodified transitions.
      const still=new CSSStyleSheet();
      still.replaceSync('#panel,#feature-panel { transition: none !important }');
      document.adoptedStyleSheets=[...document.adoptedStyleSheets,still];
    });
    await page.goto(url+hash);
    await page.waitForFunction(()=>ready && paused && !fly && !modelRequests.size && notice.hidden);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    });
    if (name==='67p-nucleus') {
      await page.evaluate(()=>{
        camDist=targetDist=minCloseDistance(zoomedPlanet);
        requestScene();
      });
    } else if (name==='belt') {
      // An almost edge-on map puts the nearer arc between the Sun and the camera.
      await page.evaluate(()=>{
        camDist=targetDist=45.5;
        rotX=.025;
        rotY=-1.66;
        openPanel(MOON_DATA);
      });
    } else if (name==='archive' || name==='earth') {
      const {x,y}=await page.evaluate(()=>{
        const p=planetMeshes.find(p=>p.en==='Earth').mesh.position.clone().project(camera);
        return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2};
      });
      if (name==='archive') await page.mouse.click(x,y);
      else await page.mouse.dblclick(x,y);
    }
    await page.mouse.move(1,1);
    const near=!!hash || name==='earth';
    const details=near || name==='archive' || name==='belt';
    await page.waitForFunction(({near,details})=>!fly && !modelRequests.size && notice.hidden &&
      !!zoomedPlanet===near && panel.classList.contains('open')===details &&
      featurePanel.classList.contains('open')===near,{near,details});
    await page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    });
    const issues=await page.evaluate(({near,details,name,key})=>{
      const problems=[];
      const box=s=>document.querySelector(s).getBoundingClientRect();
      const style=s=>getComputedStyle(document.querySelector(s));
      const left=box('#feature-panel'), right=box('#panel');
      if (style('body').backgroundColor!=='rgb(0, 0, 5)' || style('#hud').fontSize!=='11px' ||
        style('#controls').fontSize!=='10px' || !style('body').fontFamily.includes('Courier New')) {
        problems.push('初版底色与字体');
      }
      if (document.querySelector('[role=tab],[data-section],.sections') ||
        document.querySelector('.window:not([hidden])')) problems.push('多余的标签页或菜单');
      if (details) {
        if (right.right!==innerWidth-16 || right.top!==92 || right.width!==320 || right.bottom>innerHeight-16 ||
            panelBody.clientHeight!==panelBody.scrollHeight || panelBody.querySelectorAll('.p-stat').length!==6 ||
            !panelBody.querySelector('.p-tagline') || panelBody.querySelectorAll('.p-section').length!==3)
          problems.push('右侧资料尺寸或完整性');
        if (style('.p-name').fontSize!=='24px' || style('.p-section p').fontSize!=='11px')
          problems.push('资料原版字号');
      } else if (right.left<innerWidth) problems.push('全景自动打开了资料');
      if (!near) {
        if (zoomedPlanet || !orbitLines.visible || detailModels.size || left.right>0)
          problems.push('全景或单击错误进入近景');
        const expected=name==='belt' ? 'MOON' : 'EARTH';
        if (details && panelBody.querySelector('.p-en').textContent!==expected) problems.push('全景资料目标不符');
      } else {
        const {x,y,size}=framing();
        if (planetKey(zoomedPlanet)!==key) problems.push('观测目标');
        if (left.left!==16 || left.top!==right.top || left.width!==260 || left.bottom>innerHeight-16 ||
            fpBody.clientHeight!==fpBody.scrollHeight || fpBody.children.length!==PLANET_DEFS[key].features.length ||
            box('.fp-feature-canvas').width!==56) problems.push('左侧图鉴尺寸或完整性');
        if (x-size/2<=left.right || x+size/2>=right.left || y-size/2<0 || y+size/2>innerHeight)
          problems.push('面板遮挡近景');
        const centre=zoomedPlanet.mesh.position.clone().project(camera);
        const px=(1+centre.x)*innerWidth/2,py=(1-centre.y)*innerHeight/2;
        const dx=name==='67p' ? -.216 : 0;
        const dy=name==='67p' ? .123 : name==='enceladus' ? -.062 : 0;
        if (Math.abs(px-x-size*dx)>1 || Math.abs(py-y-size*dy)>1) problems.push('近景取景位置');
        if (key==='67p') {
          const full=name==='67p';
          const distance=full?closeDistance(zoomedPlanet):minCloseDistance(zoomedPlanet);
          if (zoomedPlanet.model.userData.tails.visible!==full || camDist!==distance)
            problems.push('彗尾与彗核镜距');
        }
      }
      return problems;
    },{near,details,name,key:hash.slice(1)||name});
    assert.deepEqual(issues,[],name+' '+issues.join('、'));
    if (metal) await metalInfo(page);
    const image=await page.screenshot({path:path.join(output,name+'.png'),animations:'disabled'});
    assert.deepEqual(errors,[]);
    if (!capture) await compare(page,name,image);
  } finally { await page.close(); }
}

(async()=>{
  console.log('本次截图',output);
  const browser=await launch();
  try { for(const item of cases) await check(browser,item); }
  finally { await browser.close(); }
  if (process.exitCode) console.error('画面超出容差，请复查上述目录中的截图和视觉约束。');
})().catch(err=>{console.error(err);process.exitCode=1;});
