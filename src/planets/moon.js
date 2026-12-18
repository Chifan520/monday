// ── Moon (Luna) ───────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['moon'] = {
  features: [
    { key:'maria', title:'月海', en:'Lunar Maria', desc:'月面上几块连成片的暗色平原，曾被早期观测者当作海洋。实际铺在这里的是冷却后的玄武岩，表面的撞击坑比周围高地少。' },
    { key:'highlands', title:'月陆', en:'Lunar Highlands', desc:'月海之间较亮的部分是高地。富含斜长石的古老岩石反射了更多阳光。沿明暗交界线观察，低角度的光会把坑壁的影子拉长。' },
    { key:'south_pole', title:'南极－艾特肯盆地', en:'South Pole–Aitken', desc:'转向月背，寻找靠近南极的宽阔低地。古老撞击让深处的岩石有机会出现在表面，嫦娥六号从这片盆地带回了月背样品。' },
  ],
  drawIllo(key, ctx, w) {
    const random=illustrationRandom(key);
    function crater(cx, cy, r, col) {
      ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.fillStyle=col; ctx.fill();
      ctx.beginPath(); ctx.arc(cx-1,cy-1,r*0.4,0,Math.PI);
      ctx.strokeStyle='rgba(255,255,255,0.25)'; ctx.lineWidth=0.5; ctx.stroke();
    }
    ({
      maria() {
        ctx.fillStyle='#111'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,18,0,Math.PI*2); ctx.fillStyle='#aaa'; ctx.fill();
        ctx.fillStyle='rgba(60,55,50,0.6)'; ctx.beginPath(); ctx.ellipse(16,18,8,7,0,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(55,50,45,0.5)'; ctx.beginPath(); ctx.ellipse(30,30,7,6,0.2,0,Math.PI*2); ctx.fill();
        ctx.fillStyle='rgba(65,60,55,0.5)'; ctx.beginPath(); ctx.ellipse(28,14,5,4,0,0,Math.PI*2); ctx.fill();
      },
      highlands() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,18,0,Math.PI*2); ctx.fillStyle='#ccd'; ctx.fill();
        for(let i=0;i<40;i++) crater(4+random()*40,4+random()*40,1+random()*3,'rgba(180,180,190,0.5)');
      },
      south_pole() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,18,0,Math.PI*2); ctx.fillStyle='#999'; ctx.fill();
        ctx.beginPath(); ctx.arc(w/2,36,14,Math.PI,0); ctx.fillStyle='rgba(40,40,50,0.5)'; ctx.fill();
        ctx.strokeStyle='rgba(80,80,100,0.7)'; ctx.lineWidth=1; ctx.stroke();
        ctx.beginPath(); ctx.arc(w/2,36,10,Math.PI,0); ctx.stroke();
        ctx.beginPath(); ctx.arc(w/2,36,6,Math.PI,0); ctx.strokeStyle='rgba(60,60,80,0.5)'; ctx.stroke();
      },
    }[key] || function(){})();
  },
};
