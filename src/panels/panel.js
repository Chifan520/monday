// One archive for observations and for a single pick in the system map.
function closePanel() {
  const archive=document.getElementById('archive');
  if (panel.contains(document.activeElement)) {
    (zoomedPlanet ? archive : document.getElementById('reset')).focus({preventScroll:true});
  }
  panel.classList.remove('open');
  panel.inert=true;
  archive.setAttribute('aria-expanded','false');
}

function getMoonForPlanet(p) {
  return moonEntries.find(m => m.parentPlanet === p || m.parentPlanetName === (p.en || '')) || null;
}

function getPlanetForMoon(p) {
  if (p.parentPlanet) return p.parentPlanet;
  if (p.parentPlanetName) return planetMeshes.find(pp => pp.en === p.parentPlanetName) || null;
  return null;
}

function renderPanel(p, zoomMode) {
  Instruments.inspect(p);
  openFeaturePanel(p);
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

  if (!zoomMode) {
    const lock = document.createElement('button');
    lock.className='focus-action';
    lock.textContent='观测'+p.name;
    lock.onclick=()=>zoomToPlanet(p);
    panelBody.querySelector('.p-header').appendChild(lock);
  }
  const link = panelBody.querySelector('.p-subtitle-link');
  if (link) {
    link.addEventListener('click', () => {
      if (moon) zoomMode ? switchZoomTarget(moon) : openPanel(moon);
      else if (parentPlanet) zoomMode ? switchZoomTarget(parentPlanet) : openPanel(parentPlanet);
    });
  }

  panel.inert=false;
  panel.classList.add('open');
  document.getElementById('archive').setAttribute('aria-expanded','true');
  document.getElementById('panel-close').focus({preventScroll:true});
  document.getElementById('panel-scroll').scrollTop=0;
}
