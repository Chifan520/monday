// ── Uranus ────────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['uranus'] = {
  features: [
    { key:'extreme_tilt', title:'近乎横躺的转轴', en:'Axial Tilt', desc:'把行星绕日的轨道面当作桌面，天王星的自转轴几乎平躺在上面。沿它的赤道观察，环和主要卫星的轨道也跟着倾斜。' },
    { key:'rings_faint', title:'暗淡的细环', en:'Faint Rings', desc:'天王星的主环细窄而暗。天文学家观测一颗恒星经过天王星背后时，发现星光在行星两侧反复变暗，由此识别出环带。' },
    { key:'miranda', title:'天卫五的拼接地貌', en:'Miranda', desc:'这颗小卫星上，有些区域的山脊围成一圈，有些则排列成折线。切到天卫五，留意这些花纹在撞击坑密集区边缘突然终止的位置。' },
  ],
  drawIllo(key, ctx, w) {
    ({
      extreme_tilt() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.save(); ctx.translate(w/2,w/2); ctx.rotate(Math.PI*0.42);
        ctx.beginPath(); ctx.arc(0,0,15,0,Math.PI*2); ctx.fillStyle='#88ddee'; ctx.fill();
        ctx.strokeStyle='rgba(200,240,255,0.4)'; ctx.lineWidth=0.5; ctx.beginPath(); ctx.arc(0,0,17,0,Math.PI*2); ctx.stroke();
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(8,30); ctx.lineTo(40,14);
        ctx.strokeStyle='rgba(255,255,255,0.4)'; ctx.setLineDash([2,4]); ctx.stroke(); ctx.setLineDash([]);
      },
      rings_faint() {
        ctx.fillStyle='#000811'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,28,12,0,Math.PI*2); ctx.fillStyle='#88ddee'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(w/2,28,16,17,0,0,Math.PI*2);
        ctx.strokeStyle='rgba(140,140,130,0.4)'; ctx.lineWidth=0.7; ctx.stroke();
      },
      miranda() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,14,0,Math.PI*2); ctx.fillStyle='#99aabb'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(10,22);
        for(let i=0;i<5;i++){ctx.lineTo(14+i*5,15-i*2); ctx.lineTo(16+i*5,22+i);}
        ctx.strokeStyle='rgba(60,50,40,0.7)'; ctx.lineWidth=1.2; ctx.stroke();
        ctx.fillStyle='rgba(40,30,20,0.4)'; ctx.beginPath(); ctx.arc(38,24,5,0,Math.PI*2); ctx.fill();
      },
    }[key] || function(){})();
  },
};
