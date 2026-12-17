// The GLBs supply meshes, UVs and PBR maps. The same day/night shader runs on both LODs.
// Albedo and city-light samples are intentionally combined in display space for the exhibit.
const SolarMaterials = (() => {
  const vertex = `
    varying vec2 vUv;
    varying vec3 vN, vEye, vLight, vOffset;
    #ifdef SATURN
      varying vec3 localSun, localPoint;
    #endif
    uniform float portrait;
    void main() {
      vec4 pos = modelViewMatrix * vec4(position, 1.);
      vN = normalMatrix * normal;
      vEye = -pos.xyz;
      vUv = uv;
      vOffset = mat3(modelViewMatrix) * position / length(modelViewMatrix[0].xyz);
      vec3 sun = -(mat3(viewMatrix) * modelMatrix[3].xyz);
      #ifdef BLUE_PLANET
        vec3 studio = normalize(vec3(-.85,.48,-.095));
      #else
        vec3 studio = normalize(vec3(-.84,.44,.29));
      #endif
      vLight = mix(sun / max(.001,length(sun)),studio,portrait);
      #ifdef SATURN
        localSun=normalize(vLight * mat3(modelViewMatrix));
        localPoint=position;
      #endif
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
    #ifdef DETAIL
      ${SolarDynamics.field}
    #endif
    #ifdef GAS
      ${SolarDynamics.gas}
    #endif
    #ifdef ROCK
      ${SolarDynamics.rock}
    #endif
    #ifdef SATURN
      varying vec3 localSun,localPoint;
      uniform sampler2D ringMap;
    #endif
    #ifdef EARTH
      uniform sampler2D cities, terrain, roughness, cloudMap;
    #endif
    void main() {
      vec3 n = normalize(vN);
      vec3 l = normalize(vLight);
      vec3 v = normalize(vEye);
      #ifdef GAS
        vec3 tex=atmosphereMap(vUv);
      #else
        vec3 tex = texture2D(albedo,vUv).rgb;
      #endif
      #ifdef ROCK
        n=relief(n,tex);
        #ifdef MARS
          tex=dust(tex,vUv);
        #else
          // Slow raking light reveals the changing crater shadows.
          l=normalize(l+vec3(0.,.10*sin(time*.47),.13*sin(time*.32)));
          tex=(tex-.34)*1.13+.34;
        #endif
      #endif
      #ifdef EARTH
        vec3 slope = texture2D(terrain,vUv).rgb*2.-1.;
        vec3 right = normalize(cross(dFdy(vEye),n)*dFdx(vUv.x) + cross(n,dFdx(vEye))*dFdy(vUv.x));
        n = normalize(n + (right*slope.x + cross(n,right)*slope.y)*.32);
      #endif
      float mu = dot(n,l);
      float day = smoothstep(-.085,.15,mu);
      float rim = pow(1.-clamp(dot(v,n),0.,1.),3.);
      float sun = .087 + day*(.13+.84*sqrt(max(0.,mu)));
      vec3 color = tex * sun * vec3(1.,.989,.976);
      #ifdef SATURN
        // Trace towards the sun through the same four bands as the visible rings.
        float t=-localPoint.y/max(.001,abs(localSun.y))*sign(localSun.y);
        float r=length(localPoint.xz+t*localSun.xz);
        float u=(r-1.17)/1.20;
        float shadow=texture2D(ringMap,vec2(clamp(u,.0,1.),.5)).a;
        if (t>0. && u>0. && u<.983 && (u<.683 || u>.704)) color*=1.-.52*shadow*day;
      #endif
      #ifdef EARTH
        float water = smoothstep(.1,.8,1.-texture2D(roughness,vUv).g) * smoothstep(.0,.22,tex.b-tex.r);
        float spec = pow(max(0.,dot(reflect(-l,n),v)),62.);
        // Cold skylight on the continents, warm lights on the night side.
        float land = dot(tex,vec3(.26,.60,.14));
        vec3 ground = mix(tex,vec3(land),.29)*vec3(.85,.93,1.02);
        color = ground*(.038+day*(.055+.94*pow(max(0.,mu),.72)));
        float shade=texture2D(cloudMap,wind(vUv)+vec2(-.002,.002)).a;
        color *= 1.-.39*shade*day;
        color += vec3(.63,.73,.85)*spec*water*day;
        vec3 night = texture2D(cities,vUv).rgb;
        color += (1.-day)*night*vec3(1.94,1.56,1.12);
        color += vec3(.005,.012,.026)*(1.-day);
        color += (air*vec3(.85,.89,.94)+vec3(.32,.22,.07)*rim)*rim*(.07+day*.95);
      #else
        color += air * (rim*.43 + .026) * (.13 + day);
        color += vec3(.01,.015,.025)*(1.-day);
      #endif
      gl_FragColor = vec4(color,1.);
    }`;
  const sun = header + `
    #ifdef DETAIL
      ${SolarDynamics.field}
      ${SolarDynamics.solar}
    #endif
    void main() {
      float limb = clamp(dot(normalize(vEye),normalize(vN)),0.,1.);
      #ifdef DETAIL
        gl_FragColor=vec4(photosphere(vUv,limb),1.);
      #else
        vec3 c = texture2D(albedo,vUv).rgb;
        float detail = texture2D(albedo, vUv*vec2(3.,2.) + vec2(.003*time,0.)).g;
        float x = clamp(c.g*1.20 + .39*detail - .27,0.,1.);
        vec3 hot = mix(vec3(.96,.20,.015),vec3(1.,.96,.64),x);
        gl_FragColor = vec4(hot * (.8+.2*sqrt(limb)) + vec3(.15,.19,.055)*pow(1.-limb,5.),1.);
      #endif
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
    ${SolarDynamics.field}
    void main() {
      vec2 uv=wind(vUv);
      float density = texture2D(albedo,uv).a;
      float day = smoothstep(-.12,.5,dot(normalize(vN),normalize(vLight)));
      vec3 cloud = vec3(.94,.97,1.)*(.035+.96*day);
      // Diffuse light inside isolated storm cells, masked by the cloud texture.
      float cell=sin(uv.x*75.39822+uv.y*28.)*sin(uv.y*54.-uv.x*18.84956);
      float flash=pow(.5+.5*sin(time*3.6+uv.x*43.98230+uv.y*49.),22.);
      cloud+=vec3(.37,.59,1.)*smoothstep(.78,.995,cell)*flash*(1.-day);
      gl_FragColor = vec4(cloud, (.56+.41*day)*density);
    }`;
  const atmosphere = header + `
    void main() {
      #ifdef BLUE_PLANET
        // Perpendicular ray distance in planet radii. Fade to zero before the outer shell.
        vec3 view = normalize(vEye);
        vec3 tangent = vOffset-view*dot(view,vOffset);
        float h = max(length(tangent)*1.18-1.,0.);
        float light = max(dot(normalize(tangent),normalize(vLight)),0.);
        float core = exp(-h*135.);
        float haze = exp(-h*27.)*smoothstep(0.,.14,.18-h);
        vec3 scatter = (vec3(.17,.51,1.)+vec3(.63,.49,.25)*core)*core;
        scatter += vec3(.15,.37,.66)*haze;
        vec3 halo = scatter*(.04+.91*light*light);
        float alpha = min(1.,halo.b);
        gl_FragColor = vec4(halo/max(alpha,.0001),alpha);
      #else
      float fresnel = 1. - abs(dot(normalize(vN),normalize(vEye)));
      float bright = smoothstep(-.45,.46,dot(normalize(vN),normalize(vLight)));
      gl_FragColor=vec4(air, (.09+.91*bright)*(.58-.58*pow(fresnel,3.)));
      #endif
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
    const gas = high && ['jupiter','saturn','neptune','uranus','venus'].includes(key);
    const rock = high && ['mercury','moon','mars'].includes(key);
    const noiseMap = {value:high && (gas || key==='sun' || key==='mars') ? SolarDynamics.noiseMap() : null};
    // Put the mapped storms on the sunlit side without touching the camera.
    if (high && key==='jupiter') group.rotation.y=-.47;
    if (high && key==='neptune') group.rotation.y=-.74;
    function shade(mesh, fragment, options) {
      const base = mesh.material;
      const uniforms = {portrait, time, air, noiseMap, albedo:{value:base.map}};
      const defines = {};
      if (key==='earth') defines.BLUE_PLANET=1;
      if (high && mesh===body) {
        defines.DETAIL=1;
        defines[key.toUpperCase()]=1;
        if (gas) defines.GAS=1;
        if (rock) defines.ROCK=1;
        if (key==='saturn') uniforms.ringMap={value:meshes.rings.material.map};
      }
      const earth = fragment === globe && key === 'earth' && high;
      if (earth) {
        uniforms.cities = {value:base.emissiveMap};
        uniforms.terrain = {value:base.normalMap};
        uniforms.roughness = {value:base.roughnessMap};
        uniforms.cloudMap = {value:meshes.clouds.material.map};
      }
      mesh.material = new THREE.ShaderMaterial({
        uniforms, vertexShader:vertex, fragmentShader:fragment,
        defines, extensions:{derivatives:earth || rock}, ...options
      });
      base.dispose();
      group.add(mesh);
    }
    shade(body, key==='sun' ? sun : globe);
    group.userData = {body, portrait};
    const translucent = {transparent:true, depthWrite:false};
    if (key==='saturn') {
      if (high) meshes.rings.material.map.anisotropy=4;
      shade(meshes['rings'+suffix], rings, {...translucent,side:THREE.DoubleSide});
      if (high) group.add(SolarDynamics.ice(time));
    }
    if (high && key==='earth') {
      shade(meshes.clouds, clouds, translucent);
      group.add(SolarDynamics.aurora(time));
    }
    if (high && key==='sun') {
      SolarDynamics.prominences(meshes.prominences,time);
      const rim=new THREE.Mesh(body.geometry,new THREE.ShaderMaterial({
        uniforms:{time,portrait,noiseMap},vertexShader:vertex,
        fragmentShader:header+SolarDynamics.field+SolarDynamics.corona,
        ...translucent,side:THREE.BackSide,blending:THREE.AdditiveBlending
      }));
      rim.scale.setScalar(1.26);
      group.add(meshes.prominences,rim);
    }
    if (high && tint[key]) {
      const shell = new THREE.Mesh(body.geometry, new THREE.ShaderMaterial({
        uniforms:{air,portrait}, vertexShader:vertex, fragmentShader:atmosphere, ...translucent,
        defines:key==='earth' ? {BLUE_PLANET:1} : {},
        side:THREE.BackSide, blending:key==='earth' ? THREE.NormalBlending : THREE.AdditiveBlending
      }));
      shell.scale.setScalar(key==='earth' ? 1.18 : 1.014);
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
