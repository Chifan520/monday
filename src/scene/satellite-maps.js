// A 4×4 atlas, baked from the same packed Blender textures as the portraits.
// Keep the four-pixel gutter out of the UV range to avoid seams at the poles.
const SatelliteMaps=(()=>{
  let albedo,keys;
  function init(parts) {
    const source=parts.phobos_low;
    albedo=source.material.map;
    keys=source.userData.tiles.split(' ');
  }
  function material(key,eclipse) {
    const uniforms={albedo:{value:albedo}};
    if (key) {
      const index=keys.indexOf(key);
      if (index<0) throw new Error('缺少全景贴图 '+key);
      const tile=new THREE.Vector3(index%4,Math.floor(index/4),key==='titan' ? .48 : 0);
      Object.assign(uniforms,eclipse,{tile:{value:tile},visibility:{value:1}});
    }
    const varyings=`
      varying vec2 vUv;
      varying float vHaze, vOpacity;
      varying vec3 vN,vOffset,vLight;
      varying vec4 blocker;
    `;
    return new THREE.ShaderMaterial({
      defines:key ? {} : {BATCH:1},
      uniforms,
      vertexShader:varyings+`
        #ifdef BATCH
          attribute vec4 tile;
          attribute vec3 illumination;
          attribute vec4 obstruction;
        #else
          uniform vec3 tile, illumination;
          uniform float visibility;
          uniform vec4 blockers[1];
        #endif
        void main() {
          vUv=(tile.xy+vec2(.015625,.03125)+uv*vec2(.96875,.9375))*.25;
          vHaze=tile.z;
          vLight=illumination;
          #ifdef BATCH
            mat4 mv=modelViewMatrix*instanceMatrix;
            blocker=obstruction;
            vOpacity=tile.w;
          #else
            mat4 mv=modelViewMatrix;
            blocker=blockers[0];
            vOpacity=visibility;
          #endif
          mat3 frame=mat3(mv)/length(mv[0].xyz);
          vN=frame*normal;
          vOffset=frame*position;
          gl_Position=projectionMatrix*mv*vec4(position,1.);
        }`,
      fragmentShader:varyings+Eclipses.single+`
        uniform sampler2D albedo;
        void main() {
          vec3 normal=normalize(vN);
          float mu=dot(normal,vLight);
          float day=smoothstep(-.085,.15,mu);
          float light=day*(.14+.82*sqrt(max(0.,mu)))*shadow(vOffset,vLight,blocker);
          vec3 lit=texture2D(albedo,vUv).rgb*(.086+light)+vec3(.01,.015,.025)*(1.-day);
          lit+=vec3(.84,.56,.21)*vHaze*pow(1.-abs(normal.z),2.)*(.1+light);
          gl_FragColor=vec4(lit,1.)*vOpacity;
        }`
    });
  }

  // The ten round moons use the same instanced shader throughout a flight.
  // Submit only visible moons and let each one keep its own shadow and fade.
  // The Mars moons have separate irregular silhouettes, as do the nuclei.
  let batch, spheres, tile, light, obstruction, farGeo, nearGeo;
  function build(geometry) {
    spheres=satellites.filter(m=>!m.lunar && m.mesh.geometry===geometry);
    const buffer=n=>new THREE.InstancedBufferAttribute(new Float32Array(n*spheres.length),n)
      .setUsage(THREE.DynamicDrawUsage);
    tile=buffer(4);
    light=buffer(3);
    obstruction=buffer(4);
    function globe(w,h) {
      const geo=new THREE.SphereGeometry(1,w,h,-Math.PI/2);
      const uv=geo.attributes.uv;
      for (let i=0;i<uv.count;i++) uv.setY(i,1-uv.getY(i));
      geo.setAttribute('illumination',light);
      geo.setAttribute('obstruction',obstruction);
      geo.setAttribute('tile',tile);
      return geo;
    }
    farGeo=globe(12,8);
    nearGeo=globe(32,20);
    batch=new THREE.InstancedMesh(farGeo,material(),spheres.length);
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.visible=false;
    scene.add(batch);
  }
  function update() {
    // In a planet's own view keep even small limbs round. On the map
    // switch only on a close pass, at about 18 CSS pixels in radius.
    let n=0, near=!system.visible;
    for (const m of spheres) {
      const {mesh,eclipse}=m;
      if (!mesh.visible) continue;
      if (!near && mesh.position.distanceToSquared(camera.position)<(m.radius*innerHeight*.065)**2) near=true;
      mesh.updateMatrix();
      batch.setMatrixAt(n,mesh.matrix);
      const u=mesh.material.uniforms;
      u.tile.value.toArray(tile.array,n*4);
      tile.array[n*4+3]=u.visibility.value;
      eclipse.illumination.value.toArray(light.array,n*3);
      eclipse.blockers.value[0].toArray(obstruction.array,n*4);
      n++;
    }
    batch.visible=n>0;
    if (!n) return;
    batch.count=n;
    batch.geometry=near ? nearGeo : farGeo;
    batch.instanceMatrix.needsUpdate=tile.needsUpdate=light.needsUpdate=obstruction.needsUpdate=true;
  }
  return {init,material,build,update};
})();
