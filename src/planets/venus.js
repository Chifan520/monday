// ── Venus ─────────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['venus'] = {
  features: [
    { key:'volc', title:'盾形火山', en:'Shield Volcanoes', desc:'看插图中宽缓的山坡。流动性较好的熔岩能铺到很远，多次喷发便堆起扁平的火山。探测器靠雷达才看清厚云下的轮廓。' },
    { key:'greenhouse', title:'温室效应', en:'Greenhouse Effect', desc:'云顶明亮，云底却闷热。地面吸收阳光后放出红外辐射，厚重的大气吸收并再次发射这些辐射，使热量很难逃向太空。' },
    { key:'tessera', title:'镶嵌地形', en:'Tesserae', desc:'金星一些高地上，平行的脊线与沟谷交叉成网。不同方向的线条彼此切过，说明这些岩层曾经历多次挤压和拉伸。' },
  ],
  drawIllo(key, ctx, w) {
    const random=illustrationRandom(key);
    ({
      volc() {
        const g=ctx.createLinearGradient(0,0,0,w);
        g.addColorStop(0,'#221100'); g.addColorStop(0.3,'#cc8811'); g.addColorStop(0.6,'#ddbb44'); g.addColorStop(1,'#221100');
        ctx.fillStyle=g; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.moveTo(w/2,8); ctx.lineTo(38,38); ctx.lineTo(10,38); ctx.closePath();
        ctx.fillStyle='#664400'; ctx.fill();
        ctx.fillStyle='rgba(255,150,30,0.4)'; ctx.beginPath(); ctx.arc(w/2,38,4,0,Math.PI*2); ctx.fill();
      },
      greenhouse() {
        ctx.fillStyle='#331100'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,32,14,Math.PI,0); ctx.fillStyle='#994400'; ctx.fill();
        ctx.fillStyle='rgba(255,200,50,0.15)'; ctx.fillRect(0,18,w,30);
        ['↑','↑','↑'].forEach((a,i)=>{ctx.fillStyle='rgba(255,180,50,0.5)';ctx.font='12px monospace';ctx.fillText(a,10+i*15,30-random()*16);});
      },
      tessera() {
        ctx.fillStyle='#994400'; ctx.fillRect(0,0,w,w);
        for(let i=0;i<12;i++){
          ctx.beginPath(); ctx.moveTo(random()*w,random()*w);
          ctx.lineTo(random()*w,random()*w);
          ctx.strokeStyle='rgba(200,150,50,0.5)'; ctx.lineWidth=1; ctx.stroke();
        }
        ctx.fillStyle='rgba(120,60,20,0.3)'; ctx.fillRect(5,22,38,6);
      },
    }[key] || function(){})();
  },
};
