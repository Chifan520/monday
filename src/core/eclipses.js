// Analytic soft shadows, local to a planet and its moons. In view space
// each blocker is a centre and radius, in units of the receiving globe.
const Eclipses = (() => {
  const single=`
    float shadow(vec3 point, vec3 light, vec4 blocker) {
      if (blocker.w<=0.) return 1.;
      vec3 d=blocker.xyz-point;
      float along=dot(d,light);
      if (along<=0.) return 1.;
      float distanceToRay=length(d-light*along);
      float edge=min(.6*blocker.w,.004+.006*along);
      return .25+.75*smoothstep(blocker.w-edge,blocker.w+edge,distanceToRay);
    }
  `;
  const fragment=`
    #ifdef BLOCKERS
      ${single}
      uniform vec4 blockers[BLOCKERS];
      float transmission(vec3 point, vec3 light) {
        float through=1.;
        for (int i=0;i<BLOCKERS;i++) {
          through*=shadow(point,light,blockers[i]);
        }
        return through;
      }
    #endif
  `;
  function create(count) {
    return {
      illumination:{value:new THREE.Vector3(0,0,1)},
      blockers:{value:Array.from({length:count},()=>new THREE.Vector4(0,0,0,0))}
    };
  }
  const portraitLight=new THREE.Vector3(-.84,.44,.29).normalize();
  const earthLight=new THREE.Vector3(-.85,.48,-.095).normalize();
  const delta=new THREE.Vector3();
  const viewRotation=new THREE.Matrix3();

  function update() {
    viewRotation.setFromMatrix4(camera.matrixWorldInverse);
    for (const m of satellites) {
      const p=m.parent;
      if (!p.mesh.visible && !m.mesh.visible) continue;
      const surface=p.low.userData.eclipse;
      const light=surface.illumination.value;
      if (!m.index) {
        light.copy(p.mesh.position).negate().transformDirection(camera.matrixWorldInverse)
          .lerp(p.en==='Earth' ? earthLight : portraitLight,p.model.userData.portrait.value).normalize();
      }
      const moonLight=m.eclipse.illumination.value.copy(light);
      if (m.key==='moon') moonLight.lerp(portraitLight,MOON_DATA.model.userData.portrait.value).normalize();
      const target=surface.blockers.value[m.index], reverse=m.eclipse.blockers.value[0];
      const radius=m.radius;
      delta.copy(m.mesh.position).sub(p.mesh.position).applyMatrix3(viewRotation);
      // A body entirely outside the light cylinder cannot cast either shadow.
      const depth=delta.dot(light);
      const nearAxis=delta.lengthSq()-depth*depth < (p.r+radius+.1)**2;
      const active=p.mesh.visible && m.mesh.visible && nearAxis;
      if (active && depth>0) {
        target.set(delta.x/p.r,delta.y/p.r,delta.z/p.r,radius/p.r);
      } else target.w=0;
      if (active && depth<0) {
        reverse.set(-delta.x/radius,-delta.y/radius,-delta.z/radius,p.r/radius);
      } else reverse.w=0;
    }
  }
  return {single,fragment,create,update};
})();
