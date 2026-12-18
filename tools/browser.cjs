// Opt into real Metal for measurements and like-for-like image comparisons.
// Keep the same Playwright headless shell for both rendering paths.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const metal=process.env.METAL;
assert.ok(!metal || metal==='1' || metal==='trace','Use METAL=1 or METAL=trace');

function launch() {
  if (!metal) return chromium.launch({headless:true});
  return chromium.launch({
    headless:true,ignoreDefaultArgs:['--enable-unsafe-swiftshader'],
    args:['--enable-gpu','--use-angle=metal','--disable-software-rasterizer']
  });
}

// Check both the browser compositor and this page's actual WebGL context.
async function metalInfo(page) {
  const browser=page.context().browser();
  const session=await browser.newBrowserCDPSession();
  try {
    const {gpu}=await session.send('SystemInfo.getInfo');
    const device=await page.evaluate(()=>{
      const gl=renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
      return {gpu:ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
        buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    });
    assert.match(gpu.auxAttributes.glRenderer,/ANGLE Metal Renderer/);
    assert.match(device.gpu,/ANGLE Metal Renderer/);
    assert.equal(gpu.featureStatus.gpu_compositing,'enabled');
    assert.equal(gpu.featureStatus.webgl,'enabled');
    return {...device,chromium:browser.version()};
  } finally { await session.detach(); }
}

module.exports={launch,metal,metalInfo};
