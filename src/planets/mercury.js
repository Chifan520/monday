// ── Mercury ──────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['mercury'] = {
  features: [
    { key:'cal_basin', title:'卡洛里斯盆地', en:'Caloris Basin', desc:'先看宽阔的近圆形平原，再找周围断续的山环。一次巨大的撞击留下了这片盆地，后来涌出的熔岩铺平了部分坑底。' },
    { key:'density', title:'重叠的撞击坑', en:'Overlapping Craters', desc:'两个坑重叠时，切断旧坑边缘的那个通常更年轻。比较高低起伏的坑地与平坦区域，能看出水星地表并非同时形成。' },
    { key:'scarp', title:'弧形陡崖', en:'Lobate Scarps', desc:'弯曲的崖壁能延伸很远，有时横穿撞击坑。水星内部慢慢冷却收缩，一块地壳被挤到另一块上方，留下长长的台阶。' },
  ],
  drawIllo(key, ctx, w) {
    const random=illustrationRandom(key);
    function crater(cx, cy, r, col) {
      ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
      ctx.fillStyle=col; ctx.fill();
      ctx.beginPath(); ctx.arc(cx-1,cy-1,r*0.4,0,Math.PI);
      ctx.strokeStyle='rgba(255,255,255,0.25)'; ctx.lineWidth=0.5; ctx.stroke();
    }
    ({
      cal_basin() {
        ctx.fillStyle='#444'; ctx.fillRect(0,0,w,w);
        for(let i=0;i<15;i++) crater(4+random()*40,4+random()*40,2+random()*3,'rgba(30,25,20,0.7)');
        ctx.beginPath(); ctx.arc(20,28,12,0,Math.PI*2);
        ctx.strokeStyle='rgba(60,50,40,0.8)'; ctx.lineWidth=0.8; ctx.stroke();
        ctx.beginPath(); ctx.arc(20,28,10,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle='rgba(40,35,25,0.5)'; ctx.fill();
      },
      density() {
        ctx.fillStyle='#777'; ctx.fillRect(0,0,w,w);
        for(let i=0;i<44;i++) crater(random()*w,random()*w,1+random()*4,'rgba(24,21,18,.57)');
      },
      scarp() {
        ctx.fillStyle='#555'; ctx.fillRect(0,0,w,w);
        crater(10,20,4,'rgba(40,35,25,0.6)'); crater(30,15,3,'rgba(40,35,25,0.5)');
        ctx.beginPath(); ctx.moveTo(2,32); ctx.lineTo(46,28);
        ctx.strokeStyle='rgba(80,70,55,0.9)'; ctx.lineWidth=1.5; ctx.stroke();
        ctx.fillStyle='rgba(90,80,65,0.4)'; ctx.fillRect(0,22,48,10);
      },
    }[key] || function(){})();
  },
};
