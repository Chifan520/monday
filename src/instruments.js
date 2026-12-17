// The optical scales follow the camera. No simulated ship telemetry.
const Instruments = (() => {
  const el=id=>document.getElementById(id);
  const compass=el('compass'), clock=el('utc');
  const degrees=THREE.MathUtils.radToDeg;
  const wrap=a=>(a%360+360)%360;
  const pad=n=>String(n).padStart(3,'0');
  const styles=getComputedStyle(document.documentElement);
  const gold=styles.getPropertyValue('--gold').trim();
  const silver=styles.getPropertyValue('--muted').trim();
  const white=styles.getPropertyValue('--paper').trim();
  let labelsVisible=true, inspected, previousYaw, previousPitch, previousZoom;
  let nextClock=0, mapTop, mapBottom, dialWidth;
  const symbols={
    radius:'<circle cx="12" cy="12" r="8.6"/><path d="M12 12 18 6"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    orbit:'<ellipse cx="12" cy="12" rx="11.3" ry="5.4" transform="rotate(-35 12 12)"/><circle cx="15" cy="10" r="1.5" fill="currentColor"/>',
    axis:'<circle cx="12" cy="12" r="7.8"/><path d="m7 23 10-22M4 8.5l16 7" />',
    heat:'<path d="M14 13.4V5a2.5 2.5 0 1 0-5 0v8.4a4.5 4.5 0 1 0 5 0ZM11.5 10v8M17 6h4m-4 3h3"/>'
  };

  function subject(p) {
    const i=planetMeshes.indexOf(p);
    const type=i<0 ? (p===SUN_DATA ? '恒星' : '天然卫星') : i<4 ? '类地行星' : i<6 ? '气态巨行星' : '冰巨星';
    el('type').textContent=type;
    el('ordinal').textContent=i<0 ? (p===SUN_DATA ? '太阳系中心' : '地球') : '第'+'一二三四五六七八'[i]+'轨道';
    el('target-name').textContent=p.name;
    el('target-en').textContent=p.en.toUpperCase();
    el('tagline').textContent=p.tagline;
    const stats=[
      ['radius','半径',p.stats[1].value],
      [p===SUN_DATA?'heat':'orbit',p.stats[2].label,p.stats[2].value],
      ['axis','轴倾角',p.tilt+'°']
    ];
    el('target-stats').innerHTML=stats.map(([icon,label,value])=>{
      const [,n,unit]=value.match(/^([0-9,.]+) *(.*)$/);
      return `<div><dt><svg viewBox="0 0 24 24" aria-hidden="true">${symbols[icon]}</svg>${label}</dt>
        <dd>${n}<small class="${unit==='°'?'angle':''}">${unit}</small></dd></div>`;
    }).join('');
    const other=getMoonForPlanet(p) || getPlanetForMoon(p);
    const link=el('companion');
    link.hidden=!other;
    if (other) {
      link.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path fill="currentColor" stroke="none" d="M12 3a9 9 0 1 0 0 18c-6-4-6-14 0-18Z"/></svg>'+other.name;
      link.onclick=()=>zoomToPlanet(other);
    }
    lctx.clearRect(0,0,innerWidth,innerHeight);
    previousPitch=null;
  }

  function resize() {
    const scale=Math.min(2,devicePixelRatio);
    dialWidth=compass.clientWidth;
    compass.width=Math.round(dialWidth*scale);
    compass.height=Math.round(compass.clientHeight*scale);
    compass.getContext('2d').setTransform(scale,0,0,scale,0,0);
    mapTop=document.querySelector('header').getBoundingClientRect().bottom+5;
    mapBottom=document.querySelector('footer').getBoundingClientRect().top-8;
    previousPitch=previousYaw=null;
  }

  function bearing(yaw) {
    const value=wrap(degrees(yaw));
    if (previousYaw!==null && Math.abs(value-previousYaw)<.04) return;
    previousYaw=value;
    el('azimuth').textContent=pad(Math.round(value)%360)+'°';
    if (!dialWidth) return;
    const ctx=compass.getContext('2d'), mid=dialWidth/2;
    ctx.clearRect(0,0,dialWidth,31);
    ctx.textAlign='center';
    ctx.font='10px DMMono,monospace';
    for(let a=Math.floor(value-26);a<=value+26;a++) {
      const x=Math.round(mid+(a-value)*mid/26)+.5;
      ctx.globalAlpha=Math.max(0,Math.min(.92,(mid-Math.abs(mid-x))/(mid*.42)));
      ctx.fillStyle=a%5 ? '#69717b' : silver;
      ctx.fillRect(x,25,1,a%5 ? -4 : -8);
      if (a%10===0 && Math.abs(a-value)>3) ctx.fillText(pad(wrap(a)),x,11);
    }
    ctx.globalAlpha=1;
    ctx.fillStyle=gold;
    ctx.beginPath(); ctx.moveTo(mid-3.5,30); ctx.lineTo(mid,24); ctx.lineTo(mid+3.5,30); ctx.fill();
  }

  // The etched arc is stationary between drags. Paint only when the elevation changes.
  function pitch() {
    const value=degrees(rotX);
    if (previousPitch!==null && Math.abs(value-previousPitch)<.05) return;
    previousPitch=value;
    const c=lctx, {x,y,size}=framing(), small=stacked();
    const r=size*.5+(small?13:Math.min(innerWidth*.036,60));
    c.clearRect(0,0,innerWidth,innerHeight);
    if (innerWidth-x-r<(small?18:46) || innerHeight<460) return;
    c.save();
    c.translate(x,y);
    const span=small?34:44;
    c.font='11px DMMono,monospace';
    c.textBaseline='middle';
    c.strokeStyle=silver;
    c.fillStyle=silver;
    for(let a=Math.ceil((value-span)/2)*2;a<=value+span;a+=2) {
      if (Math.abs(a)>90) continue;
      const t=(value-a)*Math.PI/180;
      const cos=Math.cos(t), sin=Math.sin(t);
      const len=a%10 ? 4 : 11;
      c.globalAlpha=Math.max(0,Math.min(1,(span-Math.abs(value-a))/14))*(a%10 ? .47 : .82);
      c.beginPath(); c.moveTo(r*cos,r*sin); c.lineTo((r+len)*cos,(r+len)*sin); c.stroke();
      if (!small && !(a%20) && Math.abs(a-value)>5) c.fillText((a>0?'+':'')+a+'°',(r+20)*cos,(r+20)*sin);
    }
    c.globalAlpha=1;
    c.fillStyle=gold;
    c.fillRect(r-10,-.75,small?21:29,1.5);
    if (!small) c.fillText((value>0?'+':'')+value.toFixed(1)+'°',r+26,0);
    c.restore();
  }

  const pos=new THREE.Vector3();
  function project(p) {
    p.mesh.getWorldPosition(pos);
    const dist=pos.distanceTo(camera.position);
    pos.project(camera);
    if (pos.z>1 || pos.z< -1) return null;
    const r=innerHeight*p.r/(2*dist*Math.tan(camera.fov*Math.PI/360));
    return {p,x:(1+pos.x)*innerWidth/2,y:(1-pos.y)*innerHeight/2,r,dist};
  }

  function starMap() {
    const c=lctx,w=innerWidth,h=innerHeight;
    c.clearRect(0,0,w,h);
    const zoom=(startDistance()/camDist).toFixed(2)+'×';
    if (zoom!==previousZoom) el('magnification').textContent=previousZoom=zoom;
    if (!labelsVisible) return;
    const target=panel.classList.contains('open') ? inspected : hover;
    const mobile=stacked();
    const points=bodies.map(project).filter(Boolean).sort((a,b)=>a.dist-b.dist);
    // Try both sides of a disk. Reserve all visible bodies, the map controls and placed labels.
    const boxes=points.map(({p,x,y,r})=>[x,y,r*(p.en==='Saturn'?2.2:1),r]);
    boxes.push([w-154,mapBottom-25,160,27]);
    c.save();
    c.font=(mobile?'12px':'13px')+' "PingFang SC",sans-serif';
    c.textBaseline='middle';
    for (const {p,x,y,r,dist} of points) {
      if (p===SUN_DATA || (p===MOON_DATA && target!==p)) continue;
      if (x<0 || x>w || y<mapTop || y>mapBottom) continue;
      if (points.some(q=>q.dist<dist && Math.hypot(q.x-x,q.y-y)<q.r)) continue;
      const active=target===p;
      const gap=r*(p.en==='Saturn'?1.33:1)+ (mobile?13:21);
      const width=c.measureText(p.name).width/2;
      const side=x>w/2 ? 1 : -1;
      const dirs=[[side,-1],[-side,-1],[side,1],[-side,1]];
      for (const [dx,dy] of dirs) {
        const tx=x+dx*(width+gap*.5),ty=y+dy*gap;
        if (tx-width<10 || tx+width>w-10 || ty<mapTop+9 || ty>mapBottom-10) continue;
        if (boxes.some(([cx,cy,rx,ry])=>Math.abs(cx-tx)<rx+width+6 && Math.abs(cy-ty)<ry+12)) continue;
        boxes.push([tx,ty,width,9]);
        c.strokeStyle=active?gold:'#b0b9c377';
        c.fillStyle=active?gold:white;
        c.textAlign='center';
        c.beginPath();
        c.moveTo(x,y+dy*(r+4)); c.lineTo(tx-dx*(width+5),ty); c.stroke();
        c.fillText(p.name,tx,ty);
        break;
      }
    }
    c.restore();
  }

  function update(now) {
    if (now>=nextClock) {
      clock.textContent=new Date().toISOString().slice(11,19);
      nextClock=now+250;
    }
    bearing(rotY);
    if (fly) {
      if (previousPitch!==null) lctx.clearRect(0,0,innerWidth,innerHeight);
      previousPitch=null;
    } else if (zoomedPlanet) pitch();
    else {
      previousPitch=0;
      starMap();
    }
  }

  function bind() {
    resize();
    window.addEventListener('resize',resize);
    document.fonts.ready.then(resize);
    el('archive').onclick=()=>openPanelForZoom(zoomedPlanet);
    function toggle(id,fn) {
      const button=el(id);
      button.onclick=()=>{
        const active=button.getAttribute('aria-pressed')!=='true';
        button.setAttribute('aria-pressed',String(active));
        fn(active);
      };
    }
    toggle('names',on=>{labelsVisible=on;});
    toggle('orbits',on=>{orbitLines.visible=on;});
    el('plus').onclick=()=>scrollDistance(-targetDist*.20);
    el('minus').onclick=()=>scrollDistance(targetDist*.25);
    function navigate(step) {
      const from=zoomedPlanet || (panel.classList.contains('open') && inspected) || SUN_DATA;
      zoomToPlanet(bodies[(bodies.indexOf(from)+step+bodies.length)%bodies.length]);
    }
    el('previous').onclick=()=>navigate(-1);
    el('next').onclick=()=>navigate(1);
    window.addEventListener('keydown',e=>{
      if (e.metaKey || e.altKey || e.ctrlKey || !ready) return;
      if (e.key==='ArrowLeft') navigate(-1);
      else if (e.key==='ArrowRight') navigate(1);
      else if (/^[0-9]$/.test(e.key)) zoomToPlanet(bodies[+e.key]);
    });
    const fullscreen=el('fullscreen');
    fullscreen.hidden=!document.fullscreenEnabled;
    fullscreen.onclick=async()=>{
      try {
        if(document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        setNotice('当前窗口不支持全屏');
        setTimeout(()=>{if(notice.textContent==='当前窗口不支持全屏')setNotice('');},2200);
      }
    };
    document.addEventListener('fullscreenchange',()=>{
      const on=!!document.fullscreenElement;
      fullscreen.setAttribute('aria-pressed',String(on));
      fullscreen.title=on?'退出全屏':'全屏';
      fullscreen.setAttribute('aria-label',fullscreen.title);
    });
  }
  return {bind,update,subject,inspect(p){ inspected=p; }};
})();
