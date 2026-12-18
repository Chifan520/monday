// ── Jupiter ───────────────────────────────────────────────────────────────────
(window.PLANET_DEFS || (window.PLANET_DEFS = {}))['jupiter'] = {
  features: [
    { key:'great_red', title:'大红斑', en:'Great Red Spot', desc:'找一找南半球被浅色云丝围住的红褐色椭圆。周围的急流把这场反气旋风暴夹在中间，边缘云丝的运动比中心更明显。' },
    { key:'bands', title:'云带与急流', en:'Belts and Jets', desc:'沿纬线观察深浅相间的条带。它们交界处的云向不同方向移动，风速的差异把云团拉成长丝，有时还会卷出一串小涡旋。' },
    { key:'galilean', title:'伽利略卫星', en:'Galilean Moons', desc:'从内向外依次是木卫一、二、三、四。它们有时排成一线，有时重叠在木星前方。若在云层上看到移动的暗点，那可能是卫星的影子。' },
  ],
  drawIllo(key, ctx, w) {
    function spot(cx, cy, rx, ry, col, alpha) {
      ctx.beginPath(); ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);
      ctx.fillStyle=col; ctx.globalAlpha=alpha||1; ctx.fill(); ctx.globalAlpha=1;
    }
    ({
      great_red() {
        ctx.fillStyle='#553300'; ctx.fillRect(0,0,w,w);
        for(let i=0;i<8;i++){ctx.fillStyle=`rgba(${160+i*5},${80+i*8},${30+i*3},0.4)`;ctx.fillRect(0,4+i*5,w,4);}
        spot(32,26,12,7,'rgba(180,60,30,0.85)',1);
      },
      bands() {
        ctx.fillStyle='#332200'; ctx.fillRect(0,0,w,w);
        ['#997744','#cc9966','#885533','#ddaa77','#774422','#ccaa88'].forEach((c,i)=>{ctx.fillStyle=c;ctx.fillRect(0,i*8,w,7);});
      },
      galilean() {
        ctx.fillStyle='#000'; ctx.fillRect(0,0,w,w);
        ctx.beginPath(); ctx.arc(w/2,w/2,20,0,Math.PI*2); ctx.fillStyle='#cc9944'; ctx.fill();
        [[14,10,3,'#aaa'],[30,8,2.5,'#ccd'],[10,34,3.5,'#eed'],[34,34,2,'#aaa']].forEach(([x,y,r,col])=>{
          ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=col; ctx.fill();
        });
      },
    }[key] || function(){})();
  },
};
