// Small, repeatable illustrations on the original low-poly moons. Each
// texture has its own seed and palette and is generated once, offline.
const satelliteTexture = (()=>{
  const palette={
    io:       [[157,77,27],[255,227,128]],
    europa:   [[144,109,85],[237,232,208]],
    ganymede: [[71,61,57],[185,177,163]],
    callisto: [[57,46,40],[154,133,111]],
    titan:    [[150,84,23],[247,191,97]],
    triton:   [[105,121,132],[231,213,197]],
    phobos:   [[61,56,54],[158,138,114]],
    deimos:   [[91,77,64],[166,151,129]]
  };
  const w=256, h=128;
  function terrain(random) {
    // Tileable value noise with independent octaves on the UV grid.
    const elevation=new Float32Array(w*h);
    let amplitude=.48;
    for (let scale=32; scale>=1; scale/=2) {
      const columns=w/scale;
      const lattice=Float32Array.from({length:columns*(1+h/scale)},random);
      for (let y=0;y<h;y++) {
        const row=Math.floor(y/scale)*columns;
        const fy=y%scale/scale;
        for (let x=0;x<w;x++) {
          const i=Math.floor(x/scale), a=row+i,b=row+(i+1)%columns;
          const fx=x%scale/scale;
          const top=lattice[a]*(1-fx)+lattice[b]*fx;
          const bottom=lattice[a+columns]*(1-fx)+lattice[b+columns]*fx;
          elevation[y*w+x]+=amplitude*(top*(1-fy)+bottom*fy);
        }
      }
      amplitude*=.55;
    }
    return elevation;
  }
  function map(key) {
    let seed=31;
    for (const c of key) seed=Math.imul(seed,131)+c.charCodeAt(0);
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const canvas=document.createElement('canvas');
    canvas.width=w;
    canvas.height=h;
    const ctx=canvas.getContext('2d');
    const pixels=ctx.createImageData(w,h);
    const field=terrain(random);
    const [dark,light]=palette[key];
    for (let i=0;i<field.length;i++) {
      const u=i%w/w*2*Math.PI, lat=2*Math.floor(i/w)/h-1;
      let k=field[i]*1.55-.26;
      if (key==='titan') k=.53-.17*Math.cos(6*lat)+.26*k+.04*Math.sin(19*lat+Math.sin(u));
      if (key==='triton') k+=.48*THREE.MathUtils.smoothstep(lat+.08*Math.sin(u*4),.24,.54);
      if (key==='ganymede') {
        // Brighter grooved terrain interrupted by older dark regions.
        const plains=THREE.MathUtils.smoothstep(k,.24,.58);
        k+=plains*(.10+.046*Math.sin(u*26+lat*57+field[i]*14))-.058;
      }
      if (key==='io') k=.64+.32*Math.sin(10*k)+random()*.15;
      k=THREE.MathUtils.clamp(k,0,1);
      for(let c=0;c<3;c++) pixels.data[i*4+c]=dark[c]+(light[c]-dark[c])*k;
      pixels.data[i*4+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    if (key==='europa' || key==='ganymede') {
      // Curved ice fractures and bundles of nearly parallel grooves.
      const ice=key==='europa';
      ctx.strokeStyle=ice ? '#763a2599' : '#e1dcd15e';
      for(let i=0;i<(ice?80:24);i++){
        const x=random()*w,y=random()*h,d=(random()-.5)*92;
        ctx.lineWidth=.32+random()*.95;
        for(const shift of [-w,0,w]) for(let j=0;j<(ice?1:4);j++){
          ctx.beginPath();
          ctx.moveTo(x+shift,y+j*1.7);
          ctx.quadraticCurveTo(x+shift+19,y+12+j*1.7,x+shift+54,y+d+j*1.7);
          ctx.stroke();
        }
      }
    }
    if (key!=='titan' && key!=='europa') {
      const volcanic=key==='io';
      const count=volcanic ? 83 : key==='callisto' ? 610 : 157;
      for (let i=0;i<count;i++) {
        const x=random()*w,y=random()*h;
        const r=key==='phobos' && !i ? 17 : .55+random()**4*(volcanic ? 8 : 4.4);
        for (const center of [x-w,x,x+w]) {
          if (center+r<0 || center-r>w) continue;
          const g=ctx.createRadialGradient(center,y,0,center,y,r);
          g.addColorStop(0,volcanic ? '#331907' : '#312d2bb0');
          g.addColorStop(.54,volcanic ? '#c23a0d88' : '#362c2455');
          g.addColorStop(.74,volcanic ? '#ec7f195f' : '#f9f1da80');
          g.addColorStop(1,'#fbf2db00');
          ctx.globalAlpha=volcanic ? 1 : .5+.42*Math.sin(x*2+y);
          ctx.fillStyle=g;
          ctx.fillRect(center-r,y-r,2*r,2*r);
        }
      }
    }
    if (key==='triton') {
      ctx.globalAlpha=.45;
      ctx.strokeStyle='#635146';
      for (let i=0;i<36;i++) {
        const x=8+random()*(w-20),y=h*(.67+.25*random());
        ctx.lineWidth=.5+random();
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.quadraticCurveTo(x+1,y-2,x+1+random()*7,y-3-random()*3);
        ctx.stroke();
      }
    }
    const texture=new THREE.CanvasTexture(canvas);
    texture.name=key;
    texture.flipY=false;
    texture.wrapS=THREE.RepeatWrapping;
    return texture;
  }
  return map;
})();
