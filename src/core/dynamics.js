// Local-space motion for the high-detail Blender meshes. Each model owns its
// fields, so eviction can free them with the rest of the GLB. No frame timers.
const SolarDynamics = (() => {
  // Repeatable, tileable noise. Filtering and mipmaps keep small eddies stable
  // at the limb and on small displays. Never consume the star field's RNG.
  function randomStream() {
    let seed = 730;
    return () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
  }
  function noiseMap() {
    const random = randomStream();
    const data = Uint8Array.from({length:256*256*4}, () => random()*256);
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
    // Whole longitude cycles keep the two edges of the UV chart together.
    vec2 wind(vec2 uv) {
      float a=uv.x*6.2831853, lat=sin(uv.y*3.141593);
      // Start on the authored cloud map. Offsets are integrated displacements,
      // so at zero elapsed time the GLB and its projected shadow agree.
      float jet=sin(uv.y*34.+sin(a*3.+time*.29));
      vec2 flow=vec2(.007*sin(.58*time)*sin(jet+uv.y*18.),
                     .0018*(sin(a*6.-time*.53)-sin(a*6.)));
      return uv+lat*flow-vec2(time*.0038,0.);
    }
    // Alternate two short advection intervals. Each sample fades away before
    // its displacement wraps, avoiding a stretched texture after long runs.
    vec3 advect(vec2 uv, vec2 velocity, float period) {
      float t=fract(time/period);
      vec2 phase=vec2(t,fract(t+.5))-.5;
      return mix(texture2D(albedo,uv-velocity*phase.x).rgb,
                 texture2D(albedo,uv-velocity*phase.y).rgb,abs(2.*phase.x));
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
      #ifdef JUPITER
        // Great Red Spot, measured on this GLB's 2048 × 1024 albedo map.
        // Circulate the interior in elliptical coordinates, not the whole belt.
        vec2 center=vec2(.3667,.614),axes=vec2(.0245,.026);
        vec2 p=(uv-center)/axes;
        float r=length(p);
        float edge=smoothstep(.87,1.70,r);
        vec3 belts=advect(uv,velocity*edge,4.);
        if (r<1.65) {
          vec2 q=rotateFlow(p,time*.64-1.6*r);
          vec2 curl=eddy(q*.027+vec2(time*.004,0.));
          float filament=eddy(rotateFlow(q,-2.2*r)*.063+.008*curl).x;
          vec3 storm=texture2D(albedo,center+(q+.09*curl)*axes).rgb;
          storm=(storm-.48)*1.48+.48;
          storm*=vec3(1.08,.81,.71)+.22*filament+.12*curl.y;
          belts=mix(belts,storm,1.-smoothstep(.56,1.21,r+.07*curl.x));
        }
        return max(vec3(.0),(belts-.45)*1.24+.45);
      #elif defined(VENUS)
        vec2 curl=eddy(vec2(uv.x,uv.y*.6)+vec2(.013*time,.0));
        return (advect(uv+.004*curl*pole,vec2(-.053,.014*wave)*pole,5.)-.54)*1.48+.54;
      #else
        float v=uv.y+.0028*wave*pole;
        vec3 tex=advect(uv,velocity,4.5);
        vec2 drift=vec2(uv.x-time*.024,v);
        float haze=eddy(vec2(drift.x,.72*v)).x;
        float wisps=eddy(vec2(drift.x,v*4.+haze*.009)).x;
        float bands=sin(v*108.+.25*wave+.38*haze)+.42*sin(v*292.+1.2*wisps);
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
          tex=(tex-.54)*1.24+.54+.017*bands*pole;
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
      float plume=eddy(p).x+.32*eddy(3.*p).y;
      float belt=1.-smoothstep(.035,.17,abs(p.y-.43-.06*swell));
      return mix(tex,vec3(.98,.65,.35),belt*smoothstep(-.02,.49,plume)*.28);
    }
  `;

  const solar = `
    vec3 photosphere(vec2 uv, float limb) {
      vec2 drift=vec2(time*.009,-time*.005);
      vec2 curl=eddy(uv+drift);
      vec2 flow=eddy(uv*2.-drift+curl*.005);
      float cell=eddy(uv*5.+flow*.006+drift*.7).r;
      vec2 surface=uv+(.004*flow+.005*curl)*sin(uv.y*3.141593);
      float heat=texture2D(albedo,surface).g;
      float convection=texture2D(albedo,surface*vec2(4.,2.)+drift).g;
      float f=clamp(heat*.91+.48*convection+.14*cell-.28,0.,1.);
      vec3 hot=mix(vec3(.69,.064,.006),vec3(1.13,.41,.035),smoothstep(.04,.52,f));
      hot=mix(hot,vec3(1.16,.99,.69),smoothstep(.47,.94,f));
      return hot*(.74+.26*sqrt(limb))+vec3(.35,.31,.097)*pow(1.-limb,6.);
    }
  `;

  // A second pass on the original sphere emits tapered rays at the limb.
  // Use the actual tangent distance, so this also works off-axis and on phones.
  const corona = `
    void main() {
      vec3 eye=normalize(vEye);
      vec3 tangent=vOffset-eye*dot(vOffset,eye);
      float h=length(tangent)*1.26-1.;
      if (h<0. || h>.25) discard;
      vec3 ray=normalize(tangent);
      vec2 p=vec2(ray.x+ray.z*.52,ray.y-ray.z*.67);
      vec2 flow=eddy(p*.31+vec2(.0,time*.009-h*.24));
      float stream=eddy(p*.83+.009*flow+vec2(h*.24-time*.021,.0)).x;
      float fine=eddy(p*2.3+vec2(.0,.014*time-h*.19)).x;
      float plume=.5+.5*sin(19.*p.x+12.*p.y+1.6*flow.y+time*.83);
      float falloff=exp(-h*(24.-plume*13.))*(1.-smoothstep(.13,.25,h));
      float rays=falloff*(.20+.5*plume+stream*.74+fine*.45);
      vec3 fire=vec3(1.,.31,.045)*max(0.,rays)+vec3(.73,.59,.29)*exp(-94.*h);
      gl_FragColor=vec4(fire,1.);
    }
  `;

  // Lift the *existing* Blender strands from their feet, leaving both ends
  // below the photosphere. The different active regions do not pulse in sync.
  function prominences(mesh,time) {
    mesh.material.dispose();
    function strand(spread,brightness) {
      return new THREE.ShaderMaterial({
        uniforms:{time,spread:{value:spread},brightness:{value:brightness}},
        transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
        vertexShader:`
          uniform float time,spread;
          varying float heat;
          varying float facing;
          void main() {
            float radius=length(position);
            vec3 dir=position/radius;
            float phase=dot(dir,vec3(5.,13.,7.));
            float h=max(radius-.992,0.);
            float pulse=sin(phase+time*1.65);
            vec3 v=position+h*(dir*(.22+.45*pulse)+cross(dir,vec3(.0,1.,.0))*.18*sin(time*2.+phase));
            float waves=sin(dot(dir,vec3(93.,95.,-32.))+time*2.5);
            v+=normal*spread*(.82+.26*waves)+dir*h*.043*waves;
            heat=.50+.29*sin(h*59.-time*4.+phase)+.14*pulse+.06*waves;
            facing=abs(normalize(normalMatrix*normal).z);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
          }`,
        fragmentShader:`
          varying float heat,facing;
          uniform float brightness;
          void main() {
            gl_FragColor=vec4(1.,.22+.35*heat,.03,brightness*heat*facing);
          }
        `
      });
    }
    mesh.material=strand(.0014,.94);
    mesh.add(new THREE.Mesh(mesh.geometry,strand(.013,.28)));
  }

  // A thin, rippling curtain above each magnetic pole. The colours fade into
  // daylight on the same terminator as the cloud layer.
  function aurora(time) {
    const vertices=[],uvs=[],indices=[];
    const count=384;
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
      uniforms:{time},transparent:true,depthWrite:false,side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending,
      vertexShader:`
        uniform float time;
        varying vec2 st;
        varying float dark;
        void main(){
          st=uv;
          float a=st.x*6.2831853;
          float curve=.52+.104*sin(3.*a+time*.43)+.043*sin(11.*a-time*.7)+.014*sin(29.*a+time);
          vec3 dir=vec3(position.x*sin(curve),position.y*cos(curve),position.z*sin(curve));
          vec3 n=normalize(normalMatrix*dir);
          dark=1.-smoothstep(-.33,.06,dot(n,normalize(vec3(-.85,.48,-.095))));
          float height=1.+uv.y*(.073+.023*sin(a*7.+time));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(dir*height,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        varying float dark;
        uniform float time;
        void main() {
          float x=st.x*6.2831853,y=st.y;
          float rays=.65+.17*sin(84.*x+time*2.)+.10*sin(165.*x+time*3.);
          float strength=(.56+.41*sin(6.*x-time*1.3))*rays*dark;
          vec3 hue=mix(vec3(.055,1.,.63),vec3(.36,.19,.86),smoothstep(.16,.78,y));
          gl_FragColor=vec4(hue,strength*smoothstep(.0,.24,y)*(1.-smoothstep(.24,1.,y)));
        }`
    });
    const mesh=new THREE.Mesh(geometry,material);
    mesh.renderOrder=3;
    return mesh;
  }

  // Radial intervals match the four annuli in modeling/solar-system/scripts/build.py.
  function ice(time) {
    const random=randomStream(), positions=[];
    const bands=[[.0,.31],[.31,.683],[.704,.934],[.94,.983]];
    for(let i=0;i<9600;i++) {
      const [a,b]=bands[i%4];
      const r=1.17+1.2*(a+(b-a)*random()),theta=random()*Math.PI*2;
      positions.push(r*Math.sin(theta),random()*.009-.0045,r*Math.cos(theta));
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    const material=new THREE.ShaderMaterial({
      uniforms:{time},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`
        uniform float time;
        varying float shine;
        void main() {
          float r=length(position.xz);
          float a=time*.76/(r*sqrt(r));
          vec2 xz=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xz;
          vec3 p=vec3(xz.x,position.y,xz.y);
          vec3 ray=normalize(vec3(-.84,.44,.29));
          vec3 offset=mat3(modelViewMatrix)*p/length(modelViewMatrix[0].xyz);
          float light=smoothstep(.91,1.04,length(offset-ray*min(0.,dot(offset,ray))));
          float glint=pow(.5+.5*sin(139.*r+time*2.5+position.z*40.),6.);
          shine=light*(.045+.28*glint);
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
  return {field,gas,rock,solar,corona,prominences,aurora,ice,noiseMap};
})();
