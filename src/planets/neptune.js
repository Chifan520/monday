// ── Neptune ───────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['neptune'] = {
  features: [
    { key:'dark_spot', title:'暗色风暴', en:'Dark Spots', desc:'深色椭圆附近常伴有亮云。旅行者 2 号在 1989 年拍到的大暗斑，几年后已看不到。海王星还会在别处产生新的暗斑。' },
    { key:'supersonic', title:'疾风与高云', en:'Winds and Clouds', desc:'高处的甲烷冰云能在更深的云层上投下阴影。追踪亮云的位置变化，可以估算出风速，有的区域每小时可超过两千千米。' },
    { key:'triton', title:'逆行的海卫一', en:'Triton', desc:'比较海卫一的绕行方向与海王星的自转方向。两者相反。行星的潮汐作用正在让它慢慢靠近海王星，这一过程需要很长时间。' },
  ],
  drawIllo(key, ctx, w) {
    function spot(cx, cy, rx, ry, col, alpha) {
      ctx.beginPath(); ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);
      ctx.fillStyle=col; ctx.globalAlpha=alpha||1; ctx.fill(); ctx.globalAlpha=1;
    }
    ({
      dark_spot() {
        ctx.fillStyle='#000411'; ctx.fillRect(0,0,w,w);
        const g=ctx.createRadialGradient(w/2,w/2,0,w/2,w/2,20);
        g.addColorStop(0,'#2244ff'); g.addColorStop(1,'#001166'); ctx.fillStyle=g; ctx.fillRect(0,0,w,w);
        spot(20,22,7,4,'rgba(10,10,50,0.85)',1);
      },
      supersonic() {
        ctx.fillStyle='#001133'; ctx.fillRect(0,0,w,w);
        for(let i=0;i<12;i++){ctx.fillStyle='rgba(100,140,255,0.3)';ctx.fillRect(i*4,20-i%3*3,3,1);}
        ctx.fillStyle='#88bbff'; ctx.font='9px monospace'; ctx.fillText('⟶2100km/h',4,40);
      },
      triton() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,12,0,Math.PI*2); ctx.fillStyle='#aabbcc'; ctx.fill();
        ctx.fillStyle='rgba(200,220,240,0.15)'; ctx.fillRect(0,0,w,w);
        ctx.strokeStyle='rgba(255,255,255,0.3)'; ctx.setLineDash([1,1]); ctx.beginPath(); ctx.arc(w/2,w/2,17,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
      },
    }[key] || function(){})();
  },
};
