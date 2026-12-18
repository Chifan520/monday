function buildSky() {
  const xyz=[],rgb=[],diameters=[];
  function star(x,y,z,light,size) {
    xyz.push(x,y,z);
    const warm=Math.random()<.18;
    rgb.push(warm?light:light*.68,warm?light*.84:light*.82,warm?light*.65:light);
    diameters.push(size);
  }
  for (let i=0;i<13700;i++) {
    const a=Math.random()*TAU, z=Math.random()*2-1;
    const d=1200*Math.sqrt(1-z*z), level=Math.random();
    star(d*Math.cos(a),z*1200,d*Math.sin(a),.14+.79*level**3.35,level>.981 ? 2.3 : 1);
  }
  // A shallow, inclined strip of dust and faint stars. Keep the rest of
  // the sphere empty and render it behind all translucent clouds and rings.
  const tilt=new THREE.Euler(-.14,0,.47,'ZXY');
  const temp=new THREE.Vector3();
  for(let i=0;i<6200;i++){
    const a=Math.random()*TAU;
    const b=.16*(Math.random()+Math.random()+Math.random()-1.5);
    const d=1200*Math.cos(b);
    temp.set(d*Math.cos(a),1200*Math.sin(b),d*Math.sin(a)).applyEuler(tilt);
    star(temp.x,temp.y,temp.z,.045+.26*Math.random()**3,1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('starlight',new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute('diameter',new THREE.Float32BufferAttribute(diameters,1));
  const sky={transparent:true,blending:THREE.AdditiveBlending,depthWrite:false};
  const stars=new THREE.Points(geo,new THREE.ShaderMaterial({
    ...sky,
    vertexShader:`
      attribute float diameter;
      attribute vec3 starlight;
      varying vec3 intensity;
      varying float size;
      void main() {
        intensity=starlight;
        size=diameter;
        gl_PointSize=diameter;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 intensity;
      varying float size;
      void main() {
        float alpha=size>1. ? 1.-smoothstep(.05,.56,length(gl_PointCoord-.5)) : .72;
        gl_FragColor=vec4(intensity,alpha);
      }`
  }));
  stars.renderOrder=-1;
  scene.add(stars);

  const strip=new THREE.SphereGeometry(1200,128,16,0,TAU,Math.PI*.5-.21,.42);
  const haze=new THREE.Mesh(strip,new THREE.ShaderMaterial({
    ...sky,side:THREE.BackSide,uniforms:{noiseMap:SolarMaterials.noiseMap},
    vertexShader:`
      varying vec2 st;
      void main() {
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noiseMap;
      varying vec2 st;
      void main() {
        vec2 p=st*vec2(1.,.066);
        float theta=6.2831853*st.x;
        vec2 drift=texture2D(noiseMap,vec2(.16,.5+p.y*.125)+.020*vec2(cos(theta),sin(theta))).xy-.5;
        vec2 cloud=texture2D(noiseMap,p+drift*.021).xy;
        float dust=texture2D(noiseMap,p*6.+.06*cloud).r;
        float y=st.y-.5+.22*drift.x+.07*(cloud.g-.5);
        float arc=exp(-25.*y*y)*(1.-smoothstep(.36,.5,abs(st.y-.5)));
        float strength=arc*(.22+.5*cloud.r+.28*dust)*(1.-.65*exp(-420.*y*y));
        gl_FragColor=vec4(.45,.56,.78,.041*strength);
      }`
  }));
  haze.rotation.copy(tilt);
  haze.renderOrder=-2;
  scene.add(haze);
}

let orbitLines;
function buildOrbits() {
  // A two-pixel strip per orbit gives a soft one-pixel line without MSAA on the whole canvas.
  const vertices=[], tangents=[], sides=[], indices=[], temp=new THREE.Vector3();
  for (const p of planetMeshes) {
    for (let i=0; i<=Orbits.segments; i++) {
      const a=i*TAU/Orbits.segments, k=sides.length;
      Orbits.sample(p.path,a,temp);
      vertices.push(...temp.toArray(),...temp.toArray());
      Orbits.sample(p.path,a,temp,true);
      tangents.push(...temp.toArray(),...temp.toArray());
      sides.push(-1,1);
      if (i) indices.push(k-2,k-1,k, k,k-1,k+1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('slope',new THREE.Float32BufferAttribute(tangents,3));
  geo.setAttribute('edge',new THREE.Float32BufferAttribute(sides,1));
  geo.setIndex(indices);
  orbitLines=new THREE.Mesh(geo,new THREE.ShaderMaterial({
    uniforms:{viewport:{value:viewport},systemOpacity,solarRadius:{value:SUN_DATA.r}},
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      uniform vec2 viewport;
      uniform float solarRadius;
      attribute vec3 slope;
      attribute float edge;
      varying float vEdge;
      varying float vFade;
      void main(){
        mat4 m = projectionMatrix*modelViewMatrix;
        vec4 p = m*vec4(position,1.);
        vec4 t = m*vec4(slope,0.);
        vec2 d = normalize((t.xy*p.w-p.xy*t.w)*viewport);
        p.xy += 2.2*vec2(-d.y,d.x)*edge*p.w/viewport;
        gl_Position=p;
        vEdge=edge;
        vFade=smoothstep(20.,80.,(1.-abs(p.y/p.w))*viewport.y*.5);
        // Gently hide foreground orbit strips where they cross the Sun.
        vec3 ray=normalize((modelViewMatrix*vec4(position,1.)).xyz);
        float radial=length(cross(ray,viewMatrix[3].xyz))/solarRadius;
        vFade*=smoothstep(.988,1.145,radial);
      }`,
    fragmentShader:`
      uniform float systemOpacity;
      varying float vEdge;
      varying float vFade;
      void main(){
        gl_FragColor=vec4(.20,.34,.39,.16*systemOpacity*vFade*(1.-smoothstep(.0,1.,abs(vEdge))));
      }`
  }));
  system.add(orbitLines);
}

function buildBelt(parts) {
  const transform = new THREE.Object3D();
  for (let i=0; i<3; i++) {
    const rock = new THREE.InstancedMesh(parts['rock'+i].geometry,
      new THREE.MeshLambertMaterial({color:0x897b71}),32);
    for (let j=0;j<rock.count;j++) {
      const a=Math.random()*TAU, r=39.5+(Math.random()-.5)*6;
      transform.position.set(r*Math.cos(a),Math.random()*1.7-.85,r*Math.sin(a));
      transform.rotation.set(a,Math.random()*TAU,Math.random()*TAU);
      transform.scale.setScalar(.03+Math.random()*.115);
      transform.updateMatrix();
      rock.setMatrixAt(j,transform.matrix);
    }
    system.add(rock);
  }
  const xyz=[],brightness=[];
  for (let i=0;i<2200;i++) {
    const a=Math.random()*TAU, r=39.5+3*(Math.random()+Math.random()-1);
    xyz.push(r*Math.cos(a),Math.random()*1.6-.8,r*Math.sin(a));
    brightness.push(.36+.56*Math.random());
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('brightness',new THREE.Float32BufferAttribute(brightness,1));
  const dust=new THREE.Points(geometry,new THREE.ShaderMaterial({
    uniforms:{viewport:{value:viewport},renderDensity,systemOpacity},
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform vec2 viewport;
      uniform float renderDensity,systemOpacity;
      attribute float brightness;
      varying vec4 tint;
      varying float softness;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float depth=-p.z;
        // Preserve the distant belt's perspective. Only the mesh rocks grow
        // beyond five CSS pixels as the camera passes through the belt.
        float diameter=min(.1*viewport.y/max(depth,1.),2.75+2.4*brightness);
        // Choose the outline in CSS pixels too, so a resolution change
        // mid-drag cannot switch a fleck back to a square.
        softness=smoothstep(2.25,3.5,diameter);
        gl_PointSize=diameter*renderDensity;
        tint=vec4(brightness*vec3(1.,.92,.83),.24*systemOpacity*smoothstep(1.5,7.5,depth));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec4 tint;
      varying float softness;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        q.x+=(tint.r-.64)*q.y;
        float edge=smoothstep(.10,1.,dot(q,q));
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-softness*edge));
      }`
  }));
  system.add(dust);
}

// Fade the rest of the system before culling it. Avoid a single frame in
// which the other planets, belt, orbits and solar glow all disappear at once.
function fadeSystem(value) {
  if (value===systemOpacity.value) return;
  systemOpacity.value=value;
  system.visible=value>0;
  for (const node of system.children) {
    const m=node.material;
    if (!m || m.isShaderMaterial) continue;
    const base=m.userData;
    if (base.opacity===undefined) base.opacity=m.opacity;
    m.opacity=base.opacity*value;
    if (!m.transparent) {
      if (!base.color) base.color=m.color.clone();
      m.color.copy(base.color).multiplyScalar(value);
    }
  }
}
