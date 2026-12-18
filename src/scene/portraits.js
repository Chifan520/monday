// The map anchor stays in orbit. Only the current portrait joins the scene.
// Geometry, albedo and normal maps come from separate Blender collections.
const SmallWorlds=(()=>{
  const vertex=`
    varying vec2 st;
    varying vec3 pos, norm, localPoint;
    void main() {
      st=uv;
      localPoint=position;
      norm=normalMatrix*normal;
      pos=(modelViewMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*vec4(pos,1.);
    }`;
  const fragment=`
    varying vec2 st;
    varying vec3 pos, norm, localPoint;
    uniform sampler2D albedo, slopes, noiseMap;
    uniform float detail, haze, icy, comet;
    void main() {
      vec3 n=normalize(norm), view=normalize(-pos);
      vec3 light=normalize(mix(vec3(-.82,.43,.52),vec3(-.84,-.46,.45),comet));
      vec3 colour=texture2D(albedo,st).rgb;
      float axial=dot(n,light);
      float rim=1.-clamp(dot(n,view),0.,1.);
      // UV rows run southward in the GLB. Reconstruct the tangent in view
      // space, keeping the same sign on both sides of the date line.
      if (haze<.5) {
        vec2 dx=dFdx(st), dy=dFdy(st);
        vec3 tangent=dFdx(pos)*dy.y-dFdy(pos)*dx.y;
        tangent=normalize(tangent)*sign(dx.x*dy.y-dx.y*dy.x);
        vec3 relief=texture2D(slopes,st).xyz*2.-1.;
        // Ground-locked fine structure also covers the poles and the narrow
        // neck of 67P. Linear mipmaps suppress grain when the camera backs off.
        vec2 rock=localPoint.xy+localPoint.z*vec2(.57,-.83);
        vec3 grain=texture2D(noiseMap,rock*1.53).xyz-.5;
        grain+=.71*(texture2D(noiseMap,st*vec2(33.,17.)).zxy-.5);
        relief.xy+=.116*grain.xy;
        float gain=mix(.41,.52,icy)*(.2+.8*detail);
        n=normalize(n+gain*(tangent*relief.x+cross(n,tangent)*relief.y));
        colour*=1.+.077*grain.z*detail;
      }
      float mu=dot(n,light);
      // Smooth grazing incidence so a narrow ridge cannot alternate between
      // black and white over a single texel on the terminator.
      mu=.5*(mu+sqrt(mu*mu+.0049));
      float day=smoothstep(-.155,.155,axial);
      float diffuse=(.076+.87*sqrt(mu))*day;
      colour*=vec3(.105,.12,.149)+vec3(1.,.986,.972)*diffuse;
      colour+=vec3(.025,.043,.072)*pow(rim,3.)*(.43+icy);
      colour+=haze*pow(rim,1.78)*mix(vec3(.075,.17,.32),vec3(.99,.54,.19),day);
      gl_FragColor=vec4(colour,1.);
    }`;
  // The solid surface, jets and tails each get their own first draw. The
  // fractional step also bounds the fade after a slow upload or shader link.
  const layerStep=.2;
  const gas={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};

  // In this isolated view the light is fixed relative to the camera. Draw
  // both tails in the same frame as that light, behind the rotating nucleus.
  function tails(p) {
    const material=new THREE.ShaderMaterial({
      ...gas,premultipliedAlpha:true,
      uniforms:{time:SolarMaterials.time,noiseMap:SolarMaterials.noiseMap,
        amount:{value:0},spread:{value:p.key==='hale-bopp' ? 1.26 : p.key==='67p' ? .76 : 1}},
      vertexShader:`
        varying vec2 q;
        void main() {
          q=uv*vec2(10.,8.)-vec2(2.8,2.8);
          vec3 center=modelViewMatrix[3].xyz;
          gl_Position=projectionMatrix*vec4(center+length(modelViewMatrix[0].xyz)*vec3(q,-.04),1.);
        }`,
      fragmentShader:`
        uniform float time,amount,spread;
        uniform sampler2D noiseMap;
        varying vec2 q;
        void main() {
          vec2 p=mat2(.877,-.48,.48,.877)*q;
          float s=clamp(p.x/7.1,0.,1.);
          float along=smoothstep(-.15,.76,p.x)*pow(1.-s,1.55);
          float dustWidth=(.34+1.27*s)*spread;
          float ionWidth=.185+.37*s;
          float ion=(p.y+.045*sin(19.*s-time*1.14)*s)/ionWidth;
          float dust=(p.y+.20*p.x+2.65*s*s*spread)/dustWidth;
          float streak=texture2D(noiseMap,vec2(.027*p.x-time*.017,ion*.061)).r;
          float eddy=texture2D(noiseMap,vec2(.023*p.x-time*.007,dust*.041)).g;
          vec3 stream=vec3(.26,.62,1.)*(.61+.65*streak)*exp(-ion*ion*1.23);
          stream+=vec3(1.,.74,.44)*(.55+.42*eddy)*exp(-dust*dust*1.42)*(1.-smoothstep(.54,.89,s));
          float r=length(q);
          float coma=(.57*exp(-r*r*.86)+.16*exp(-r*r*.43))*(1.-smoothstep(2.,2.74,r));
          vec3 col=stream*along+vec3(.56,.91,1.)*coma;
          // The canvas is transparent over deep blue. Empty corners must
          // contribute neither light nor alpha to the page compositor.
          col*=amount;
          gl_FragColor=vec4(col,max(col.r,max(col.g,col.b)));
        }`
    });
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
    mesh.frustumCulled=false;
    mesh.renderOrder=1;
    return mesh;
  }

  // A strip opens from each vent along a local 3D direction. The vent rotates
  // with the body and is occluded on the far side. No point sprites.
  function vents(p) {
    const ice=p.key==='enceladus', volcanic=p.key==='io';
    const count=ice ? 23 : p.comet ? 8 : 6;
    const positions=[], dirs=[], flow=[], indices=[];
    for (let i=0;i<count;i++) {
      const f=i/(count-1)-.5, spread=Math.sin(i*4.731+.3);
      const angle=ice ? -Math.PI*.5 : volcanic ? 2.56 : p.comet ? 2.91 : -2.31;
      // Enceladus vents cluster around four fissures. Each jet has its own
      // inclination, extent and sub-surface origin to hide the strip's edge.
      const locus=ice ? (i%4-1.5)*.092+spread*.025 : f*(p.comet ? 1.05 : .12);
      const arc=angle+locus;
      const origin=new THREE.Vector3(Math.cos(arc),Math.sin(arc),.11*spread);
      const ray=origin.clone().normalize();
      origin.multiplyScalar(p.comet ? .36 : .967);
      if (p.key==='67p') {
        origin.set(-.18+f*.12,.16,.1);
        ray.set(f*.88-.14,.91,.13*spread);
      }
      ray.x+=ice ? .29*spread+.23*f : .1*f;
      ray.y+=ice ? .04*f : .64*f;
      const size=(ice ? .64 : volcanic ? .32 : p.comet ? 1.12 : .29)*(.74+.27*Math.cos(i*5.07));
      for (let j=0;j<=10;j++) {
        const t=j*.1;
        const a=positions.length/3;
        for (const side of [-1,1]) {
          positions.push(origin.x+ray.x*t*size,origin.y+ray.y*t*size,origin.z+ray.z*t*size);
          dirs.push(ray.x,ray.y,ray.z);
          flow.push(t,side,i*7.4);
        }
        if (j<10) indices.push(a,a+1,a+2,a+2,a+1,a+3);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('direction',new THREE.Float32BufferAttribute(dirs,3));
    geo.setAttribute('flow',new THREE.Float32BufferAttribute(flow,3));
    geo.setIndex(indices);
    const mesh=new THREE.Mesh(geo,new THREE.ShaderMaterial({
      ...gas,side:THREE.DoubleSide,uniforms:{time:SolarMaterials.time,detail:{value:0},
        width:{value:p.comet ? .30 : volcanic ? .17 : ice ? .157 : .105},
        strength:{value:ice ? .29 : .49},
        tint:{value:new THREE.Color(volcanic ? 0xffb575 : p.comet ? 0xcee4ff : 0x8acfff)}},
      vertexShader:`
        attribute vec3 direction, flow;
        varying vec3 v;
        uniform float width;
        void main() {
          v=flow;
          vec3 origin=(modelViewMatrix*vec4(position,1.)).xyz;
          vec3 axis=mat3(modelViewMatrix)*direction;
          vec3 across=cross(axis,normalize(origin));
          float f=flow.x;
          origin+=across*(flow.y*width*(.14+f)*(.82+.32*sin(flow.z)));
          gl_Position=projectionMatrix*vec4(origin,1.);
        }`,
      fragmentShader:`
        uniform float detail,time,strength;
        uniform vec3 tint;
        varying vec3 v;
        void main() {
          float s=v.x;
          float ripple=.83+.17*sin(21.*s-3.*time+v.z);
          float core=exp(-5.*v.y*v.y)*(1.-smoothstep(.69,1.,abs(v.y)));
          gl_FragColor=vec4(tint,core*pow(max(0.,1.-s),1.75)*ripple*strength*detail);
        }`
    }));
    mesh.frustumCulled=false;
    mesh.renderOrder=2;
    return mesh;
  }

  function layer(body) {
    const group=new THREE.Group();
    group.userData={body,detail:{value:0},portrait:{value:0},visibility:{value:1}};
    group.add(body);
    return group;
  }
  function model(p,body) {
    const base=body.material;
    const group=layer(body);
    const {detail}=group.userData;
    for (const map of [base.map,base.normalMap]) if (map) {
      map.magFilter=THREE.LinearFilter;
      map.minFilter=THREE.LinearMipmapLinearFilter;
      map.wrapS=THREE.RepeatWrapping;
      map.anisotropy=2;
    }
    body.material=new THREE.ShaderMaterial({
      uniforms:{albedo:{value:base.map},slopes:{value:base.normalMap || base.map},
        noiseMap:SolarMaterials.noiseMap,detail,haze:{value:p.key==='titan' ? 1 : 0},
        icy:{value:p.comet || p.key==='io' || p.parentPlanet.en==='Mars' ? 0 : 1},
        comet:{value:p.comet ? 1 : 0}},
      extensions:{derivatives:true},vertexShader:vertex,fragmentShader:fragment
    });
    base.dispose();
    if (p.comet || ['io','enceladus','triton'].includes(p.key)) {
      group.userData.maxDetailStep=layerStep;
      group.userData.plumes=vents(p);
      group.add(group.userData.plumes);
    }
    if (p.comet) {
      group.userData.tails=tails(p);
      group.add(group.userData.tails);
    }
    return group;
  }

  function register(key,data,anchor) {
    const mesh=new THREE.Group(), axis=new THREE.Group();
    // The fallback borrows the existing geometry and texture. An unselected
    // target owns no HD buffers and adds nothing to the scene's draw list.
    const body=anchor.clone(false);
    body.name=key+'_low';
    if (data.kind==='comet') {
      body.scale.setScalar(1);
      const light=Eclipses.create(1);
      light.illumination.value.set(-.84,-.46,.45).normalize();
      body.material=SatelliteMaps.material(key,light);
    }
    const low=layer(body);
    axis.scale.setScalar(data.r);
    axis.add(low);
    mesh.add(axis);
    const p={...data,key,mesh,anchor,axis,low,model:low,longitude:0,turn:0};
    targetByKey.set(key,p);
    return p;
  }

  function attach(p) {
    if (!p.anchor) return;
    scene.add(p.mesh);
    p.mesh.position.copy(p.anchor.position);
  }
  function detach(p) {
    if (!p.anchor) return;
    scene.remove(p.mesh);
    if (p.comet) p.anchor.visible=true;
  }
  function update(p,step) {
    if (!p?.anchor) return;
    const shown=portrait>=isolateAt;
    p.mesh.visible=shown;
    if (p.comet) p.anchor.visible=!shown;
    if (!shown) return;
    p.axis.rotation.y+=step*(p.comet ? .071 : .033);
    if (p.model===p.low && p.satellite) {
      // The fallback shares map uniforms. A shadow from the previous
      // orbit must not survive after its host planet has faded away.
      p.satellite.eclipse.illumination.value.set(-.82,.43,.52).normalize();
      p.satellite.eclipse.blockers.value[0].w=0;
    }
    const {detail,plumes,tails}=p.model.userData;
    if (plumes) {
      const amount=THREE.MathUtils.smoothstep(detail.value,layerStep,1);
      plumes.visible=amount>0;
      plumes.material.uniforms.detail.value=amount;
    }
    if (tails) {
      const distanceFade=THREE.MathUtils.smoothstep(camDist/closeDistance(p),.23,.85);
      const amount=distanceFade*THREE.MathUtils.smoothstep(detail.value,2*layerStep,1);
      tails.visible=amount>0;
      tails.material.uniforms.amount.value=amount;
    }
  }
  return {register,model,attach,detach,update};
})();
