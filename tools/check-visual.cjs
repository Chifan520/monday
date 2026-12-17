// Render deterministic reference views with a real WebGL context. Never replace a baseline here.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const url = pathToFileURL(path.join(root,'solar-system.html')).href;
const reference = path.join(root,'doc/design/reference');
const output = fs.mkdtempSync(path.join(os.tmpdir(),'monday-visual-'));
const capture = process.argv.includes('--capture');
const cases = [
  ['earth',1440,900,''],
  ['overview',1440,900,'#overview'],
  ['saturn',1440,900,'#saturn'],
  ['mobile-earth',390,844,'']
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
    reducedMotion:'reduce',hasTouch:width<700,isMobile:width<700});
  try {
    page.setDefaultTimeout(14000);
    await page.context().setOffline(true);
    await page.clock.setFixedTime(new Date('2026-12-17T08:12:40Z'));
    await page.addInitScript(()=>{
      let seed=4924;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
    await page.goto(url+hash);
    await page.waitForFunction(()=>ready && paused && !fly && !modelRequests.size && notice.hidden);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    });
    const issues=await page.evaluate(key=>{
      const problems=[];
      const box=s=>document.querySelector(s).getBoundingClientRect();
      const root=getComputedStyle(document.documentElement);
      const tokens={space:'#06090d',panel:'#10151b',paper:'#edece6',muted:'#a0a8af',gold:'#dfbf8c'};
      for (const [token,value] of Object.entries(tokens)) {
        if (root.getPropertyValue('--'+token).trim()!==value) problems.push('色板 '+token);
      }
      const top=box('header').bottom, bottom=box('footer').top;
      if(key==='overview') {
        if (zoomedPlanet || !orbitLines.visible) problems.push('全景入口');
      } else {
        const info=box('#subject'), {x,y,size}=framing();
        const button=box('#bodies [aria-pressed=true]'), rail=box('#bodies');
        if (planetKey(zoomedPlanet)!==key) problems.push('默认观测目标');
        if (info.top<top || info.bottom>bottom || info.left<0) problems.push('读数越界');
        if (button.left<rail.left-1 || button.right>rail.right+1) problems.push('当前天体不可见');
        if (y+size/2>bottom || y-size/2<top) problems.push('星体越界');
        if (stacked() ? info.top<y+size/2 : info.right>x-size/2) problems.push('星体与文字重叠');
      }
      return problems;
    },hash.slice(1)||'earth');
    assert.deepEqual(issues,[],name+' '+issues.join('、'));
    const image=await page.screenshot({path:path.join(output,name+'.png')});
    if (!capture) await compare(page,name,image);
  } finally { await page.close(); }
}

(async()=>{
  console.log('本次截图',output);
  const browser=await chromium.launch({headless:true});
  try { for(const item of cases) await check(browser,item); }
  finally { await browser.close(); }
  if (process.exitCode) console.error('画面超出容差，请复查上述目录中的截图和视觉约束。');
})().catch(err=>{console.error(err);process.exitCode=1;});
