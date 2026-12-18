// Each satellite keeps the same map anchor and orbital phase while it is
// inspected. The twelve lightweight map meshes never receive an HD texture.
function buildSatellites(parts) {
  SatelliteMaps.init(parts);
  const moon=addBody(MOON_DATA,parts);
  for (const parent of planetMeshes) {
    parent.moons=[];
    (SATELLITE_ORBITS[parent.en] || []).forEach((data,index)=>{
      const lunar=data.key==='moon';
      const eclipse=lunar ? moon.low.userData.eclipse : Eclipses.create(1);
      let mesh=moon.mesh;
      if (!lunar) {
        const geo=parts[data.key+'_low']?.geometry || parts.moon_low.geometry;
        const mat=SatelliteMaps.material(data.key,eclipse);
        mesh=new THREE.Mesh(geo,mat);
        if (geo!==parts.moon_low.geometry) scene.add(mesh);
      }
      const tilt=parent.en==='Neptune' ? .38 : THREE.MathUtils.degToRad(parent.tilt);
      // The authored lunar position was (d cos A, rise sin A, d sin A).
      // Convert that exact point to polar coordinates in the inclined plane.
      const inclination=Math.atan2(data.rise || 0,data.dist);
      const ci=Math.cos(inclination),si=Math.sin(inclination);
      const start=Math.atan2(Math.sin(data.angle)/ci,Math.cos(data.angle));
      const dist=Math.hypot(data.dist,(data.rise || 0)*Math.sin(data.angle));
      const target=lunar ? moon : SmallWorlds.register(
        data.key,{...MOON_ARCHIVES[data.key],kind:'moon',r:data.r},mesh);
      target.parentPlanet=parent;
      parent.moons.push(target);
      const satellite={...data,index,parent,target,mesh,eclipse,lunar,tilt,ci,si,dist,start,angle:start};
      satellites.push(satellite);
      target.satellite=satellite;
    });
  }
  SatelliteMaps.build(parts.moon_low.geometry);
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
  if (!m.lunar) m.target.mesh.position.copy(offset);
}

function advanceSatellites(step) {
  for (const m of satellites) {
    m.angle=(m.angle-step*m.speed)%TAU;
    // Keep every phase running, but skip invisible transforms when isolated.
    // The return flight restores all anchors before the map becomes visible.
    if (!system.visible && !departing && m.parent!==zoomedPlanet && m.target!==zoomedPlanet) continue;
    // Earth uses the framing amount computed by updateCamera later in the frame.
    if (!m.lunar || (m.parent!==zoomedPlanet && m.parent!==departing)) placeSatellite(m,0);
  }
}

function showSatellites() {
  for (const m of satellites) {
    const owned=m.parent===zoomedPlanet || m.parent===departing;
    const selected=m.target===zoomedPlanet || m.target===departing;
    const amount=owned ? portrait : 0;
    if (m.lunar && owned) placeSatellite(m,amount);
    m.mesh.visible=(selected && m.lunar) || owned || (system.visible && (!selected || portrait<isolateAt));
    if (!m.mesh.visible && !selected) continue;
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
  SatelliteMaps.update();
}
