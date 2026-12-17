// Illustrated feature entries are part of the same scrolling archive on every screen.
const fpBody = document.getElementById('fp-body');
function openFeaturePanel(p) {
  const def = PLANET_DEFS[planetKey(p)];
  const features = def ? def.features : [];
  document.getElementById('feature-panel').hidden=!features.length;

  fpBody.innerHTML = features.map(f => `
    <div class="fp-feature">
      <div class="fp-feature-header">
        <canvas class="fp-feature-canvas" width="48" height="48"></canvas>
        <div class="fp-feature-title">${f.title}</div>
      </div>
      <div class="fp-feature-desc">${f.desc}</div>
    </div>`).join('');

  fpBody.querySelectorAll('.fp-feature-canvas').forEach((canvas, i) => {
    if (def) def.drawIllo(features[i].key, canvas.getContext('2d'), 48);
  });
}
