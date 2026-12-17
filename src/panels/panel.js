// One small, paged archive for both system-map picks and close-ups.
const sections=[...document.querySelectorAll('.sections button')];
function closePanel() {
  if (panel.hidden) return;
  const archive=document.getElementById('archive');
  if (panel.contains(document.activeElement)) {
    (zoomedPlanet ? archive : document.getElementById('catalog')).focus({preventScroll:true});
  }
  panel.hidden=true;
  fitObservation();
  panel.inert=true;
  archive.setAttribute('aria-expanded','false');
}

function renderPanel(p, zoomMode) {
  Instruments.dismiss();
  Instruments.inspect(p);
  panel.classList.toggle('left',!zoomMode && p.mesh.position.clone().project(camera).x>0);
  panel.querySelector('.p-name').textContent=p.name;
  panel.querySelector('.p-en').textContent=p.en.toUpperCase();

  const other=p.parentPlanet || moonEntries.find(m=>m.parentPlanet===p);
  const link=panel.querySelector('.p-subtitle-link');
  link.hidden=!other;
  if (other) {
    link.textContent=other.name+' '+other.en.toUpperCase();
    link.onclick=()=>zoomMode ? switchZoomTarget(other) : openPanel(other);
  }
  const action=panel.querySelector('.focus-action');
  action.hidden=zoomMode;
  action.onclick=()=>zoomToPlanet(p);
  const features=document.getElementById('feature-panel');
  let illustrated=false;
  function show(section) {
    for (const button of sections) button.setAttribute('aria-pressed',String(button.dataset.section===section));
    if (section==='features' && !illustrated) {
      openFeaturePanel(p);
      illustrated=true;
    }
    features.hidden=section!=='features';
    panelBody.hidden=!features.hidden;
    if (section==='stats') {
      panelBody.innerHTML=p.stats.map(s=>`
        <div class="p-stat"><span class="p-stat-label">${s.label}</span><span class="p-stat-value">${s.value}</span></div>
      `).join('');
    } else if (features.hidden) {
      panelBody.textContent=section==='description' ? p.desc : p.geology;
    }
    document.getElementById('panel-scroll').scrollTop=0;
  }
  for (const button of sections) button.onclick=()=>show(button.dataset.section);
  show('description');
  panel.inert=false;
  panel.hidden=false;
  fitObservation();
  document.getElementById('archive').setAttribute('aria-expanded',String(zoomMode));
  document.getElementById('panel-close').focus({preventScroll:true});
}
