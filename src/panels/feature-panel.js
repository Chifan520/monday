// ── Left panel: planet feature cards ─────────────────────────────────────────
const featurePanel = document.getElementById('feature-panel');
const fpBody = document.getElementById('fp-body');

function illustrationRandom(key) {
  let state=31;
  for (const c of key) state=Math.imul(state,131)+c.charCodeAt(0);
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}

function openFeaturePanel(p) {
  const key = planetKey(p);
  const def = PLANET_DEFS[key];
  const features = def ? def.features : [];
  if (!features.length) { featurePanel.classList.remove('open'); return; }

  fpBody.innerHTML = features.map(f => `
    <div class="fp-feature">
      <div class="fp-feature-header">
        <canvas class="fp-feature-canvas" width="112" height="112" aria-hidden="true"></canvas>
        <div>
          <div class="fp-feature-title">${f.title}</div>
          <div class="fp-feature-en" lang="en">${f.en}</div>
        </div>
      </div>
      <div class="fp-feature-desc">${f.desc}</div>
    </div>`).join('');

  fpBody.querySelectorAll('.fp-feature-canvas').forEach((canvas, i) => {
    // Keep the original illustration coordinates and rasterise at 2× CSS size.
    const ctx=canvas.getContext('2d');
    ctx.scale(canvas.width/48,canvas.height/48);
    def.drawIllo(features[i].key,ctx,48);
  });

  featurePanel.classList.add('open');
}

function closeFeaturePanel() { featurePanel.classList.remove('open'); }
