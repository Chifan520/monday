// Keep the map unobstructed. Menus are mutually exclusive and only opened by the user.
const Instruments = (() => {
  const el=id=>document.getElementById(id);
  const menus={catalog:'bodies',settings:'options'};
  const label=getComputedStyle(document.documentElement).getPropertyValue('--label').trim();
  let labelsVisible=true, inspected, previousZoom, mapTop, mapBottom, clear=false, painted=false;

  function subject(p) {
    el('target-name').textContent=p ? p.name : '';
    el('target-en').textContent=p ? p.en.toUpperCase() : 'SOLAR SYSTEM · 3D';
  }

  function resize() {
    mapTop=document.querySelector('header').getBoundingClientRect().bottom+4;
    mapBottom=document.querySelector('footer').getBoundingClientRect().top-4;
  }
  function dismiss() {
    let handled=false;
    for(const [key,id] of Object.entries(menus)) {
      const menu=el(id), button=el(key);
      if (menu.hidden) continue;
      if (menu.contains(document.activeElement)) button.focus({preventScroll:true});
      menu.hidden=true;
      button.setAttribute('aria-expanded','false');
      handled=true;
    }
    return handled;
  }
  function toggleMenu(key) {
    const menu=el(menus[key]);
    const open=menu.hidden;
    dismiss();
    closePanel();
    if (open) {
      menu.hidden=false;
      el(key).setAttribute('aria-expanded','true');
      const selected=key==='catalog' && menu.querySelector('[aria-pressed=true]');
      (selected || menu.querySelector('button')).focus({preventScroll:true});
    }
  }
  function clearView(on) {
    dismiss();
    closePanel();
    clear=on;
    document.body.classList.toggle('clear',on);
    orbitLines.visible=!on && el('orbits').getAttribute('aria-pressed')==='true';
    if (on) {
      const hint='单击画面或按 Esc 返回';
      setNotice(hint);
      setTimeout(()=>{ if(notice.textContent===hint) setNotice(''); },1700);
    } else {
      setNotice('');
      resize();
    }
  }
  function restore() {
    if (!clear) return false;
    clearView(false);
    return true;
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
    const target=!panel.hidden ? inspected : hover;
    const points=bodies.map(project).filter(Boolean).sort((a,b)=>a.dist-b.dist);
    // Try both sides of each disk, reserving enough room for its neighbors.
    const boxes=points.map(({p,x,y,r})=>[x,y,r*(p.en==='Saturn'?2.2:1),r]);

    c.save();
    c.font='11px "Courier New","PingFang SC",monospace';
    c.textBaseline='middle';
    for (const {p,x,y,r,dist} of points) {
      if (p===SUN_DATA || (p===MOON_DATA && target!==p)) continue;
      if (x<0 || x>w || y<mapTop || y>mapBottom) continue;
      if (points.some(q=>q.dist<dist && Math.hypot(q.x-x,q.y-y)<q.r)) continue;
      const active=target===p;
      const gap=r*(p.en==='Saturn'?1.48:1)+16;
      const width=c.measureText(p.name).width/2;
      const side=x>w/2 ? 1 : -1;
      const dirs=[[side,-1],[-side,-1],[side,1],[-side,1]];
      for (const [dx,dy] of dirs) {
        const tx=x+dx*(width+7),ty=y+dy*gap;
        if (tx-width<10 || tx+width>w-10 || ty<mapTop+9 || ty>mapBottom-10) continue;
        if (boxes.some(([cx,cy,rx,ry])=>Math.abs(cx-tx)<rx+width+6 && Math.abs(cy-ty)<ry+12)) continue;
        boxes.push([tx,ty,width,9]);
        const ix=Math.round(tx), iy=Math.round(ty);
        c.fillStyle=active ? '#c8e4ff' : label;
        c.textAlign='center';
        c.fillText(p.name,ix,iy);
        c.beginPath(); c.arc(ix-dx*(width+5),iy,1.5,0,TAU); c.fill();
        break;
      }
    }
    c.restore();
  }

  function update() {
    if (zoomedPlanet || fly || clear) {
      if (painted) lctx.clearRect(0,0,innerWidth,innerHeight);
      painted=false;
      return;
    }
    painted=true;
    starMap();
  }

  function bind() {
    resize();
    window.addEventListener('resize',resize);
    document.fonts.ready.then(resize);
    for (const key of Object.keys(menus)) el(key).onclick=()=>toggleMenu(key);
    el('clear-view').onclick=()=>clearView(true);
    el('archive').onclick=()=>panel.hidden ? openPanelForZoom(zoomedPlanet) : closePanel();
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
      const from=zoomedPlanet || (!panel.hidden && inspected) || SUN_DATA;
      zoomToPlanet(bodies[(bodies.indexOf(from)+step+bodies.length)%bodies.length]);
    }
    window.addEventListener('keydown',e=>{
      if (e.metaKey || e.altKey || e.ctrlKey || !ready) return;
      if (e.key==='Escape') {
        if (restore() || dismiss()) return;
        if (!panel.hidden) closePanel();
        else if (zoomedPlanet) zoomOut();
      } else if (e.key.toLowerCase()==='h' && !e.repeat) clearView(!clear);
      else if (e.key==='ArrowLeft') navigate(-1);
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
      fullscreen.textContent=fullscreen.title=on?'退出全屏':'全屏';
      fullscreen.setAttribute('aria-label',fullscreen.title);
    });
  }
  return {bind,update,subject,dismiss,restore,inspect(p){ inspected=p; }};
})();
