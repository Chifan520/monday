// The GLBs supply meshes, UVs and PBR maps. The same day/night shader runs on both LODs.
// Albedo and city-light samples are intentionally combined in display space for the exhibit.
const SolarMaterials = (() => {
  const vertex = `
    varying vec2 vUv;
    varying vec3 vN, vEye, vLight, vOffset;
    uniform float portrait;
    void main() {
      vec4 pos = modelViewMatrix * vec4(position, 1.);
      vN = normalMatrix * normal;
      vEye = -pos.xyz;
      vUv = uv;
      vOffset = mat3(modelViewMatrix) * position / length(modelViewMatrix[0].xyz);
      vec3 sun = -(mat3(viewMatrix) * modelMatrix[3].xyz);
      vec3 studio = normalize(vec3(-.84,.44,.52));
      vLight = mix(sun / max(.001,length(sun)),studio,portrait);
      gl_Position = projectionMatrix * pos;
    }
  `;
  const header = `
    varying vec2 vUv;
    varying vec3 vN, vEye, vLight, vOffset;
    uniform sampler2D albedo;
    uniform vec3 air;
    uniform float time;
  `;
  const globe = header + `
    #ifdef EARTH
      uniform sampler2D cities, terrain, roughness;
    #endif
    void main() {
      vec3 n = normalize(vN);
      vec3 l = normalize(vLight);
      vec3 v = normalize(vEye);
      vec3 tex = texture2D(albedo,vUv).rgb;
      #ifdef EARTH
        l = normalize(vec3(l.xy,l.z*.49));
        vec3 slope = texture2D(terrain,vUv).rgb*2.-1.;
        vec3 right = normalize(cross(dFdy(vEye),n)*dFdx(vUv.x) + cross(n,dFdx(vEye))*dFdy(vUv.x));
        n = normalize(n + (right*slope.x + cross(n,right)*slope.y)*.32);
      #endif
      float mu = dot(n,l);
      float day = smoothstep(-.085,.15,mu);
      float rim = pow(1.-clamp(dot(v,n),0.,1.),3.);
      float sun = .145 + day*(.15+.72*sqrt(max(0.,mu)));
      vec3 color = tex * sun * vec3(1.,.989,.976);
      #ifdef EARTH
        float water = smoothstep(.1,.8,1.-texture2D(roughness,vUv).g) * smoothstep(.0,.22,tex.b-tex.r);
        float spec = pow(max(0.,dot(reflect(-l,n),v)),45.);
        color += vec3(.25,.34,.39)*spec*water*day;
        vec3 night = texture2D(cities,vUv).rgb;
        color += (1.-day)*night*vec3(1.65,1.38,1.08);
      #endif
      color += air * (rim*.52 + .035) * (.18 + day);
      color += vec3(.012,.019,.04)*(1.-day);
      gl_FragColor = vec4(color,1.);
    }`;
  const sun = header + `
    void main() {
      vec3 c = texture2D(albedo,vUv).rgb;
      float detail = texture2D(albedo, vUv*vec2(3.,2.) + vec2(.003*time,0.)).g;
      float x = clamp(c.g*1.20 + .39*detail - .27,0.,1.);
      float limb = clamp(dot(normalize(vEye),normalize(vN)),0.,1.);
      vec3 hot = mix(vec3(.96,.20,.015),vec3(1.,.96,.64),x);
      gl_FragColor = vec4(hot * (.8+.2*sqrt(limb)) + vec3(.15,.19,.055)*pow(1.-limb,5.),1.);
    }`;
  const rings = header + `
    void main() {
      vec4 t = texture2D(albedo,vUv);
      vec3 l = normalize(vLight);
      float along = max(0.,-dot(vOffset,l));
      float light = smoothstep(.91,1.04,length(vOffset+along*l));
      vec3 dust = pow(t.rgb, vec3(.69))*vec3(1.29,1.17,.96);
      gl_FragColor = vec4(dust * (.13+.87*light),min(1.,t.a*1.15));
    }`;
  const clouds = header + `
    void main() {
      vec4 t = texture2D(albedo,vUv);
      float day = smoothstep(-.12,.4,dot(normalize(vN),normalize(vLight)));
      gl_FragColor = vec4(vec3(.95,.97,1.)*(.07+.93*day), .87*t.a);
    }`;
  const atmosphere = header + `
    void main() {
      float fresnel = 1. - abs(dot(normalize(vN),normalize(vEye)));
      float bright = smoothstep(-.45,.46,dot(normalize(vN),normalize(vLight)));
      gl_FragColor=vec4(air, (.09+.91*bright)*(.58-.58*pow(fresnel,3.)));
    }`;
  const tint = {earth:0x459cff, venus:0xe4ab55, mars:0xbe7142, jupiter:0xab8252,
    saturn:0xdcb779, uranus:0x58c6c7, neptune:0x4c85f7};
  const time = {value:0};

  function model(key, meshes, high) {
    const suffix = high ? '' : '_low';
    const body = meshes[key+suffix];
    const group = new THREE.Group();
    const portrait = {value:0};
    const air = {value:new THREE.Color(tint[key] || 0)};
    function shade(mesh, fragment, options) {
      const base = mesh.material;
      const uniforms = {portrait, time, air, albedo:{value:base.map}};
      const earth = fragment === globe && key === 'earth' && high;
      if (earth) {
        uniforms.cities = {value:base.emissiveMap};
        uniforms.terrain = {value:base.normalMap};
        uniforms.roughness = {value:base.roughnessMap};
      }
      mesh.material = new THREE.ShaderMaterial({
        uniforms, vertexShader:vertex, fragmentShader:fragment,
        defines:earth ? {EARTH:1} : {}, extensions:{derivatives:earth}, ...options
      });
      base.dispose();
      group.add(mesh);
    }
    shade(body, key==='sun' ? sun : globe);
    group.userData = {body, portrait};
    const translucent = {transparent:true, depthWrite:false};
    if (key==='saturn') {
      shade(meshes['rings'+suffix], rings, {...translucent,side:THREE.DoubleSide});
    }
    if (high && key==='earth') {
      shade(meshes.clouds, clouds, translucent);
      group.userData.clouds = meshes.clouds;
    }
    if (high && key==='sun') {
      const arcs = meshes.prominences;
      arcs.material.dispose();
      arcs.material = new THREE.MeshBasicMaterial({...translucent, opacity:.43, color:0xff7b2a,
        blending:THREE.AdditiveBlending});
      group.add(arcs);
      group.userData.arcs = arcs;
    }
    if (high && tint[key]) {
      const shell = new THREE.Mesh(body.geometry, new THREE.ShaderMaterial({
        uniforms:{air,portrait}, vertexShader:vertex, fragmentShader:atmosphere, ...translucent,
        side:THREE.BackSide, blending:THREE.AdditiveBlending
      }));
      shell.scale.setScalar(key==='earth' ? 1.026 : 1.014);
      shell.renderOrder=2;
      group.add(shell);
    }
    return group;
  }

  // Local additive scattering replaces a full-screen, multi-pass blur.
  function corona() {
    const c = document.createElement('canvas');
    c.width=c.height=512;
    const ctx=c.getContext('2d');
    const g=ctx.createRadialGradient(256,256,0,256,256,256);
    for (const [r,color] of [[0,'#ffe899'],[.19,'#ffcf69'],[.205,'#ffac3aa0'],
      [.235,'#ff94194d'],[.33,'#ff72132a'],[.54,'#ed461417'],[1,'#ff580000']]) g.addColorStop(r,color);
    ctx.fillStyle=g;
    ctx.fillRect(0,0,512,512);
    return new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
  }
  return {model,corona,time};
})();
