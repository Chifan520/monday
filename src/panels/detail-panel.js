// Keep the original two renderers and their .open transitions in sync with navigation.
function openPanel(p) {
  Instruments.dismiss();
  inspected=p;
  requestScene();
  renderPanel(p, !!zoomedPlanet);
  panel.inert = false;
  panelBody.scrollTop = 0;
  const link = panelBody.querySelector('.p-subtitle-link');
  if (link) enablePanelButton(link);
  document.getElementById('archive').setAttribute('aria-expanded', 'true');
}

function openPanelForZoom(p) {
  openPanel(p);
  openFeaturePanel(p);
  featurePanel.inert = false;
  fpBody.scrollTop = 0;
}

function closePanel() {
  inspected=null;
  requestScene();
  panel.classList.remove('open');
  panel.inert = true;
  document.getElementById('archive').setAttribute('aria-expanded', 'false');
}

// The original close control and Earth/Moon links have custom styling.
function enablePanelButton(element) {
  element.setAttribute('role', 'button');
  element.tabIndex = 0;
  element.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      element.click();
    }
  });
}
