// The GLBs supply meshes, UVs and PBR maps. The same day/night shader runs on both LODs.
// Albedo and city-light samples are intentionally combined in display space for the exhibit.
const SolarMaterials = (() => {
  const vertex = `
    varying vec2 vUv;
    varying vec3 vN, vEye, vLight, vOffset;
    #ifdef BLOCKERS
      uniform vec3 illumination;
    #endif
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
      #ifdef BLOCKERS
        vLight=illumination;
      #endif
      #ifdef SATURN
        localSun=normalize(vLight * mat3(modelViewMatrix));
        localPoint=position;
      #endif
      gl_Position = projectionMatrix * pos;
    }
  `;
  const header = `
    ${Eclipses.fragment}
    varying vec2 vUv;
    varying vec3 vN, vEye, vLight, vOffset;
    uniform sampler2D albedo, overviewMap;
    uniform vec3 air;
    uniform float time, detail, visibility, sceneLight;
    // Both LODs run the same program. At the ends of the blend only one
    // texture is sampled. The wide map stays resident during the transition.
    vec4 surface(vec2 uv) {
      if (detail<=0.) return texture2D(overviewMap,uv);
      vec4 fine=texture2D(albedo,uv);
      if (detail>=1.) return fine;
      return mix(texture2D(overviewMap,uv),fine,detail);
    }
  `;
  const globe = header + `
    ${SolarDynamics.field}
    #ifdef GAS
      ${SolarDynamics.gas}
    #endif
    #ifdef ROCK
      ${SolarDynamics.rock}
    #endif
    #ifdef SATURN
      varying vec3 localSun,localPoint;
      uniform sampler2D ringMap;
      uniform float portrait;
    #endif
    #ifdef EARTH
      uniform sampler2D cities, cloudMap, wideCities, wideClouds, terrain, roughness;
    #endif
    void main() {
      vec3 n = normalize(vN);
      vec3 l = normalize(vLight);
      vec3 v = normalize(vEye);
      #ifdef GAS
        vec3 tex=atmosphereMap(vUv);
      #else
        vec3 tex = surface(vUv).rgb;
      #endif
      #ifdef ROCK
        n=relief(n,tex);
        #ifdef MARS
          tex=dust(tex,vUv);
        #else
          // Slow raking light reveals the changing crater shadows.
          vec3 rake=vec3(0.,.10*sin(time*.47),.13*sin(time*.32));
          #ifdef MOON
            rake*=mix(1.65,1.,detail);
          #endif
          l=normalize(l+rake);
          tex=(tex-.34)*1.13+.34;
        #endif
      #endif
      #ifdef EARTH
        if (detail>0.) {
          vec3 slope = texture2D(terrain,vUv).rgb*2.-1.;
          vec3 right = normalize(cross(dFdy(vEye),n)*dFdx(vUv.x) + cross(n,dFdx(vEye))*dFdy(vUv.x));
          n = normalize(n + (right*slope.x + cross(n,right)*slope.y)*(.32*detail));
        }
      #endif
      float mu = dot(n,l);
      float day = smoothstep(-.085,.15,mu);
      float rim = pow(1.-clamp(dot(v,n),0.,1.),3.);
      // At conjunction the large foreground discs still need enough reflected
      // light for a viewer to follow their markings. Keep portraits unchanged.
      float fill=(1.-sceneLight)*(1.-smoothstep(-.98,-.70,dot(normalize(vLight),v)));
      float sun = .087 + .075*fill + day*(.13+.84*sqrt(max(0.,mu)));
      vec3 color = tex * sun * vec3(1.,.989,.976);
      #ifdef SATURN
        // Trace towards the sun through the same four bands as the visible rings.
        // In portrait mode, prevent shallow view-space angles from stretching
        // ring shadows across the visible pole or snapping at ring edge-on.
        vec3 ls = normalize(localSun);
        float sy = abs(ls.y);
        // A floor above .7 would send the ray through the empty region
        // inside the rings at nearly every portrait angle.
        float minSy = mix(.04, .43, portrait);
        // Keep the azimuth and hemisphere while bounding the elevation.
        float height=max(sy,minSy);
        float horizontal=sqrt(max(0.,1.-height*height)/max(.00001,1.-sy*sy));
        vec3 trace=vec3(ls.x*horizontal,ls.y<0. ? -height : height,ls.z*horizontal);
        float t = -localPoint.y / trace.y;
        float r = length(localPoint.xz + t * trace.xz);
        float u = (r - 1.17) / 1.20;
        float ringAlpha = texture2D(ringMap, vec2(clamp(u, .0, 1.), .5)).a;
        float inRing = smoothstep(0., .018, u) * (1. - smoothstep(.965, .983, u));
        float cassini = 1. - smoothstep(.675, .685, u) * (1. - smoothstep(.702, .712, u));
        float outerGap = 1. - smoothstep(.931,.935,u) * (1. - smoothstep(.939,.943,u));
        float graze = smoothstep(.04, mix(.14, .55, portrait), sy);
        if (t > 0.) color *= 1. - mix(.52,.38,portrait)*ringAlpha*inRing*cassini*outerGap*graze*day;
      #endif
      color += air * (rim*.43 + .026) * (.13 + day);
      color += vec3(.01,.015,.025)*(1.-day);
      #ifdef EARTH
        vec2 uv=wind(vUv);
        if (detail<1.) {
          float shade=texture2D(wideClouds,uv+vec2(-.013,.009)).r;
          color*=1.-.42*shade*day;
          vec3 lights=max(vec3(.0),texture2D(wideCities,vUv).rgb-.036);
          color+=lights*vec3(3.2,2.48,1.45)*(1.-day);
          color+=air*rim*(.18+.42*day);
        }
        if (detail>0.) {
          float water=smoothstep(.1,.8,1.-texture2D(roughness,vUv).g)*smoothstep(.0,.22,tex.b-tex.r);
          float spec=pow(max(0.,dot(reflect(-l,n),v)),62.);
          float land=dot(tex,vec3(.26,.60,.14));
          vec3 ground=mix(tex,vec3(land),.29)*vec3(.85,.93,1.02);
          vec3 fine=ground*(.038+day*(.055+.94*pow(max(0.,mu),.72)));
          float shade=texture2D(cloudMap,uv+vec2(-.002,.002)).r;
          fine*=1.-.39*shade*day;
          fine+=vec3(.63,.73,.85)*spec*water*day;
          fine+=(1.-day)*texture2D(cities,vUv).rgb*vec3(1.94,1.56,1.12);
          fine+=vec3(.005,.012,.026)*(1.-day);
          fine+=(air*vec3(.85,.89,.94)+vec3(.32,.22,.07)*rim)*rim*(.07+day*.95);
          color=mix(color,fine,detail);
        }
      #endif
      #ifdef BLOCKERS
        float shadow=transmission(vOffset,normalize(vLight));
        #ifdef MOON
          // The eclipsed limb retains relief in soft, copper-coloured light.
          color*=mix(vec3(1.),vec3(.52,.28,.15),(1.-shadow)*day);
        #else
          color*=mix(1.,shadow,day);
        #endif
      #endif
      float highlights=smoothstep(.4,1.12,dot(color,vec3(.21,.72,.07)));
      color*=mix(.87-.11*highlights,1.,sceneLight);
      gl_FragColor = vec4(color,1.)*visibility;
    }`;
  const sun = header + `
    ${SolarDynamics.field}
    ${SolarDynamics.solar}
    void main() {
      float limb = clamp(dot(normalize(vEye),normalize(vN)),0.,1.);
      gl_FragColor=vec4(photosphere(vUv,limb),1.)*visibility;
    }`;
  const rings = header + `
    void main() {
      vec4 t = texture2D(albedo,vUv);
      vec3 l = normalize(vLight);
      float along = max(0.,-dot(vOffset,l));
      float light = smoothstep(.91,1.04,length(vOffset+along*l));
      vec3 dust = pow(t.rgb, vec3(.69))*vec3(1.29,1.17,.96);
      gl_FragColor = vec4(dust * (.13+.87*light)*mix(.84,1.,sceneLight),min(1.,t.a*1.15)*visibility);
    }`;
  const clouds = header + `
    ${SolarDynamics.field}
    void main() {
      vec2 uv=wind(vUv);
      float density = surface(uv).r;
      float day = smoothstep(-.12,.5,dot(normalize(vN),normalize(vLight)));
      vec3 cloud = vec3(.94,.97,1.)*(.035+.96*day);
      cloud*=mix(1.,transmission(vOffset,normalize(vLight)),day);
      // Diffuse light inside isolated storm cells, masked by the cloud texture.
      float cell=sin(uv.x*75.39822+uv.y*28.)*sin(uv.y*54.-uv.x*18.84956);
      float phase=time*1.71+uv.x*43.98230+uv.y*49.;
      float flash=pow(.5+.5*sin(phase),95.)+.52*pow(.5+.5*sin(phase-.64),140.);
      cloud+=vec3(.09,.16,.27)*(1.-day)*(1.-detail);
      float thunder=smoothstep(mix(.28,.71,detail),.995,cell)*smoothstep(.08,.46,density);
      cloud+=vec3(.55,.75,1.13)*thunder*flash*(1.-day);
      gl_FragColor = vec4(cloud*mix(.91,1.,sceneLight), (.56+.41*day)*density*visibility);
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
      gl_FragColor.a*=detail;
    }`;
  const tint = {earth:0x459cff, venus:0xe4ab55, mars:0xbe7142, jupiter:0xab8252,
    saturn:0xdcb779, uranus:0x58c6c7, neptune:0x4c85f7};
  const time = {value:0};
  // The Sun remains centred when scrolling the whole map. Use its apparent
  // size even before a portrait starts, and share it across both meshes.
  const solarView = {value:0};
  // Close-ups borrow these resident resources while blending in finer maps.
  const noiseMap = {value:SolarDynamics.noiseMap(),shared:true};
  const translucent = {transparent:true, depthWrite:false};

  function addAtmosphere(key,group) {
    if (!tint[key]) return;
    const {body,portrait,detail}=group.userData;
    const air=body.material.uniforms.air;
    const shell = new THREE.Mesh(body.geometry, new THREE.ShaderMaterial({
      uniforms:{air,portrait,detail}, vertexShader:vertex, fragmentShader:atmosphere, ...translucent,
      defines:key==='earth' ? {BLUE_PLANET:1} : {},
      side:THREE.BackSide, blending:key==='earth' ? THREE.NormalBlending : THREE.AdditiveBlending
    }));
    shell.scale.setScalar(key==='earth' ? 1.18 : 1.014);
    shell.renderOrder=2;
    group.add(shell);
    return shell;
  }

  function model(key, meshes, overview) {
    const high = !!overview;
    const suffix = high ? '' : '_low';
    const body = meshes[key+suffix];
    const group = new THREE.Group();
    const portrait = {value:0};
    const detail = {value:0};
    const visibility = {value:1};
    const layers = {portrait,detail,visibility,time,sceneLight:key==='sun' ? solarView : portrait};
    const count=key==='moon' ? 1 : SATELLITE_ORBITS[key[0].toUpperCase()+key.slice(1)]?.length;
    const eclipse=high ? overview.userData.eclipse : count && Eclipses.create(count);
    const air = {value:new THREE.Color(tint[key] || 0)};
    const gas = ['jupiter','saturn','neptune','uranus','venus'].includes(key);
    const rock = ['mercury','moon','mars'].includes(key);
    function shade(mesh, fragment, options) {
      const base = mesh.material;
      const uniforms = {...layers,air,noiseMap,albedo:{value:base.map}};
      const wide=high ? overview.getObjectByName(mesh.name+'_low').material.uniforms : uniforms;
      uniforms.overviewMap={value:wide.albedo.value,shared:true};
      const defines = {};
      if (eclipse && (mesh===body || fragment===clouds)) {
        Object.assign(uniforms,eclipse);
        defines.BLOCKERS=count;
      }
      if (key==='earth') defines.BLUE_PLANET=1;
      if (mesh===body) {
        defines[key.toUpperCase()]=1;
        if (gas) defines.GAS=1;
        if (rock) defines.ROCK=1;
        if (key==='saturn') uniforms.ringMap={value:meshes['rings'+suffix].material.map};
      }
      const earth = fragment === globe && key === 'earth';
      if (earth) {
        uniforms.cities = {value:base.emissiveMap};
        uniforms.cloudMap = {value:meshes['clouds'+suffix].material.map};
        uniforms.wideCities={value:wide.cities.value,shared:true};
        uniforms.wideClouds={value:wide.cloudMap.value,shared:true};
        uniforms.terrain = {value:base.normalMap};
        uniforms.roughness = {value:base.roughnessMap};
      }
      mesh.material = new THREE.ShaderMaterial({
        uniforms, vertexShader:vertex, fragmentShader:fragment,
        defines, extensions:{derivatives:earth || rock}, ...options
      });
      base.dispose();
      group.add(mesh);
    }
    shade(body, key==='sun' ? sun : globe);
    group.userData = {body, eclipse, ...layers};
    if (key==='saturn') {
      if (high) meshes.rings.material.map.anisotropy=4;
      shade(meshes['rings'+suffix], rings, {...translucent,side:THREE.DoubleSide});
      group.add(SolarDynamics.ice(layers,high));
    }
    if (key==='earth') {
      shade(meshes['clouds'+suffix], clouds, translucent);
      group.add(SolarDynamics.aurora(layers,high));
    }
    if (key==='sun') {
      const arcs=meshes['prominences'+suffix];
      SolarDynamics.prominences(arcs,layers,high);
      const rim=new THREE.Mesh(new THREE.RingGeometry(.99,1.26,192),new THREE.ShaderMaterial({
        uniforms:{...layers,noiseMap},vertexShader:SolarDynamics.coronaVertex,
        fragmentShader:header+SolarDynamics.field+SolarDynamics.corona,
        ...translucent,blending:THREE.AdditiveBlending,premultipliedAlpha:true
      }));
      group.add(arcs,rim);
    }
    if (high) addAtmosphere(key,group);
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
    return new THREE.Sprite(new THREE.ShaderMaterial({
      uniforms:{clock:time,nearGlow:{value:new THREE.CanvasTexture(c)},amount:solarView,opacity:{value:1}},
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,premultipliedAlpha:true,
      vertexShader:`
        varying vec2 st;
        void main() {
          st=uv;
          vec4 center=modelViewMatrix[3];
          center.xy+=position.xy*length(modelViewMatrix[0].xyz);
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader:`
        varying vec2 st;
        uniform sampler2D nearGlow;
        uniform float amount,opacity,clock;
        void main() {
          vec4 light=vec4(0.);
          // A narrow moving halo in the map, then the original close-up glow.
          // Both contribute premultiplied light with no opaque outer disc.
          if (amount<.76) {
            vec2 coord=(st-.5)*10.;
            float h=max(0.,length(coord)-1.);
            vec2 dir=normalize(coord);
            float warm=.95+.12*cos(4.*dir.x+dir.y*2.5+clock*.57)+.092*sin(dir.y*5.-dir.x*2.+clock*.67);
            float wing=.8+.41*dir.x*dir.x;
            vec3 glow=vec3(.295,.202,.1)*exp(-h*6.5)
                     +vec3(.25,.131,.056)*exp(-h*2.35/warm)
                     +vec3(.127,.064,.026)*exp(-h*1.17/wing);
            glow*=(.884*warm)*(1.-smoothstep(2.2,3.94,h));
            float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            glow=max(vec3(0.),glow+(noise-.5)/255.);
            light=vec4(glow,glow.r);
          }
          if (amount>.14) {
            vec4 closeUp=texture2D(nearGlow,st);
            light=mix(light,vec4(closeUp.rgb*closeUp.a,closeUp.a),smoothstep(.14,.76,amount));
          }
          gl_FragColor=light*opacity;
        }`
    }));
  }
  return {model,addAtmosphere,corona,time,solarView,noiseMap};
})();
