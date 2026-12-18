// ── Mars ──────────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['mars'] = {
  features: [
    { key:'olympus', title:'奥林匹斯山', en:'Olympus Mons', desc:'这座火山的坡度很缓，从高处更容易看出它宽阔的底座和山顶套叠的凹坑。熔岩长期从相近的位置喷出，使山体不断长高。' },
    { key:'valles', title:'水手号峡谷', en:'Valles Marineris', desc:'沿赤道附近寻找一条横贯高原的暗色裂谷。地壳受拉伸后断裂下陷，随后发生的滑坡等过程又拓宽了谷壁。' },
    { key:'polar_ice', title:'极地冰盖', en:'Polar Ice Caps', desc:'两极的亮色区域会随季节伸缩。冬季，大气中的二氧化碳在极地凝结成干冰。春季干冰升华，露出下方更持久的冰层。' },
  ],
  drawIllo(key, ctx, w) {
    function spot(cx, cy, rx, ry, col, alpha) {
      ctx.beginPath(); ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);
      ctx.fillStyle=col; ctx.globalAlpha=alpha||1; ctx.fill(); ctx.globalAlpha=1;
    }
    ({
      olympus() {
        ctx.fillStyle='#110500'; ctx.fillRect(0,0,w,w);
        ctx.fillStyle='#cc5522'; ctx.fillRect(0,28,w,20);
        ctx.beginPath(); ctx.moveTo(w/2,28); ctx.lineTo(42,16); ctx.lineTo(6,16); ctx.closePath();
        ctx.fillStyle='#aa4422'; ctx.fill();
        spot(w/2,16,6,2,'#ff6633',0.5);
      },
      valles() {
        ctx.fillStyle='#cc4422'; ctx.fillRect(0,0,w,w);
        ctx.strokeStyle='rgba(80,20,5,0.8)'; ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(2,w/2); ctx.bezierCurveTo(16,22,32,26,46,w/2); ctx.stroke();
        ctx.strokeStyle='rgba(40,10,0,0.6)'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(2,w/2); ctx.bezierCurveTo(16,21,32,27,46,w/2); ctx.stroke();
      },
      polar_ice() {
        ctx.fillStyle='#cc4422'; ctx.fillRect(0,0,w,w);
        ctx.fillStyle='rgba(220,220,210,0.7)'; ctx.fillRect(0,0,w,12);
        ctx.fillStyle='rgba(240,240,230,0.9)'; ctx.beginPath(); ctx.ellipse(w/2,10,20,8,0,0,Math.PI*2); ctx.fill();
      },
    }[key] || function(){})();
  },
};
