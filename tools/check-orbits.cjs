// Run the same orbit math as the offline page, with no WebGL dependency.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const THREE=require('../libs/three.min.js');
const code=['data','orbits'].map(file=>readFileSync(join(__dirname,'../src/core',file+'.js'),'utf8'));
const cameraCode=readFileSync(join(__dirname,'../src/zoom.js'),'utf8');
const {PLANETS,SUN_DATA,Orbits,startDistance,startElevation}=vm.runInNewContext(
  [...code,cameraCode,'({PLANETS,SUN_DATA,Orbits,startDistance,startElevation})'].join('\n'),
  {THREE,innerWidth:1440,innerHeight:900}
);
const tau=2*Math.PI;
const samples=4096;
const p=new THREE.Vector3(), t=new THREE.Vector3(), v=new THREE.Vector3();
const openingInclinations=[-.040,.026,0,.035,-.040,.052,-.023,.030];
let outer=0, gap=Infinity;
for(const body of PLANETS) {
  const path=Orbits.create(body);
  const {a,b,e,start}=path;
  const inner=a*(1-e);
  if(outer) gap=Math.min(gap,inner-outer);
  outer=a*(1+e);
  assert.ok(e>0 && e<=.07 && a*e<=.900001);
  Orbits.place(path,start,p);
  const z=-Math.sin(body.phase)*body.orbit;
  const inclination=openingInclinations[PLANETS.indexOf(body)];
  const expected=v.set(Math.cos(body.phase)*body.orbit,z*Math.sin(inclination),z*Math.cos(inclination));
  assert.ok(p.distanceTo(expected)<1e-9,body.en+' opening moved');
  const first=p.clone();
  let min=Infinity, max=0, maxError=0, speedMin=Infinity, speedMax=0;
  for(let i=0;i<=samples;i++) {
    const M=start+tau*i/samples;
    const E=Orbits.solve(M,e);
    assert.ok(Math.abs(E-e*Math.sin(E)-M)<1e-10);
    Orbits.place(path,M,p);
    const r=p.length();
    min=Math.min(min,r);
    max=Math.max(max,r);
    const slope=Orbits.sample(path,E,t,true);
    const dEdM=1/(1-e*Math.cos(E));
    const speed=slope.length()*dEdM;
    speedMin=Math.min(speedMin,speed);
    speedMax=Math.max(speedMax,speed);
    // Constant sweep rate, even on the fastest section of the ellipse.
    assert.ok(Math.abs(v.crossVectors(p,slope).length()*dEdM-a*b)<1e-7);
    // The rendered curve is a 256-segment strip. Bound its chord error.
    const step=tau/Orbits.segments, k=Math.floor(E/step);
    const chord=Orbits.sample(path,k*step,t).lerp(Orbits.sample(path,(k+1)*step,v),E/step-k);
    maxError=Math.max(maxError,chord.distanceTo(p));
  }
  assert.ok(p.distanceTo(first)<1e-8);
  assert.ok(Math.abs(min-inner)<1e-5 && Math.abs(max-outer)<1e-5 && maxError<.008);
  assert.ok(Orbits.sample(path,0,t,true).length()/(1-e) > Orbits.sample(path,Math.PI,t,true).length()/(1+e));
  assert.ok(speedMax/speedMin<1.16);
  console.log(body.en, 'r',min.toFixed(3),max.toFixed(3),'speed ratio',(speedMax/speedMin).toFixed(3),'max chord error',maxError.toFixed(5));
}
assert.ok(gap>=5,'orbit clearance '+gap);
console.log('PASS: 8 full orbits, 4096 intervals each. Minimum radial clearance',gap.toFixed(3));

// A mathematically valid orbit may still push a disc out of the desktop view.
// Check the initial two minutes without touching the framing or tracking a target.
for (const [w,h] of [[960,640],[1024,768],[1280,720],[1440,900],[1920,1080],[2560,1080]]) {
  const camera=new THREE.PerspectiveCamera(45,w/h,.04,3000);
  const d=startDistance(w,h), pitch=startElevation();
  assert.equal(d,Math.max(88,157*h/w));
  assert.equal(pitch,.375);
  camera.position.set(0,d*Math.sin(pitch),d*Math.cos(pitch));
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const view=new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  let margin=Infinity, closest=Infinity, previous=[];
  for (const body of PLANETS) {
    const path=Orbits.create(body);
    // Every projected orbit is convex. Each edge of the outer strip must
    // leave space for the entire inner strip, including on the far side.
    const points=[];
    for(let k=0;k<Orbits.segments;k++){
      Orbits.sample(path,k*tau/Orbits.segments,p);
      p.project(camera);
      points.push(new THREE.Vector2(p.x*w/2,p.y*h/2));
    }
    for (let i=0;i<points.length;i++) {
      const a=points[i], b=points[(i+1)%points.length];
      const normal=new THREE.Vector2(a.y-b.y,b.x-a.x).normalize();
      for (const q of previous) closest=Math.min(closest,normal.dot(q)-normal.dot(a));
    }
    previous=points;
    const seconds=body.en==='Jupiter' ? Math.ceil(tau/path.rate) : 120;
    for (let frame=0;frame<=seconds*30;frame++) {
      Orbits.place(path,path.start+path.rate*frame/30,p);
      for (const plane of view.planes) {
        const clearance=plane.distanceToPoint(p)-body.r;
        assert.ok(clearance>0,body.en+' clipped at '+w+'×'+h+' t='+frame/30);
        margin=Math.min(margin,clearance);
      }
    }
  }
  // A visible centre can still be hidden behind a larger body for a long
  // conjunction. Compare the discs' angular extents from the actual eye.
  let separation=Infinity;
  const visible=[SUN_DATA,...PLANETS].map((body,i)=>({
    body, path:i ? Orbits.create(body) : null, radius:i ? body.r : body.r*.655,
    ray:new THREE.Vector3()
  }));
  for(let frame=0;frame<=240*30;frame++) {
    for(const obj of visible) {
      const {path,ray,radius}=obj;
      if (path) Orbits.place(path,path.start+path.rate*frame/30,ray);
      else ray.set(0,0,0);
      ray.sub(camera.position);
      obj.angle=Math.asin(radius/ray.length());
      ray.normalize();
    }
    for(let i=1;i<visible.length;i++) for(let j=0;j<i;j++) {
      const a=visible[i], b=visible[j];
      const angle=Math.acos(Math.min(1,a.ray.dot(b.ray)))-a.angle-b.angle;
      assert.ok(angle>0,a.body.en+' overlaps '+b.body.en+' at '+w+'×'+h+' t='+frame/30);
      separation=Math.min(separation,angle);
    }
  }
  console.log(w+'×'+h, 'minimum frustum clearance',margin.toFixed(2),'track gap',closest.toFixed(2),
    'px, disc gap',(separation*180/Math.PI).toFixed(3),'degrees');
  assert.ok(closest>4,'projected orbit separation '+closest+' px');
}
console.log('PASS: distinct tracks and eight discs inside the default frame for 120 s, Jupiter for a full orbit, at six desktop sizes.');
console.log('PASS: no Sun/planet disc overlaps in the first 240 s at 30 samples/s.');
