// Keep the original two renderers and their .open transitions in sync with navigation.
function openPanel(p,{deferFirstPaint=false}={}) {
  Instruments.dismiss();
  inspected=p;
  requestScene();
  // Record the first click now so a quick zoom can restore its archive.
  // Build the first column at paint time unless a close, new pick or
  // second click has already handled it.
  if (deferFirstPaint && !panelBody.childElementCount) {
    requestAnimationFrame(()=>{
      if (inspected===p && panel.inert) showArchive(p);
    });
  } else showArchive(p);
}

function showArchive(p) {
  // Reset the old content before either panel is rebuilt. A first visit
  // has nothing to scroll and can leave layout to the next paint.
  if (panelBody.childElementCount) panelBody.scrollTop = 0;
  renderPanel(p);
  panel.inert = false;
  document.getElementById('archive').setAttribute('aria-expanded', 'true');
}

function openPanelForZoom(p) {
  if (fpBody.childElementCount) fpBody.scrollTop = 0;
  openPanel(p);
  openFeaturePanel(p);
  featurePanel.inert = false;
}

function closePanel() {
  inspected=null;
  requestScene();
  panel.classList.remove('open');
  panel.inert = true;
  document.getElementById('archive').setAttribute('aria-expanded', 'false');
}

// The original close control and family links have custom styling.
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
