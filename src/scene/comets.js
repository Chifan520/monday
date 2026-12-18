// ── Comets ────────────────────────────────────────────────────────────────────
function cometTailGeometry() {
  const segs = 24, pos = [], idx = [];
  for (const plane of [0, 1]) {
    const start = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      pos.push(u, -1, plane, u, 1, plane);
      if (i < segs) {
        const a = start + i * 2, b = a + 2;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  // The vertices encode ribbon parameters, not scene positions. The mesh
  // transform below bounds both ribbons for Three's ordinary frustum test.
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1);
  return geo;
}
const sharedCometTailGeo = cometTailGeometry();
const cometAnti = new THREE.Vector3();
const cometVel = new THREE.Vector3();

const COMETS = [];
function buildComets(parts) {
  for (const data of COMET_ARCHIVES) {
    const c=comet(parts[data.key+'_low'].geometry,...data.path);
    c.target=SmallWorlds.register(data.key,{...data,kind:'comet',r:.18},c.head);
    c.target.comet=c;
    COMETS.push(c);
    updateComet(c,0);
  }
}

function comet(geometry,perihelion,aphelion,inclination,phase,speed) {
  const a = (perihelion + aphelion) / 2;
  const e = (aphelion - perihelion) / (aphelion + perihelion);

  const head = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xccddff }));
  head.scale.setScalar(.18);
  system.add(head);

  const tailMat = new THREE.ShaderMaterial({
    uniforms: {
      headPos: { value: new THREE.Vector3() },
      antiSun: { value: new THREE.Vector3(1, 0, 0) },
      lag: { value: new THREE.Vector3(0, 0, 1) },
      tailLen: { value: 0 },
      activity: { value: 0 },
      systemOpacity
    },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform vec3 headPos, antiSun, lag;
      uniform float tailLen;
      varying vec3 vRibbon;
      void main() {
        float u=position.x, v=position.y;
        float dust=position.z;
        // The ion stream stays radial. Slow dust curves behind the nucleus.
        float lengthScale=mix(1.,.78,dust);
        vec3 center=headPos+tailLen*(antiSun*u*lengthScale + lag*(.42*dust*u*u));
        vec3 direction=antiSun*lengthScale+lag*(.84*u*dust);
        vec3 side=cross(direction,normalize(cameraPosition-center));
        side/=max(.001,length(side));
        float width=mix(.16+.26*u,.21+1.18*u,dust);
        vRibbon=vec3(u,v,dust);
        gl_Position=projectionMatrix*viewMatrix*vec4(center+side*(v*width),1.);
      }`,
    fragmentShader: `
      uniform float activity, systemOpacity;
      varying vec3 vRibbon;
      void main() {
        float u=vRibbon.x, v=abs(vRibbon.y), dust=vRibbon.z;
        float along=smoothstep(.0,.045,u)*pow(max(0.,1.-u),1.45);
        float across=exp(-v*v*mix(7.,4.2,dust))*(1.-smoothstep(.8,1.,v));
        vec3 tint=mix(vec3(.38,.73,1.),vec3(.74,.58,.38),dust);
        gl_FragColor=vec4(tint,activity*systemOpacity*along*across);
      }`
  });
  const tail = new THREE.Mesh(sharedCometTailGeo, tailMat);
  system.add(tail);

  return {head,tail,a,e,inclination,start:phase,phase,speed};
}

function cometPosition(c, phase, out) {
  const r = c.a * (1 - c.e * c.e) / (1 + c.e * Math.cos(phase));
  const x = r * Math.cos(phase);
  const z = r * Math.sin(phase);
  out.set(x,Math.sin(c.inclination)*z,Math.cos(c.inclination)*z);
  return r;
}

function updateComet(c, dt60) {
  c.phase += c.speed * (1+c.e*Math.cos(c.phase))**2 * .5 * dt60;
  const r = cometPosition(c, c.phase, c.head.position);
  c.target.mesh.position.copy(c.head.position);
  cometPosition(c, c.phase + 0.01, cometVel);
  cometVel.sub(c.head.position).negate();
  cometAnti.copy(c.head.position).normalize();
  cometVel.addScaledVector(cometAnti, -cometVel.dot(cometAnti));
  if (cometVel.lengthSq() > 1e-8) cometVel.normalize();
  else cometVel.set(0, 0, 1);
  const u = c.tail.material.uniforms;
  u.headPos.value.copy(c.head.position);
  u.antiSun.value.copy(cometAnti);
  u.lag.value.copy(cometVel);
  u.tailLen.value = THREE.MathUtils.clamp(220 / Math.max(14, r), 2.5, 16);
  u.activity.value = (1-THREE.MathUtils.smoothstep(r, 18, 155)) * .68;
  c.tail.visible=u.activity.value>0;
  c.tail.position.copy(c.head.position);
  // The curved dust path stays inside the ion tail length. Allow the
  // full half-width at the outer edge so a tail may enter before its head.
  c.tail.scale.setScalar(u.tailLen.value+1.39);
}
