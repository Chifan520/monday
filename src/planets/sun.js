// ── Sun ───────────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['sun'] = {
  features: [
    { key:'sunspot', title:'太阳黑子', en:'Sunspots', desc:'日面上颜色较深的斑块往往成群出现。强磁场抑制了热量向上输送，使这里比周围凉一些。若单独看，黑子依然十分明亮。' },
    { key:'granules', title:'米粒组织', en:'Granulation', desc:'明亮的小块挤在一起，边缘隔着暗线。炽热气体从中心上升，冷却后沿边缘下沉。每一个小格都在不断变化，通常只能维持几分钟。' },
    { key:'corona', title:'日冕', en:'Corona', desc:'日面外缘向远处延伸的淡光，来自稀薄的外层大气。这里的粒子温度可达上百万摄氏度。日全食时，明亮的光球被挡住，日冕才容易看清。' },
    { key:'prom', title:'日珥', en:'Prominences', desc:'沿太阳边缘找一找拱起的亮弧。磁场把温度相对较低、密度较大的等离子体托在日面上空，有时会形成横跨数万千米的长拱。' },
  ],
  drawIllo(key, ctx, w) {
    const random=illustrationRandom(key);
    function spot(cx, cy, rx, ry, col, alpha) {
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI*2);
      ctx.fillStyle = col; ctx.globalAlpha = alpha; ctx.fill(); ctx.globalAlpha = 1;
    }
    ({
      sunspot() {
        const g = ctx.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);
        g.addColorStop(0,'#ff9900'); g.addColorStop(0.6,'#ff4400'); g.addColorStop(1,'#220000');
        ctx.fillStyle=g; ctx.fillRect(0,0,w,w);
        spot(18,30,10,6,'#1a0500',1); spot(28,18,6,4,'#2a0a00',0.9);
      },
      granules() {
        const g = ctx.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);
        g.addColorStop(0,'#fff8c0'); g.addColorStop(0.5,'#ffaa00'); g.addColorStop(1,'#441100');
        ctx.fillStyle=g; ctx.fillRect(0,0,w,w);
        for(let row=0;row<12;row++) for(let col=0;col<11;col++) {
          const x=(col+.5*(row%2)+random()*.42)*4.8;
          const y=(row+random()*.55)*4.15;
          const alpha=.9*Math.max(0,1-Math.hypot(x-24,y-24)/31);
          spot(x,y,2.5,2.2,'#8d380a',alpha);
          spot(x,y,1.8+random()*.5,1.35+random()*.49,'#ffdb69',alpha);
        }
      },
      corona() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        const g=ctx.createRadialGradient(w/2,w/2,2,w/2,w/2,26);
        g.addColorStop(0,'#fff'); g.addColorStop(0.3,'rgba(255,200,100,0.4)'); g.addColorStop(0.6,'rgba(255,100,30,0.1)'); g.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=g; ctx.fillRect(0,0,w,w);
        for(let i=0;i<8;i++){ctx.strokeStyle='rgba(255,200,100,0.3)';ctx.lineWidth=0.5;ctx.beginPath();ctx.moveTo(w/2,w/2);ctx.lineTo(w/2+Math.cos(i*0.78)*22,w/2+Math.sin(i*0.78)*22);ctx.stroke();}
      },
      prom() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        const light=ctx.createRadialGradient(18,55,16,18,55,41);
        light.addColorStop(0,'#e56312'); light.addColorStop(.36,'#ffa635');
        light.addColorStop(.4,'#fd6715'); light.addColorStop(.54,'#76260078'); light.addColorStop(1,'#17060000');
        ctx.fillStyle=light; ctx.fillRect(0,0,w,w);
        for(let i=0;i<16;i++) {
          ctx.beginPath();
          ctx.moveTo(11+random()*4,26);
          ctx.bezierCurveTo(13+random()*5,5+random()*10,41+random()*6,3+random()*14,34+random()*3,29);
          ctx.strokeStyle='rgba(255,151,52,.51)';ctx.lineWidth=.56;ctx.stroke();
        }
      },
    }[key] || function(){})();
  },
};
