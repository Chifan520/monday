// Display orbits. The JPL J2000 eccentricities set the upper bounds. The
// exhibit's lengths, inclinations, starting longitudes and periods are artistic.
const Orbits = (() => {
  // [eccentricity, opening inclination, sign of E0, plane rotation about the
  // opening radius]. The last angle preserves every initial sky position.
  const elements = {
    Mercury: [.20563593, -.040, -1, -.034],
    Venus:   [.00677672,  .026,  1,  .027],
    Earth:   [.01671123,  .000, -1, -.015],
    Mars:    [.09339410,  .035, -1,  .040],
    Jupiter: [.04838624, -.040, -1,  .150],
    Saturn:  [.05386179,  .052,  1,  .000],
    Uranus:  [.04725744, -.023,  1,  .045],
    Neptune: [.00859048,  .030, -1,  .045]
  };

  function create(body) {
    const [sourceE, inclination, sign, turn] = elements[body.en];
    const a = body.orbit;
    // Preserve clear lanes in the compressed map. At E = ±π/2 the distance
    // from the focus is exactly a. Rotate this point onto the authored pose.
    const e = Math.min(sourceE, .07, .9 / a);
    const q = Math.sqrt(1 - e * e);
    // Tilt a fixed plane, never the camera. This keeps the approaching
    // Jupiter inside the desktop frame and separates the distant tracks.
    const sinI=Math.sin(inclination), cosI=Math.cos(inclination);
    const c=Math.cos(body.phase), s=Math.sin(body.phase);
    const ct=Math.cos(turn), st=Math.sin(turn);
    const radial=[c,-s*sinI,-s*cosI];
    const tangent=[-s*ct,-c*ct*sinI+st*cosI,-c*ct*cosI-st*sinI];
    // Rotate the basis back from the opening true anomaly to perihelion.
    const major=radial.map((r,i)=>-e*r-sign*q*tangent[i]);
    const minor=radial.map((r,i)=>sign*q*r-e*tangent[i]);
    return {
      a, b:a*q, e, major, minor,
      start:sign * (Math.PI / 2 - e), rate:body.speed * .026
    };
  }

  function solve(mean, e) {
    // M = E - e sin E. Two Newton steps suffice for the bounded eccentricities.
    let E = mean + e * Math.sin(mean);
    for (let i=0; i<2; i++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
    return E;
  }

  function sample(path, E, out, tangent=false) {
    const {a,b,e,major,minor} = path;
    const c=Math.cos(E), s=Math.sin(E);
    const u = a * (tangent ? -s : c-e);
    const v = b * (tangent ? c : s);
    return out.set(u*major[0]+v*minor[0], u*major[1]+v*minor[1], u*major[2]+v*minor[2]);
  }

  function place(path, mean, out) {
    return sample(path, solve(mean, path.e), out);
  }

  return {create, solve, sample, place, segments:256};
})();
