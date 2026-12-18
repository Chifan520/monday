// Local-space motion for both resolutions of the Blender meshes. No frame timers.
const SolarDynamics = (() => {
  // Emit colour * opacity, but accumulate opacity only once. The transparent
  // WebGL canvas is composited by the browser as premultiplied RGBA.
  const emission = {
    transparent:true, depthWrite:false, blending:THREE.CustomBlending,
    blendSrc:THREE.SrcAlphaFactor, blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneFactor
  };
  // Repeatable, tileable noise. Filtering and mipmaps keep small eddies stable
  // at the limb and on small displays. Never consume the star field's RNG.
  function randomStream() {
    let seed = 730;
    return () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
  }
  function noiseMap() {
    const random = randomStream();
    const data = new Uint8Array(256*256*4);
    for (let i=0;i<data.length;i++) data[i]=random()*256;
    const map = new THREE.DataTexture(data,256,256,THREE.RGBAFormat);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return map;
  }

  const field = `
    uniform sampler2D noiseMap;
    vec2 eddy(vec2 st) { return texture2D(noiseMap,st).rg-.5; }
    // Sample a small, closed path through the noise field. The larger coherent
    // features remain legible at overview scale and meet across the UV seam.
    vec2 weather(vec2 uv,vec2 drift) {
      float a=uv.x*6.2831853;
      vec2 p=.018*vec2(cos(a),sin(a))+uv.y*vec2(.029,.067);
      return eddy(p+drift+.003*eddy(2.*p-drift));
    }
    // Whole longitude cycles keep the two edges of the UV chart together.
    vec2 wind(vec2 uv) {
      float a=uv.x*6.2831853, lat=sin(uv.y*3.141593);
      // Start on the authored cloud map. Offsets are integrated displacements,
      // so at zero elapsed time the GLB and its projected shadow agree.
      float jet=sin(uv.y*34.+sin(a*3.+time*.29));
      vec2 flow=vec2(.007*sin(.58*time)*sin(jet+uv.y*18.),
                     .0018*(sin(a*6.-time*.53)-sin(a*6.)));
      // A common angular speed prevents the two maps sliding apart after
      // the user has spent a long time in the overview.
      return uv+lat*flow*(2.-detail)-vec2(time*.008,0.);
    }
    // Alternate two short advection intervals. Each sample fades away before
    // its displacement wraps, avoiding a stretched texture after long runs.
    vec3 advect(vec2 uv, vec2 velocity, float period) {
      float t=fract(time/period);
      vec2 phase=vec2(t,fract(t+.5))-.5;
      return mix(surface(uv-velocity*phase.x).rgb,
                 surface(uv-velocity*phase.y).rgb,abs(2.*phase.x));
    }
    vec2 rotateFlow(vec2 point, float angle) {
      float c=cos(angle),s=sin(angle);
      return mat2(c,s,-s,c)*point;
    }
  `;

  const gas = `
    vec3 atmosphereMap(vec2 uv) {
      float latitude=uv.y-.5;
      float pole=sin(uv.y*3.141593);
      float wave=sin(uv.x*18.84956+time*.43+uv.y*19.);
      float jet=sin(latitude*71.+1.4*sin(latitude*38.));
      vec2 velocity=vec2(.018*jet,.0023*wave)*pole;
      vec2 cloudFlow=vec2(0.);
      if (detail<1.) {
        jet=sin(latitude*31.+.48*sin(latitude*19.));
        cloudFlow=weather(uv-vec2(.017*time,0.),vec2(time*.0008,.0));
        velocity=mix(vec2(.058*jet,.010*wave)*pole,velocity,detail);
      }
      #ifdef JUPITER
        // Great Red Spot, measured on this GLB's 2048 × 1024 albedo map.
        // Circulate the interior in elliptical coordinates, not the whole belt.
        vec2 center=vec2(.3667,.614),axes=vec2(.0245,.026);
        vec2 p=(uv-center)/axes;
        p*=mix(vec2(.92,.84),vec2(1.),detail);
        float r=length(p);
        float edge=smoothstep(.87,1.70,r);
        vec3 belts=advect(uv,velocity*edge,4.);
        if (r<1.65) {
          vec2 q=rotateFlow(p,time*.64-1.6*r);
          vec2 curl=mix(cloudFlow,eddy(q*.027+vec2(time*.004,0.)),detail);
          float filament=mix(rotateFlow(q,-3.7*r).y*1.65-.38,
                             eddy(rotateFlow(q,-2.2*r)*.063+.008*curl).x,detail);
          vec3 storm=surface(center+(q+.09*curl)*axes).rgb;
          storm=(storm-.48)*1.48+.48;
          storm*=vec3(1.08,.81,.71)+.22*filament+.12*curl.y;
          // Sheared filaments wrap around the eye faster than its outer rim.
          float arm=sin(3.*atan(q.y,q.x+.0001)+r*13.+time*.58+curl.y*2.4);
          float rim=smoothstep(.31,.68,r)*(1.-smoothstep(.84,1.28,r));
          storm+=vec3(.096,.072,.052)*arm*rim;
          belts=mix(belts,storm,1.-smoothstep(.56,1.21,r+.07*curl.x));
          belts+=vec3(.055,.036,.017)*rim*arm;
        }
        return mix(belts+.13*cloudFlow.x*pole*edge,max(vec3(.0),(belts-.45)*1.24+.45),detail);
      #elif defined(VENUS)
        vec2 curl=eddy(vec2(uv.x,uv.y*.6)+vec2(.013*time,.0));
        vec2 st=uv+vec2(.012*time,.012*wave*pole);
        vec3 clouds=advect(st+.004*curl*pole,vec2(-.053,.014*wave)*pole,5.);
        return (clouds-.54)*(1.+detail*.48)+.54+vec3(.18,.21,.14)*cloudFlow.x*pole*(1.-detail);
      #else
        vec3 tex=advect(uv,velocity,4.5);
        float v=uv.y+mix(.012,.0028,detail)*wave*pole;
        float haze=cloudFlow.x, wisps=cloudFlow.y;
        float bands=sin(v*43.+.57*wave+.86*haze);
        tex+=vec3(.055,.072,.084)*pole*(haze+.42*bands)*(1.-detail);
        if (detail>0.) {
          vec2 drift=vec2(uv.x-time*.024,v);
          haze=mix(haze,eddy(vec2(drift.x,.72*v)).x,detail);
          wisps=mix(wisps,eddy(vec2(drift.x,v*4.+haze*.009)).x,detail);
          bands=mix(bands,sin(v*108.+.25*wave+.38*haze)+.42*sin(v*292.+1.2*wisps),detail);
        }
        #ifdef NEPTUNE
          vec2 p=(uv-vec2(.535,.605))/vec2(.066,.042);
          float radius=length(p);
          vec2 sw=rotateFlow(p,time*.54);
          float swirl=exp(-3.*pow(abs(radius-.87),2.))*smoothstep(.1,1.,sw.x+sw.y+.25);
          tex+=vec3(.42,.59,.65)*swirl*(.68+wisps*.5);
          float stormZone=sin(uv.x*25.13274+v*22.-time*.51)+1.4*haze;
          float cloud=smoothstep(.63,1.51,.63*bands+.86*wisps+.62*stormZone);
          tex+=vec3(.31,.44,.50)*cloud*pole;
        #endif
        #ifdef URANUS
          tex+=vec3(.59,.87,.93)*(.014*bands+.021*wisps+.044*haze)*pole;
          tex+=vec3(.38,.49,.52)*smoothstep(.95,1.52,.65*bands+.82*haze+wisps)*pole;
          tex+=vec3(.12,.15,.15)*smoothstep(.35,.46,abs(latitude));
        #endif
        #ifdef SATURN
          tex=mix(tex+.056*wisps*pole,(tex-.54)*1.24+.54+.017*bands*pole,detail);
          float colat=uv.y*3.14159265;
          if (colat<.42) {
            float lon=uv.x*6.2831853+time*.16;
            float hexR=colat*(1.+.088*cos(6.*lon));
            float cap=1.-smoothstep(.215,.265,hexR);
            float outerJet=exp(-pow(abs(hexR-.235)/.028,2.));
            float innerJet=exp(-pow(abs(hexR-.165)/.022,2.));
            float eye=1.-smoothstep(.02,.062,colat);
            vec3 polar=mix(tex,vec3(.43,.51,.55)*(.72+.35*tex.g),cap*(.52+.22*detail));
            polar=mix(polar,vec3(.68,.60,.45),outerJet*(.22+.36*detail));
            polar*=1.-.16*innerJet*detail;
            polar=mix(polar,vec3(.30,.26,.22),eye*(.35+.35*detail));
            tex=mix(tex,polar,1.-smoothstep(.30,.42,colat));
          }
        #endif
        return tex;
      #endif
    }
  `;

  const rock = `
    // Derive a fine relief normal from contrast on the mapped surface.
    // This is illustrative microrelief, not a replacement altitude survey.
    vec3 relief(vec3 n, vec3 tex) {
      float h=dot(tex,vec3(.27,.57,.16));
      vec3 dx=dFdx(-vEye),dy=dFdy(-vEye);
      vec3 u=cross(dy,n),v=cross(n,dx);
      float det=dot(dx,u);
      vec3 slope=(u*dFdx(h)+v*dFdy(h))*sign(det);
      float scale=length(dx)+length(dy);
      return normalize(n-.42*scale*slope/max(abs(det),1e-10));
    }
    vec3 dust(vec3 tex,vec2 uv) {
      vec2 p=vec2(uv.x-time*.009,uv.y);
      float swell=sin(p.x*18.84956+time*.37+sin(p.y*29.));
      p.y+=.028*swell;
      float fine=eddy(p).x+.32*eddy(3.*p).y;
      float plume=weather(p,vec2(.003*time,0.)).x+.16*swell;
      float density=mix(.39*smoothstep(-.09,.37,plume),.28*smoothstep(-.02,.49,fine),detail);
      float belt=1.-smoothstep(.035,.17,abs(p.y-.43-.06*swell));
      // A local dust front grows, curls and settles instead of tinting all latitudes.
      float gust=.5+.5*sin(p.x*12.56637+p.y*6.-time*.55);
      float ridge=1.-smoothstep(.01,.11,abs(p.y-.53+.075*swell-.052*plume));
      float storm=ridge*gust*gust*smoothstep(-.25,.34,plume+.46*fine);
      return mix(tex,vec3(.98,.65,.35),min(.52,belt*density+.32*storm));
    }
  `;

  const solar = `
    vec3 photosphere(vec2 uv, float limb) {
      vec2 drift=vec2(time*.009,-time*.005);
      vec2 flow=vec2(0.);
      float cell=0.;
      if (detail<1.) {
        vec2 large=weather(uv,drift*.67)-weather(uv,vec2(0.));
        flow=.017*large;
        cell=.68*large.y;
      }
      if (detail>0.) {
        vec2 curl=eddy(uv+drift);
        vec2 fine=eddy(uv*2.-drift+curl*.005);
        flow=mix(flow,.004*fine+.005*curl,detail);
        cell=mix(cell,eddy(uv*5.+fine*.006+drift*.7).r,detail);
      }
      vec2 st=uv+flow*sin(uv.y*3.141593);
      float heat=surface(st).g;
      float convection=surface(st*vec2(4.,2.)+drift).g;
      float f=clamp(heat*.91+.48*convection+.14*cell-.28,0.,1.);
      vec3 hot=mix(vec3(.69,.064,.006),vec3(1.13,.41,.035),smoothstep(.04,.52,f));
      hot=mix(hot,vec3(1.16,.99,.69),smoothstep(.47,.94,f));
      vec3 closeUp=hot*(.74+.26*sqrt(limb))+vec3(.35,.31,.097)*pow(1.-limb,6.);
      if (sceneLight>=1.) return closeUp;
      float activity=(heat-.52)*.66+(convection-.55)*.44+.12*cell;
      vec3 radiant=mix(vec3(.968,.613,.282),vec3(.937,.741,.449),smoothstep(-.23,.93,limb));
      radiant+=vec3(.132,.52,.48)*activity*1.08;
      return mix(radiant,closeUp,sceneLight);
    }
  `;

  // Render only the narrow emitting annulus. Project each rim to the tangent
  // of its sphere so it stays on the limb even when the sun is off axis.
  const coronaVertex = `
    varying vec3 vEye,vOffset;
    void main() {
      vec3 center=modelViewMatrix[3].xyz;
      float radius=length(modelViewMatrix[0].xyz);
      vec3 axis=normalize(-center);
      vec3 right=normalize(cross(vec3(0.,1.,0.),axis));
      vec3 up=cross(axis,right);
      float ratio=radius*radius/dot(center,center);
      vOffset=(right*position.x+up*position.y)*inversesqrt(max(.001,1.-dot(position.xy,position.xy)*ratio));
      vEye=-(center+radius*vOffset);
      gl_Position=projectionMatrix*vec4(-vEye,1.);
    }
  `;
  const corona = `
    void main() {
      vec3 eye=normalize(vEye);
      vec3 tangent=vOffset-eye*dot(vOffset,eye);
      // Depth testing clips the inner edge to the actual photosphere, even
      // where its low-poly silhouette falls just inside the ideal sphere.
      float h=max(0.,length(tangent)-1.);
      vec3 ray=normalize(tangent);
      vec2 p=vec2(ray.x+ray.z*.52,ray.y-ray.z*.67);
      vec2 flow=eddy(p*.052+vec2(.0,time*.004-h*.041));
      float stream=eddy(p*.11+.008*flow+vec2(h*.04-time*.006,.0)).x;
      float fine=flow.x;
      if (detail>0.) {
        flow=mix(flow,eddy(p*.31+vec2(.0,time*.009-h*.24)),detail);
        stream=mix(stream,eddy(p*.83+.009*flow+vec2(h*.24-time*.021,.0)).x,detail);
        fine=mix(fine,eddy(p*2.3+vec2(.0,.014*time-h*.19)).x,detail);
      }
      float plume=.5+.5*sin(19.*p.x+12.*p.y+1.6*flow.y+time*.83);
      float falloff=exp(-h*(24.-plume*13.));
      float rays=falloff*(.20+.5*plume+stream*.74+fine*.45);
      vec3 fire=vec3(1.,.31,.045)*max(0.,rays)+vec3(.73,.59,.29)*exp(-94.*h);
      fire*=mix(.48+.32*plume,1.,detail);
      float pulse=.082*sin(p.x*3.+p.y*1.9+time*1.3)+.064*sin(p.y*5.-time*.82);
      vec3 edge=vec3(.364,.293,.15)*exp(-h*23.)*(1.+pulse+.27*flow.x);
      fire=mix(edge,fire,smoothstep(.35,1.,sceneLight));
      // Extinguish the entire ray before the mesh ends. A black pixel with
      // opaque alpha here would still reveal the sphere in the compositor.
      fire*=1.-smoothstep(.10,.25,h);
      gl_FragColor=vec4(fire,min(1.,fire.r))*visibility;
    }
  `;

  // Lift the *existing* Blender strands from their feet, leaving both ends
  // below the photosphere. The different active regions do not pulse in sync.
  function prominences(mesh,layers,high) {
    mesh.material.dispose();
    function strand(spread,brightness,wideBrightness) {
      return new THREE.ShaderMaterial({
        uniforms:{...layers,spread:{value:spread},brightness:{value:brightness},wideBrightness:{value:wideBrightness}},
        ...emission,
        vertexShader:`
          uniform float time,spread,detail;
          varying float heat;
          varying float facing;
          void main() {
            float radius=length(position);
            vec3 dir=position/radius;
            float phase=dot(dir,vec3(5.,13.,7.));
            float h=max(radius-.992,0.);
            float cycle=.5+.5*sin(phase+time*.56);
            float lift=cycle*cycle;
            float pulse=sin(phase+time*1.65);
            float shear=.18*sin(time*2.+phase)+.16*lift*sin(phase*2.+time*.41);
            vec3 v=position+h*(dir*(.14+.34*pulse+.29*lift)+cross(dir,vec3(.0,1.,.0))*shear);
            float waves=sin(dot(dir,vec3(93.,95.,-32.))+time*2.5);
            v+=normal*mix(.009,spread,detail)*(.82+.26*waves)+dir*h*.043*waves;
            heat=.40+.20*lift+.28*sin(h*59.-time*4.+phase)+.14*pulse+.06*waves;
            facing=abs(normalize(normalMatrix*normal).z);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
          }`,
        fragmentShader:`
          varying float heat,facing;
          uniform float brightness,wideBrightness,visibility,detail,sceneLight;
          void main() {
            float strength=mix(wideBrightness,brightness,detail)*smoothstep(.36,.92,sceneLight);
            gl_FragColor=vec4(1.,.22+.35*heat,.03,strength*heat*facing*visibility);
          }
        `
      });
    }
    mesh.material=strand(.0014,.94,.6);
    if (high) mesh.add(new THREE.Mesh(mesh.geometry,strand(.013,.28,0)));
  }

  // A thin, rippling curtain above each magnetic pole. The colours fade into
  // daylight on the same terminator as the cloud layer.
  function aurora(layers,high) {
    const vertices=[],uvs=[],indices=[];
    const count=high ? 384 : 80;
    for (const pole of [-1,1]) {
      const start=vertices.length/3;
      for (let i=0;i<=count;i++) {
        const a=2*Math.PI*i/count;
        for (const edge of [0,1]) {
          vertices.push(Math.sin(a),pole,Math.cos(a));
          uvs.push(i/count,edge);
        }
        const j=start+2*i;
        if (i<count) indices.push(j,j+1,j+2,j+2,j+1,j+3);
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    const material=new THREE.ShaderMaterial({
      uniforms:layers,
      ...emission,side:THREE.DoubleSide,
      vertexShader:`
        uniform float time,portrait,detail;
        varying vec2 st;
        varying float dark;
        void main(){
          st=uv;
          float a=st.x*6.2831853;
          float curve=.52+.104*sin(3.*a+time*.43)+.043*sin(11.*a-time*.7)+.014*sin(29.*a+time);
          vec3 dir=vec3(position.x*sin(curve),position.y*cos(curve),position.z*sin(curve));
          vec3 n=normalize(normalMatrix*dir);
          vec3 sun=normalize(-(mat3(viewMatrix)*modelMatrix[3].xyz));
          vec3 light=mix(sun,normalize(vec3(-.85,.48,-.095)),portrait);
          dark=1.-smoothstep(-.33,.06,dot(n,normalize(light)));
          float height=1.+uv.y*(mix(.128,.073,detail)+.023*sin(a*7.+time));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(dir*height,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        varying float dark;
        uniform float time,detail,visibility;
        void main() {
          float x=st.x*6.2831853,y=st.y;
          float fine=.65+.17*sin(84.*x+time*2.)+.10*sin(165.*x+time*3.);
          float rays=mix(.76+.16*sin(13.*x+time*2.),fine,detail);
          float strength=(.56+.41*sin(6.*x-time*1.3))*rays*dark*visibility;
          vec3 hue=mix(vec3(.055,1.,.63),vec3(.36,.19,.86),smoothstep(.16,.78,y));
          gl_FragColor=vec4(hue,strength*smoothstep(.0,.24,y)*(1.-smoothstep(.24,1.,y)));
        }`
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.renderOrder=3;
    return mesh;
  }

  // Radial intervals match the four annuli in modeling/solar-system/scripts/build.py.
  function ice(layers,high) {
    const random=randomStream(), positions=[];
    const bands=RING_BANDS;
    const count=high ? 9600 : 560;
    for(let i=0;i<count;i++) {
      const [a,b]=bands[i%4];
      const r=1.17+1.2*(a+(b-a)*random()),theta=random()*Math.PI*2;
      positions.push(r*Math.sin(theta),random()*.009-.0045,r*Math.cos(theta));
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    const fine=new Float32Array(count);
    fine.fill(1,560);
    geometry.setAttribute('fine',new THREE.BufferAttribute(fine,1));
    const material=new THREE.ShaderMaterial({
      uniforms:layers,...emission,
      vertexShader:`
        uniform float time,portrait,detail,visibility;
        attribute float fine;
        varying float shine;
        void main() {
          float r=length(position.xz);
          float a=time*.76/(r*sqrt(r));
          vec2 xz=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xz;
          vec3 p=vec3(xz.x,position.y,xz.y);
          vec3 sun=normalize(-(mat3(viewMatrix)*modelMatrix[3].xyz));
          vec3 ray=normalize(mix(sun,normalize(vec3(-.84,.44,.29)),portrait));
          vec3 offset=mat3(modelViewMatrix)*p/length(modelViewMatrix[0].xyz);
          float light=smoothstep(.91,1.04,length(offset-ray*min(0.,dot(offset,ray))));
          float glint=pow(.5+.5*sin(139.*r+time*2.5+position.z*40.),6.);
          shine=light*(.045+.28*glint)*visibility*mix(1.,detail,fine);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          gl_PointSize=1.+1.1*glint;
        }`,
      fragmentShader:`
        varying float shine;
        void main() {
          float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(1.,.91,.76,shine*(1.-smoothstep(.08,.5,d)));
        }`
    });
    const points=new THREE.Points(geometry,material);
    points.renderOrder=3;
    return points;
  }
  return {field,gas,rock,solar,coronaVertex,corona,prominences,aurora,ice,noiseMap,emission};
})();
