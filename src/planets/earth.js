// ── Earth ─────────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['earth'] = {
  features: [
    { key:'continents', title:'大陆与海洋', en:'Land and Oceans', desc:'先沿着蓝色海洋的边缘找海岸线，再看大陆内部从绿色到褐色的变化。海洋覆盖地表约七成，陆地上的颜色则受植被与地形影响。' },
    { key:'atmosphere', title:'大气与云层', en:'Atmosphere', desc:'沿着地球的亮边，能看到一圈很薄的蓝光。白色云团悬在地表上方，随气流移动。夜侧偶尔出现的短促亮光用来示意雷暴。' },
    { key:'moon', title:'月球与潮汐', en:'Moon and Tides', desc:'观察月球绕行时朝向地球的一面。两者之间的引力使地球不同部位受到的拉力略有差别，海水随之起伏，太阳也会影响潮差。' },
  ],
  drawIllo(key, ctx, w) {
    function crater(cx, cy, r, col) {
      ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle=col; ctx.fill();
      ctx.beginPath(); ctx.arc(cx-1,cy-1,r*0.4,0,Math.PI);
      ctx.strokeStyle='rgba(255,255,255,0.25)'; ctx.lineWidth=0.5; ctx.stroke();
    }
    ({
      continents() {
        ctx.fillStyle='#114477'; ctx.fillRect(0,0,w,w);
        ctx.fillStyle='#2d7a2d'; ctx.beginPath(); ctx.ellipse(16,22,12,14,0.4,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='#3a8a3a'; ctx.beginPath(); ctx.ellipse(32,18,8,10,-0.2,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='#c8a050'; ctx.beginPath(); ctx.ellipse(30,26,5,7,0,0,Math.PI*2); ctx.fill();
      },
      atmosphere() {
        ctx.fillStyle='#001122'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,16,0,Math.PI*2); ctx.fillStyle='#2266aa'; ctx.fill();
        ctx.beginPath(); ctx.arc(w/2,w/2,17,0,Math.PI*2); ctx.strokeStyle='rgba(120,180,255,0.5)'; ctx.lineWidth=2; ctx.stroke();
        ctx.beginPath(); ctx.arc(w/2,w/2,18.5,0,Math.PI*2); ctx.strokeStyle='rgba(120,180,255,0.2)'; ctx.lineWidth=1.5; ctx.stroke();
      },
      moon() {
        ctx.fillStyle='#111'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,18,0,Math.PI*2); ctx.fillStyle='#999'; ctx.fill();
        crater(14,16,5,'rgba(70,65,55,0.7)'); crater(30,28,4,'rgba(70,65,55,0.6)');
        crater(22,34,3,'rgba(70,65,55,0.5)'); crater(8,30,2,'rgba(60,55,45,0.5)');
      },
    }[key] || function(){})();
  },
};
