// ── Shared texture & noise utilities ─────────────────────────────────────────
// Loaded FIRST (before data.js / planets / zoom / overview) so every module
// can rely on these globals regardless of script order.

// ── Texture generator (canvas-based, no external images) ─────────────────────
function makeTexture(fn, size) {
  const c = document.createElement('canvas'); c.width = c.height = size || 256;
  fn(c.getContext('2d'), c.width);
  return new THREE.CanvasTexture(c);
}

function noiseTexture(baseHex, bands) {
  return makeTexture((ctx, S) => {
    const base = new THREE.Color(baseHex);
    ctx.fillStyle = `rgb(${~~(base.r*255)},${~~(base.g*255)},${~~(base.b*255)})`;
    ctx.fillRect(0, 0, S, S);
    bands.forEach(([col, alpha, cnt]) => {
      for (let i = 0; i < cnt; i++) {
        const y = Math.random() * S, h = Math.random() * 12 + 2;
        ctx.fillStyle = `rgba(${col},${alpha})`;
        ctx.fillRect(0, y, S, h);
      }
    });
    for (let i = 0; i < 3000; i++) {
      const x = Math.random()*S, y = Math.random()*S;
      ctx.fillStyle = `rgba(255,255,255,${Math.random()*0.06})`;
      ctx.fillRect(x, y, 1, 1);
    }
  });
}

// ── Procedural noise helpers ──────────────────────────────────────────────────
function vnoise(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const fade = t => t * t * (3 - 2 * t);
  const hash = (a, b) => Math.sin(a * 127.1 + b * 311.7 + seed * 74.3) * 43758.5453 % 1;
  const lerp = (a, b, t) => a + (b - a) * fade(t);
  return lerp(
    lerp(hash(ix, iy),   hash(ix+1, iy),   fx),
    lerp(hash(ix, iy+1), hash(ix+1, iy+1), fx),
    fy
  );
}

// Fractal Brownian Motion — stack octaves of vnoise
function fbm(x, y, seed, oct = 5) {
  let v = 0, amp = 0.5, freq = 1, max = 0;
  for (let i = 0; i < oct; i++) {
    v   += vnoise(x * freq, y * freq, seed + i) * amp;
    max += amp; freq *= 2.1; amp *= 0.5;
  }
  return v / max;
}

