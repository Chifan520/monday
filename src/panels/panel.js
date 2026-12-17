// ── Shared planet detail panel renderer ──────────────────────────────────────
// Single source of truth for the right-panel HTML. Both overview "click" and
// zoom-mode open through renderPanel(), differing only in the navigation link
// callback (switch panel vs switch zoom target).
//
// Depends on globals defined elsewhere: panel, panelBody, moonEntries,
// planetMeshes, openPanel (overview.js), switchZoomTarget (zoom.js).

function getMoonForPlanet(p) {
  return moonEntries.find(m => m.parentPlanet === p || m.parentPlanetName === (p.en || '')) || null;
}

function getPlanetForMoon(p) {
  if (p.parentPlanet) return p.parentPlanet;
  if (p.parentPlanetName) return planetMeshes.find(pp => pp.en === p.parentPlanetName) || null;
  return null;
}

function renderPanel(p, zoomMode) {
  const moon = getMoonForPlanet(p);
  const parentPlanet = getPlanetForMoon(p);

  let subtitleHTML = '';
  if (moon) {
    subtitleHTML = `<button class="p-subtitle-link" data-target="moon">月球 MOON</button>`;
  } else if (parentPlanet) {
    subtitleHTML = `<button class="p-subtitle-link" data-target="planet">${parentPlanet.name} ${parentPlanet.en.toUpperCase()}</button>`;
  }

  panelBody.innerHTML = `
    <div class="p-header">
      <div class="p-name-row">
        <span class="p-name">${p.name}</span>
        ${subtitleHTML}
      </div>
      <div class="p-en">${p.en.toUpperCase()}</div>
      <div class="p-tagline">${p.tagline}</div>
    </div>
    <div class="p-section">
      <div class="p-section-title">概述</div>
      <p>${p.desc}</p>
    </div>
    <div class="p-section">
      <div class="p-section-title">地形与地质</div>
      <p>${p.geology}</p>
    </div>
    <div class="p-section">
      <div class="p-section-title">天体物理数据</div>
      <div class="p-stats">
        ${p.stats.map(s => `
          <div class="p-stat">
            <div class="p-stat-label">${s.label}</div>
            <div class="p-stat-value">${s.value}</div>
          </div>`).join('')}
      </div>
    </div>`;

  const link = panelBody.querySelector('.p-subtitle-link');
  if (link) {
    link.addEventListener('click', () => {
      if (moon) zoomMode ? switchZoomTarget(moon) : openPanel(moon);
      else if (parentPlanet) zoomMode ? switchZoomTarget(parentPlanet) : openPanel(parentPlanet);
    });
  }

  panel.classList.add('open');
  document.getElementById('panel-scroll').scrollTop=0;
}
