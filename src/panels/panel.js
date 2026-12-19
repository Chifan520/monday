// One continuous archive in both camera modes. Resolve links at click time:
// the archive may remain visible after the camera has returned to the map.
const SECTIONS={
  star:['恒星概述','内部结构与太阳活动','恒星物理数据'],
  rocky:['行星概述','地形与地质','行星物理数据'],
  gas:['行星概述','大气与内部结构','行星物理数据'],
  ice:['行星概述','大气与冰幔','行星物理数据'],
  moon:['卫星概述','地貌与演化','卫星物理数据'],
  comet:['彗星概述','彗核与彗尾','轨道与物理数据']
};

function renderPanel(p) {
  const titles=SECTIONS[p.kind];
  const links=p.parentPlanet ? [p.parentPlanet] : (p.moons || []);
  const multi=links.length>1;
  const related=links.map(t=>
    `<span class="p-subtitle-link" data-target="${planetKey(t)}" aria-label="${t.name} ${t.en}">${t.name}${multi ? '' : ' '+t.en.toUpperCase()}</span>`
  ).join('');
  panelBody.innerHTML = `
    <div class="p-header">
      <div class="p-name-row">
        <span class="p-name">${p.name}</span>
        ${multi ? '' : related}
      </div>
      <div class="p-en">${p.en.toUpperCase()}</div>
      ${multi ? '<div class="p-moons">'+related+'</div>' : ''}
      <div class="p-tagline">${p.tagline}</div>
    </div>
    <div class="p-section">
      <div class="p-section-title">${titles[0]}</div>
      <p>${p.desc}</p>
    </div>
    <div class="p-section">
      <div class="p-section-title">${titles[1]}</div>
      <p>${p.geology}</p>
    </div>
    <div class="p-section">
      <div class="p-section-title">${titles[2]}</div>
      <div class="p-stats">
        ${p.stats.map(s => `
          <div class="p-stat">
            <div class="p-stat-label">${s.label}</div>
            <div class="p-stat-value">${s.value}</div>
          </div>`).join('')}
      </div>
      ${p.kind==='comet' ? '<p class="p-simulation">轨道参数为近似值。画面中的路径、彗尾比例和活动强度为演示效果。</p>' : ''}
    </div>`;

  for (const link of panelBody.querySelectorAll('.p-subtitle-link')) {
    enablePanelButton(link);
    link.onclick=event=>{
      const from=planetKey(p);
      switchZoomTarget(targetByKey.get(link.dataset.target));
      if (event.detail===0) {
        const back=panelBody.querySelector('[data-target="'+from+'"]');
        back?.focus({preventScroll:true});
      }
    };
  }
  panel.classList.add('open');
}
