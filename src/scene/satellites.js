// The Moon is both an orbiting satellite and one of the ten navigable bodies.
// The other satellites reuse the light globe/rock meshes and carry their own maps.
function satelliteMaterial(map,eclipse,haze) {
  return new THREE.ShaderMaterial({
    defines:{BLOCKERS:1},
    uniforms:{...eclipse,albedo:{value:map},haze:{value:haze},visibility:{value:1}},
    vertexShader:`
      varying vec2 vUv;
      varying vec3 vN, vOffset;
      void main() {
        vUv=uv;
        vN=normalMatrix*normal;
        vOffset=mat3(modelViewMatrix)*position/length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      ${Eclipses.fragment}
      uniform sampler2D albedo;
      uniform float visibility,haze;
      uniform vec3 illumination;
      varying vec2 vUv;
      varying vec3 vN,vOffset;
      void main() {
        vec3 normal=normalize(vN);
        float mu=dot(normal,illumination);
        float day=smoothstep(-.085,.15,mu);
        float light=day*(.14+.82*sqrt(max(0.,mu)))*transmission(vOffset,illumination);
        vec3 lit=texture2D(albedo,vUv).rgb*(.086+light)+vec3(.01,.015,.025)*(1.-day);
        lit+=vec3(.84,.56,.21)*haze*pow(1.-abs(normal.z),2.)*(.1+light);
        gl_FragColor=vec4(lit,1.)*visibility;
      }`
  });
}

function buildSatellites(parts) {
  const moon=addBody(MOON_DATA,parts);
  moon.parentPlanet=planetMeshes.find(p=>p.en==='Earth');
  moonEntries.push(moon);
  for (const parent of planetMeshes) {
    (SATELLITE_ORBITS[parent.en] || []).forEach((data,index)=>{
      const lunar=data.key==='moon';
      const eclipse=lunar ? moon.low.userData.eclipse : Eclipses.create(1);
      let mesh=moon.mesh;
      if (!lunar) {
        const geo=parent.en==='Mars' ? parts['rock'+index].geometry : parts.moon_low.geometry;
        const mat=satelliteMaterial(satelliteTexture(data.key),eclipse,data.key==='titan' ? .48 : 0);
        mesh=new THREE.Mesh(geo,mat);
        scene.add(mesh);
      }
      const tilt=parent.en==='Neptune' ? .38 : THREE.MathUtils.degToRad(parent.tilt);
      // The authored lunar position was (d cos A, rise sin A, d sin A).
      // Convert that exact point to polar coordinates in the inclined plane.
      const inclination=Math.atan2(data.rise || 0,data.dist);
      const ci=Math.cos(inclination),si=Math.sin(inclination);
      const start=Math.atan2(Math.sin(data.angle)/ci,Math.cos(data.angle));
      const dist=Math.hypot(data.dist,(data.rise || 0)*Math.sin(data.angle));
      satellites.push({...data,index,parent,mesh,eclipse,lunar,tilt,ci,si,dist,start,angle:start});
    });
  }
}

const moonBasis=new THREE.Matrix4();
const pole=new THREE.Vector3(), inward=new THREE.Vector3(), right=new THREE.Vector3();

function placeSatellite(m,amount) {
  const c=Math.cos(m.angle),s=Math.sin(m.angle);
  // The map keeps the original Earth/Moon separation. For the framed Earth
  // use a smaller, inclined display orbit so the Moon clears both panels.
  const tilt=m.lunar ? -.77*amount : m.tilt;
  const ca=Math.cos(tilt), sa=Math.sin(tilt);
  const {ci,si}=m;
  const distance=m.lunar ? THREE.MathUtils.lerp(m.dist,1.98,amount) : m.dist;
  const offset=m.mesh.position.set(c*ca-s*si*sa,c*sa+s*si*ca,s*ci);
  // +Z is the same near-side meridian throughout each revolution. Equatorial
  // and inclined orbits use their plane normal rather than a camera-facing up.
  pole.set(-sa*ci,ca*ci,-si);
  inward.copy(offset).negate();
  right.crossVectors(pole,inward);
  moonBasis.makeBasis(right,pole,inward);
  const axis=m.lunar ? MOON_DATA.axis : m.mesh;
  axis.quaternion.setFromRotationMatrix(moonBasis);
  offset.multiplyScalar(distance).add(m.parent.mesh.position);
}

function advanceSatellites(step) {
  for (const m of satellites) {
    m.angle=(m.angle-step*m.speed)%TAU;
    // Earth uses the framing amount computed by updateCamera later in the frame.
    if (!m.lunar || (m.parent!==zoomedPlanet && m.parent!==departing)) placeSatellite(m,0);
  }
}

function showSatellites() {
  for (const m of satellites) {
    const owned=m.parent===zoomedPlanet || m.parent===departing;
    const selected=m.lunar && (zoomedPlanet===MOON_DATA || departing===MOON_DATA);
    const amount=owned ? portrait : 0;
    if (m.lunar && owned) placeSatellite(m,amount);
    m.mesh.visible=system.visible || owned || selected;
    // Limit the apparent size of a foreground transit, especially when the
    // observer zooms inside the outer satellites' orbits.
    let radius=m.lunar ? THREE.MathUtils.lerp(m.r,.12,amount) : m.r;
    if (owned) {
      const separation=m.mesh.position.distanceTo(camera.position);
      const limit=.14*m.parent.r*separation/Math.max(camDist,.01);
      radius=THREE.MathUtils.lerp(radius,Math.min(radius,Math.max(.001,limit)),amount);
    }
    m.radius=radius;
    m.mesh.scale.setScalar(m.lunar ? radius/m.r : radius);
    const uniforms=m.lunar ? MOON_DATA.model.userData : m.mesh.material.uniforms;
    uniforms.visibility.value=(owned || selected) ? 1 : systemOpacity.value;
  }
  Eclipses.update();
}
