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
  ['overview',1440,900,''],
  ['earth',1440,900,'#earth'],
  ['saturn',1440,900,'#saturn'],
  ['desktop-wide',1920,1080,''],
  ['archive',1440,900,'#earth']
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
    if (name==='archive') await page.locator('#archive').click();
    await page.mouse.move(1,1);
    const issues=await page.evaluate(({key,name})=>{
      const problems=[];
      const box=s=>document.querySelector(s).getBoundingClientRect();
      const root=getComputedStyle(document.documentElement);
      const tokens={space:'#000005',label:'#7894ba',text:'#bed4e6',accent:'#6dbcb7'};
      for (const [token,value] of Object.entries(tokens)) {
        if (root.getPropertyValue('--'+token).trim()!==value) problems.push('色板 '+token);
      }
      const top=box('header').bottom, bottom=box('footer').top;
      const shown=s=>[...document.querySelectorAll(s)].filter(n=>n.getClientRects().length);
      if (shown('.window').length!==(name==='archive'?1:0)) problems.push('默认窗口或档案状态异常');
      if (box('header').height>58 || box('footer').height>48) problems.push('常驻栏高度超限');
      if (key==='overview') {
        if (zoomedPlanet || !orbitLines.visible || detailModels.size) problems.push('全景入口');
        if (shown('button').length>2) problems.push('全景常驻操作过多');
      } else {
        const {x,y,size}=framing();
        if (planetKey(zoomedPlanet)!==key) problems.push('观测目标');
        if (y+size/2>bottom || y-size/2<top || x-size/2<0 || x+size/2>innerWidth) problems.push('星体越界');
        if (name==='archive') {
          const r=box('#panel');
          if (r.width>302 || r.height>innerHeight*.46 || r.right>=innerWidth || r.top<=0) problems.push('档案过大或贴边');
          if (r.left<x+size/2 && r.top<y+size/2) problems.push('档案遮挡星体');
        } else if(Math.abs(x-innerWidth/2)>1 || Math.abs(y-innerHeight/2)>1) problems.push('近景未居中');
      }
      return problems;
    },{key:hash.slice(1)||'overview',name});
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
