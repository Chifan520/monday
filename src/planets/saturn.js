// ── Saturn ────────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['saturn'] = {
  features: [
    { key:'rings_detail', title:'环带与环缝', en:'Rings and Gaps', desc:'观察宽阔的亮环之间那条较暗的缝隙。那里仍有少量颗粒。转动视角让视线贴近环面，能看到整片光环收窄成一条细线。' },
    { key:'hexagon', title:'北极六边形', en:'Polar Hexagon', desc:'把视角转向北极，沿浅色云带寻找六条长边。这个多边形是一股高速急流形成的波动图案，中间还围着一场极地风暴。' },
    { key:'titan', title:'土卫六的雾层', en:'Titan’s Haze', desc:'光环外侧那颗偏橙色的卫星是泰坦。浓雾让它的边缘显得柔和，地形隐藏在雾霾下。切到土卫六，能进一步了解它的云雨与湖泊。' },
  ],
  drawIllo(key, ctx, w) {
    ({
      rings_detail() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,28,12,0,Math.PI*2); ctx.fillStyle='#ddaa77'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(w/2,28,20,22,0,0,Math.PI*2); ctx.strokeStyle='#ccbb88'; ctx.lineWidth=1; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(w/2,28,17,19,0,0,Math.PI*2); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(w/2,28,14,16,0,0,Math.PI*2); ctx.lineWidth=1.5; ctx.stroke();
      },
      hexagon() {
        ctx.fillStyle='#110800'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.lineTo(w/2+Math.cos(a)*14,w/2+Math.sin(a)*14);} ctx.closePath();
        ctx.strokeStyle='rgba(200,180,140,0.7)'; ctx.lineWidth=1.2; ctx.stroke();
        ctx.fillStyle='rgba(200,180,140,0.1)'; ctx.fill();
      },
      titan() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,16,0,Math.PI*2); ctx.fillStyle='#ddaa66'; ctx.fill();
        ctx.fillStyle='rgba(255,200,100,0.2)'; ctx.fillRect(0,0,w,w);
      },
    }[key] || function(){})();
  },
};
