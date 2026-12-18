// Keep the map unobstructed. Menus are mutually exclusive and only opened by the user.
const Instruments = (() => {
  const el=id=>document.getElementById(id);
  const menus={catalog:'bodies',settings:'options'};
  const fps=el('fps');
  let labelsVisible=true, previousZoom, clear=false, painted=false;
  let fpsCount=0, lastFpsTime;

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
    if (open) {
      menu.hidden=false;
      el(key).setAttribute('aria-expanded','true');
      const selected=key==='catalog' && menu.querySelector('[aria-pressed=true]');
      const focus=selected || menu.querySelector('button');
      focus.focus({preventScroll:true});
      focus.scrollIntoView({block:'nearest'});
    }
  }
  function clearView(on) {
    dismiss();
    clear=on;
    hideHint();
    document.body.classList.toggle('clear',on);
    orbitLines.visible=!on && el('orbits').getAttribute('aria-pressed')==='true';
    requestScene();
    if (on) {
      const hint='单击画面或按 Esc 返回';
      setNotice(hint);
      setTimeout(()=>{ if(notice.textContent===hint) setNotice(''); },1700);
    } else {
      setNotice('');
    }
  }
  function restore() {
    if (!clear) return false;
    clearView(false);
    return true;
  }

  const pos=new THREE.Vector3();
  function starMap() {
    const c=lctx, w=innerWidth, h=innerHeight;
    c.clearRect(0,0,w,h);
    const zoom=(startDistance()/camDist).toFixed(2)+'×';
    if (zoom!==previousZoom) el('magnification').textContent=previousZoom=zoom;
    if (!labelsVisible || inspected) return;
    c.font='10px Courier New';
    for (const p of planetMeshes) {
      pos.copy(p.mesh.position).applyMatrix4(camera.matrixWorldInverse);
      const depth=-pos.z;
      if (depth<=p.r) continue;
      // Keep the original spacing until the approaching disc reaches its
      // label. Use the tangent to its top limb for the remaining clearance.
      const radius=p.r*(p.en==='Saturn' ? 1.32 : 1); // Leave room for the rings and Titan.
      const top=Math.tan(Math.atan2(pos.y,depth)+Math.asin(Math.min(1,radius/Math.hypot(depth,pos.y))));
      const upper=(1-top*camera.projectionMatrix.elements[5])*h/2;
      pos.applyMatrix4(camera.projectionMatrix);
      const x=(1+pos.x)*w/2, y=Math.min((1-pos.y)*h/2-p.r*14,upper-7);
      if (x>w-20 || x<0 || y<5 || y>h-5 || pos.y< -1) continue;
      c.beginPath();
      c.arc(x,y,2,0,TAU);
      c.fillStyle='rgba(140,180,255,0.4)';
      c.fill();
      c.fillStyle='rgba(140,180,255,0.35)';
      c.fillText(p.name,x+6,y+4);
    }
  }

  function update(now) {
    if (paused && !fly && !cameraMoving()) {
      fps.textContent='—';
      lastFpsTime=undefined;
      fpsCount=0;
    } else {
      updateFps(now);
    }
    if (zoomedPlanet || fly || clear) {
      if (painted) lctx.clearRect(0,0,innerWidth,innerHeight);
      painted=false;
      return;
    }
    painted=true;
    starMap();
  }
  function updateFps(now) {
    if (lastFpsTime===undefined) lastFpsTime=now;
    fpsCount++;
    if (now-lastFpsTime>=1000) {
      fps.textContent=Math.round(1000*fpsCount/(now-lastFpsTime));
      fpsCount=0;
      lastFpsTime=now;
    }
  }

  function bind() {
    for (const key of Object.keys(menus)) el(key).onclick=()=>toggleMenu(key);
    el('clear-view').onclick=()=>clearView(true);
    el('archive').onclick=()=>inspected ? closePanel() : openPanel(zoomedPlanet);
    function toggle(id,fn) {
      const button=el(id);
      button.onclick=()=>{
        const active=button.getAttribute('aria-pressed')!=='true';
        button.setAttribute('aria-pressed',String(active));
        fn(active);
        requestScene();
      };
    }
    toggle('names',on=>{labelsVisible=on;});
    toggle('orbits',on=>{orbitLines.visible=on;});
    el('plus').onclick=()=>scrollDistance(-targetDist*.20);
    el('minus').onclick=()=>scrollDistance(targetDist*.25);
    function navigate(step) {
      const from=zoomedPlanet || inspected || SUN_DATA;
      const n=orderedTargets.length;
      zoomToPlanet(orderedTargets[(orderedTargets.indexOf(from)+step+n)%n]);
    }
    window.addEventListener('keydown',e=>{
      if (e.metaKey || e.altKey || e.ctrlKey || !ready) return;
      if (e.key==='Escape') {
        if (restore() || dismiss()) return;
        if (zoomedPlanet) zoomOut();
        closePanel();
      } else if (e.key.toLowerCase()==='h' && !e.repeat) clearView(!clear);
      else if (e.key===' ' && !e.repeat) {
        if (e.target && e.target.closest('button, a, input, textarea, select, [role="button"]')) return;
        e.preventDefault();
        el('play').click();
      }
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
  return {bind,update,dismiss,restore};
})();