// ── Glow sprite helper ────────────────────────────────────────────────────────
// Builds a radial-gradient canvas texture: bright centre → fully transparent edge.
function makeGlowSprite(r, g, b, size) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0,   `rgba(${r},${g},${b},1)`);
  grad.addColorStop(0.2, `rgba(${r},${g},${b},0.6)`);
  grad.addColorStop(0.5, `rgba(${r},${g},${b},0.12)`);
  grad.addColorStop(1,   `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(size);
  return sprite;
}

// ── Cloud texture for Earth (shared, generated once) ─────────────────────────
function makeCloudTex(size) {
  const c = document.createElement('canvas'); c.width = c.height = size || 512;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(c.width, c.width);
  for (let y = 0; y < c.width; y++) for (let x = 0; x < c.width; x++) {
    const n = fbm(x / c.width * 6, y / c.width * 6, 99, 4);
    const a = n > 0.5 ? (n - 0.5) * 3 : 0;
    const i4 = (y * c.width + x) * 4;
    img.data[i4]=255; img.data[i4+1]=255; img.data[i4+2]=255; img.data[i4+3]=Math.min(255, a*255);
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const dynamicCloudTex = makeCloudTex(512);

// ── Fresnel atmosphere rim ────────────────────────────────────────────────────
// ShaderMaterial glowing at the silhouette (transparent centre) — applied to a
// sphere slightly larger than the planet to fake atmospheric scattering.
function makeFresnelMaterial(color, opts) {
  opts = opts || {};
  const intensity = opts.intensity != null ? opts.intensity : 0.9;
  const power     = opts.power     != null ? opts.power     : 3.0;
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor:     { value: new THREE.Color(color) },
      uIntensity: { value: intensity },
      uPower:     { value: power },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float rim = pow(1.0 - abs(dot(vView, vNormal)), uPower);
        gl_FragColor = vec4(uColor, rim * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
  });
}

// Convenience: sphere slightly larger than the planet, pre-wired with fresnel.
function makeAtmosphereMesh(r, color, opts) {
  opts = opts || {};
  const scale = opts.scale != null ? opts.scale : 1.14;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(r * scale, 48, 48),
    makeFresnelMaterial(color, opts)
  );
  mesh.renderOrder = 1;
  return mesh;
}

// ── Procedural planet textures (overview mode) ────────────────────────────────
const textures = {
  // ── Sun: convection cells + sunspots + limb darkening ──────────────────────
  sun: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const nx = x / S * 6, ny = y / S * 6;
      const n1 = fbm(nx, ny, 0, 6);
      const n2 = fbm(nx + 3.1, ny + 1.7, 42, 4);
      const cell = Math.abs(Math.sin((n1 - n2) * Math.PI * 4));
      const dx = (x/S - 0.5) * 2, dy = (y/S - 0.5) * 2;
      const dist = Math.sqrt(dx*dx + dy*dy);
      const limb = 1 - dist * dist * 0.6;
      const heat = (cell * 0.7 + n1 * 0.3) * limb;
      const r = Math.min(255, 180 + heat * 75);
      const g = Math.min(255, heat * heat * 180);
      const b = Math.min(60,  heat * 30);
      const i4 = (y * S + x) * 4;
      d[i4]   = r; d[i4+1] = g; d[i4+2] = b; d[i4+3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    for (let s = 0; s < 8; s++) {
      const sx = S * (0.2 + Math.random() * 0.6), sy = S * (0.2 + Math.random() * 0.6);
      const r  = 3 + Math.random() * 8;
      const g  = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0,   'rgba(20,5,0,0.9)');
      g.addColorStop(0.5, 'rgba(80,20,0,0.6)');
      g.addColorStop(1,   'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI*2); ctx.fill();
    }
  }, 1024),

  // ── Mercury: cratered grey rock ────────────────────────────────────────────
  mercury: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = fbm(x/S*5, y/S*5, 10);
      const v = Math.round(90 + n * 80);
      const i4 = (y * S + x) * 4;
      d[i4] = v + 10; d[i4+1] = v; d[i4+2] = v - 8; d[i4+3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    for (let c = 0; c < 40; c++) {
      const cx = Math.random()*S, cy = Math.random()*S, r = 2 + Math.random()*14;
      const g = ctx.createRadialGradient(cx,cy,0,cx,cy,r);
      g.addColorStop(0,   'rgba(40,35,30,0.7)');
      g.addColorStop(0.7, 'rgba(80,75,65,0.3)');
      g.addColorStop(1,   'rgba(160,155,140,0.4)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fill();
    }
  }, 512),

  // ── Venus: thick swirling sulphur cloud bands ──────────────────────────────
  venus: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const ny = y / S;
      const warp = fbm(x/S*3, ny*3, 20) * 0.3;
      const band = Math.sin((ny + warp) * Math.PI * 8) * 0.5 + 0.5;
      const n = fbm(x/S*4, ny*4, 21);
      const v = band * 0.6 + n * 0.4;
      const i4 = (y * S + x) * 4;
      d[i4]   = Math.min(255, 180 + v * 60);
      d[i4+1] = Math.min(255, 130 + v * 50);
      d[i4+2] = Math.min(255, 30  + v * 20);
      d[i4+3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 512),

  // ── Earth: oceans + continents + clouds ────────────────────────────────────
  earth: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = fbm(x/S*4, y/S*4, 30, 6);
      const pole = Math.abs(y/S - 0.5) * 2;
      const i4 = (y * S + x) * 4;
      if (n > 0.52) {
        const h = (n - 0.52) * 10;
        if (pole > 0.82) { d[i4]=220;d[i4+1]=235;d[i4+2]=255; }
        else if (h < 0.2) { d[i4]=210;d[i4+1]=190;d[i4+2]=130; }
        else { d[i4]=30+h*40;d[i4+1]=90+h*30;d[i4+2]=20; }
      } else {
        const deep = 1 - n / 0.52;
        d[i4]=10;d[i4+1]=40+deep*40;d[i4+2]=100+deep*60;
      }
      d[i4+3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const c = fbm(x/S*5+10, y/S*5, 99, 4);
      if (c > 0.58) {
        const a = (c - 0.58) * 5 * 0.7;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, 1024),

  // ── Mars: rusty dunes + polar ice ─────────────────────────────────────────
  mars: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n  = fbm(x/S*5, y/S*5, 40, 6);
      const n2 = fbm(x/S*12, y/S*12, 41, 3);
      const pole = Math.abs(y/S - 0.5) * 2;
      const i4 = (y * S + x) * 4;
      if (pole > 0.88) { d[i4]=230;d[i4+1]=220;d[i4+2]=210;d[i4+3]=255; continue; }
      const v = n * 0.7 + n2 * 0.3;
      d[i4]   = Math.min(255, 160 + v * 60);
      d[i4+1] = Math.min(255, 60  + v * 40);
      d[i4+2] = Math.min(255, 20  + v * 15);
      d[i4+3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle='rgba(80,30,10,0.5)'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(S*0.2,S*0.48); ctx.bezierCurveTo(S*0.4,S*0.45,S*0.6,S*0.52,S*0.8,S*0.49); ctx.stroke();
  }, 1024),

  // ── Jupiter: turbulent banded atmosphere + GRS ────────────────────────────
  jupiter: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const bandCols = [[200,150,100],[180,120,70],[220,180,130],[160,100,60],[230,200,150],[140,80,50]];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const ny = y / S;
      const warp = fbm(x/S*2, ny*2, 50) * 0.08;
      const bi = Math.floor(((ny + warp) * 12) % bandCols.length);
      const [br,bg,bb] = bandCols[((bi % bandCols.length) + bandCols.length) % bandCols.length];
      const n = fbm(x/S*8, ny*8, 51, 3) * 30;
      const i4 = (y * S + x) * 4;
      d[i4]=br+n;d[i4+1]=bg+n*0.7;d[i4+2]=bb+n*0.4;d[i4+3]=255;
    }
    ctx.putImageData(img, 0, 0);
    const gx = S*0.35, gy = S*0.52, gr = S*0.09;
    for (let r = gr; r > 0; r -= 0.5) {
      const t = r / gr;
      ctx.strokeStyle = `rgba(${160+t*40},${40+t*20},${20},${0.15})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(gx, gy, r*1.7, r, 0, 0, Math.PI*2); ctx.stroke();
    }
    ctx.fillStyle='rgba(180,55,35,0.5)';
    ctx.beginPath(); ctx.ellipse(gx, gy, gr*1.4, gr*0.7, 0, 0, Math.PI*2); ctx.fill();
  }, 1024),

  // ── Saturn: subtle pale bands ─────────────────────────────────────────────
  saturn: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const ny = y / S;
      const warp = fbm(x/S*2, ny*2, 60) * 0.05;
      const band = Math.sin((ny + warp) * Math.PI * 14) * 0.5 + 0.5;
      const n = fbm(x/S*5, ny*5, 61) * 0.3;
      const v = band * 0.5 + n + 0.3;
      const i4 = (y * S + x) * 4;
      d[i4]=Math.min(255,180+v*50);d[i4+1]=Math.min(255,155+v*40);d[i4+2]=Math.min(255,90+v*20);d[i4+3]=255;
    }
    ctx.putImageData(img, 0, 0);
  }, 512),

  // ── Uranus: featureless haze with faint banding ───────────────────────────
  uranus: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = fbm(x/S*3, y/S*3, 70, 3) * 0.15;
      const i4 = (y * S + x) * 4;
      d[i4]=110+n*40;d[i4+1]=195+n*30;d[i4+2]=200+n*20;d[i4+3]=255;
    }
    ctx.putImageData(img, 0, 0);
  }, 256),

  // ── Neptune: deep blue with faint storm wisps ─────────────────────────────
  neptune: makeTexture((ctx, S) => {
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n  = fbm(x/S*4, y/S*4, 80, 5);
      const n2 = fbm(x/S*8, y/S*8, 81, 3);
      const i4 = (y * S + x) * 4;
      d[i4]=20+n*30;d[i4+1]=50+n*60;d[i4+2]=160+n*60;d[i4+3]=255;
      if (n2 > 0.65) { const a=(n2-0.65)*3; d[i4]+=a*80;d[i4+1]+=a*80;d[i4+2]+=a*40; }
    }
    ctx.putImageData(img, 0, 0);
  }, 512),
};
