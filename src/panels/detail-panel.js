// ── Right panel: planet detail / stats (zoom mode entry) ─────────────────────
// Delegates to the shared renderer in panel.js; differs from the overview click
// only in the navigation-link callback (switch zoom target vs switch panel).

function openPanelForZoom(p) {
  renderPanel(p, true);
}
