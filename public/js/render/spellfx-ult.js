/* DotaSense 0.11.0 — у каждого бойца своя картина ульты: демон над полем боя, когтистые руки из земли, падающие мечи, метеоры,
   ледяные шпили, крылья, цепи. Рисуется готовыми спрайтами, урон и механики не трогает. */
(function(){
'use strict';
const FX = window.SpellFX; if(!FX) return;
const E = FX.E, B = FX.BASE, mk = FX.mk, add = FX.add, ground = FX.ground, TAU = Math.PI*2, PI = Math.PI, rr = (a,b) => a+(b-a)*Math.random(), R = Math.random, cos = Math.cos, sin = Math.sin;
const lod = () => [1,.7,.4,.15][perfLevel]||.15, N = n => Math.max(1,Math.round(n*lod()));
const later = (ms,f) => setTimeout(() => { if(gameState === 'playing') try { f(); } catch(e){} },ms);
/* ---------- крупные белые заготовки (красятся на лету) ---------- */
const draw = (name,w,h,f) => { const c = mk(w,h), g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; f(g); B[name] = c; };
const lin = (g,x0,y0,x1,y1,st) => { const q = g.createLinearGradient(x0,y0,x1,y1); st.forEach(([k,a]) => q.addColorStop(k,`rgba(255,255,255,${a})`)); return q; };
/* рогатый череп демона */
draw('demon',320,320,g => { g.translate(160,170);
  const glow = g.createRadialGradient(0,0,10,0,0,150); glow.addColorStop(0,'rgba(255,255,255,.42)'); glow.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = glow; g.fillRect(-160,-170,320,320);
  for(const s of [-1,1]){ g.fillStyle = lin(g,0,-30,s*130,-150,[[0,.95],[1,.35]]); g.beginPath(); g.moveTo(s*34,-48); g.bezierCurveTo(s*96,-52,s*134,-96,s*118,-158); g.bezierCurveTo(s*104,-112,s*78,-92,s*20,-84); g.closePath(); g.fill(); g.beginPath(); g.moveTo(s*60,-14); g.bezierCurveTo(s*112,-8,s*140,-30,s*146,-62); g.bezierCurveTo(s*120,-40,s*92,-38,s*58,-40); g.fill(); }
  g.fillStyle = lin(g,0,-90,0,110,[[0,1],[.6,.85],[1,.5]]); g.beginPath(); g.moveTo(0,-92); g.bezierCurveTo(62,-92,78,-44,66,0); g.bezierCurveTo(62,22,50,30,44,52); g.lineTo(30,110); g.lineTo(14,84); g.lineTo(0,118); g.lineTo(-14,84); g.lineTo(-30,110); g.lineTo(-44,52); g.bezierCurveTo(-50,30,-62,22,-66,0); g.bezierCurveTo(-78,-44,-62,-92,0,-92); g.fill();
  g.globalCompositeOperation = 'destination-out'; for(const s of [-1,1]){ g.beginPath(); g.moveTo(s*12,-8); g.lineTo(s*56,-32); g.quadraticCurveTo(s*56,8,s*30,12); g.closePath(); g.fill(); } g.beginPath(); g.moveTo(0,8); g.lineTo(11,32); g.lineTo(-11,32); g.fill(); g.beginPath(); g.moveTo(-36,46); g.lineTo(36,46); g.lineTo(26,84); g.lineTo(0,70); g.lineTo(-26,84); g.fill();
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; for(let i=0;i<7;i++){ const x = -30+i*10; g.beginPath(); g.moveTo(x-4.5,45); g.lineTo(x+4.5,45); g.lineTo(x,62+(i%2)*7); g.fill(); } for(const s of [-1,1]){ g.beginPath(); g.ellipse(s*34,-11,11,5,-s*.5,0,TAU); g.fill(); } });
/* когтистая рука, тянется вверх */
draw('hand',160,220,g => { g.translate(80,215); g.strokeStyle = g.fillStyle = lin(g,0,0,0,-200,[[0,0],[.35,.75],[1,1]]);
  g.lineWidth = 30; g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(-8,-50,2,-94); g.stroke(); g.beginPath(); g.ellipse(2,-104,27,25,0,0,TAU); g.fill();
  for(const [x0,y0,x1,y1,x2,y2,w] of [[-22,-96,-58,-116,-56,-156,11],[-14,-122,-34,-158,-20,-196,12],[4,-128,4,-170,16,-208,12],[18,-120,42,-154,44,-192,11],[27,-104,60,-118,68,-152,10]]){ g.lineWidth = w; g.beginPath(); g.moveTo(x0,y0); g.quadraticCurveTo(x1,y1,(x1+x2)/2,(y1+y2)/2); g.stroke(); g.beginPath(); const mx = (x1+x2)/2, my = (y1+y2)/2, a = Math.atan2(y2-my,x2-mx); g.moveTo(mx+cos(a+1.57)*w*.55,my+sin(a+1.57)*w*.55); g.quadraticCurveTo(x2,(my+y2)/2,x2+cos(a)*8,y2+sin(a)*8); g.lineTo(mx+cos(a-1.57)*w*.55,my+sin(a-1.57)*w*.55); g.fill(); } });
/* меч остриём вниз */
draw('blade',96,320,g => { g.translate(48,0); g.fillStyle = lin(g,-14,0,14,0,[[0,.5],[.48,1],[.52,.65],[1,.9]]); g.beginPath(); g.moveTo(-13,86); g.lineTo(13,86); g.lineTo(9,280); g.lineTo(0,318); g.lineTo(-9,280); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.moveTo(-42,70); g.quadraticCurveTo(0,92,42,70); g.lineTo(36,90); g.quadraticCurveTo(0,100,-36,90); g.fill(); g.fillRect(-5,18,10,62); g.beginPath(); g.arc(0,14,11,0,TAU); g.fill(); });
/* крыло (правое) */
draw('wing',240,240,g => { g.translate(14,200); for(let i=0;i<8;i++){ const a = -1.42+i*.17, l = 214-i*17; g.fillStyle = lin(g,0,0,cos(a)*l,sin(a)*l,[[0,.15],[.5,.8],[1,.2]]); g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(cos(a-.16)*l*.6,sin(a-.16)*l*.6,cos(a)*l,sin(a)*l); g.quadraticCurveTo(cos(a+.14)*l*.6,sin(a+.14)*l*.6,0,0); g.fill(); } });
/* ледяной/каменный шпиль, глаз, шестерня, лапа */
draw('spike',96,220,g => { g.translate(48,218); for(const [x,w,h,a] of [[-18,14,110,.6],[16,15,132,.7],[0,20,212,1]]){ g.fillStyle = `rgba(255,255,255,${a*.6})`; g.beginPath(); g.moveTo(x-w,0); g.lineTo(x,-h); g.lineTo(x+w,0); g.fill(); g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.moveTo(x-w*.2,0); g.lineTo(x,-h); g.lineTo(x+w,0); g.fill(); } });
draw('eye',260,160,g => { g.translate(130,80); const q = g.createRadialGradient(0,0,8,0,0,120); q.addColorStop(0,'rgba(255,255,255,.7)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-130,-80,260,160); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.moveTo(-104,0); g.quadraticCurveTo(0,-84,104,0); g.quadraticCurveTo(0,84,-104,0); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0,0,35,0,TAU); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(0,0,30,0,TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(0,0,7,29,0,0,TAU); g.fill(); });
draw('gear',220,220,g => { g.translate(110,110); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; for(let i=0;i<12;i++){ g.save(); g.rotate(i/12*TAU); g.fillRect(-9,-104,18,24); g.restore(); } g.lineWidth = 12; g.beginPath(); g.arc(0,0,80,0,TAU); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(0,0,52,0,TAU); g.stroke(); for(let i=0;i<6;i++){ g.save(); g.rotate(i/6*TAU); g.fillRect(-4,-78,8,58); g.restore(); } g.beginPath(); g.arc(0,0,18,0,TAU); g.fill(); });
draw('paw',200,200,g => { g.fillStyle = '#fff'; for(let i=0;i<4;i++){ g.beginPath(); g.moveTo(36+i*38,14); g.quadraticCurveTo(24+i*32,110,44+i*18,190); g.quadraticCurveTo(52+i*32,110,36+i*38,14); g.fill(); } });
/* ---------- крупные фигуры ---------- */
/* фигура = почти чёрное тело + сияющая кромка: страшно, блестит и не превращается в белое пятно */
for(const k of ['demon','hand','blade','wing','spike','eye','gear','paw']){ const b = B[k], c = mk(b.width,b.height), g = c.getContext('2d'); g.drawImage(b,0,0); if('filter' in g){ g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(5px)'; g.globalAlpha = .92; g.drawImage(b,0,0); g.drawImage(b,0,0); } B[k+'E'] = c; }
const dim = (c,k) => { const n = parseInt(c.slice(1),16); return '#'+[n>>16,n>>8&255,n&255].map(v => Math.round(v*k+6).toString(16).padStart(2,'0')).join(''); };
const big = (s,x,y,c,r,life,o) => { if(perfLevel >= 3) return; const q = Object.assign({x,y,s,c,r0:r*.82,r1:r,life,a:.85,keep:true,fi:.14},o||{}); add(Object.assign({},q,{dk:true,c:dim(c,.2),a:q.a*.9})); add(Object.assign({},q,{s:s+'E',a:Math.min(1,q.a*1.15),end:null})); add(Object.assign({},q,{a:q.a*.2,end:null})); };
const abyss = (x,y,r,life,c) => { ground({x,y,s:'splat',c:'#040206',add:false,r0:r*.9,r1:r*1.35,life:life||2,a:.78,ez:8}); ground({x,y,s:'splat',c:'#07040c',add:false,r0:r*.7,r1:r*1.15,life:life||2,a:.6,ez:8}); if(c) ground({x,y,s:'crack',c,r0:r*.8,r1:r,life:(life||2)*.9,a:.8,ez:8}); };
const S = {
  /* лик встаёт над местом удара и растворяется */
  demon(x,y,c,r,life){ big('demon',x,y,c,r,life||1.5,{z:r*.75,vz:r*.28,a:.8}); },
  hands(x,y,c,r,n,h){ n = N(n||7); for(let i=0;i<n;i++){ const a = i/n*TAU+rr(-.2,.2), d = r*rr(.5,1), px = x+cos(a)*d, py = y+sin(a)*d*.66; later(i*35,() => { big('hand',px,py,c,h||46,1.1,{z:(h||46)*.5,vz:(h||46)*.75,dr:.93,a:.95,rot:cos(a)*.35}); E.smoke(px,py,'#0a0506',2,26,{a:.6}); E.embers(px,py,c,3,16); }); } },
  blades(x,y,c,r,n){ n = N(n||8); for(let i=0;i<n;i++){ const a = i/n*TAU, d = i?r*.8:0, px = x+cos(a)*d, py = y+sin(a)*d*.66; later(i*42,() => add({x:px,y:py,z:430,vz:-1500,s:'blade',c,r0:62,r1:62,life:.26,fi:.04,keep:true,end:q => { big('blade',q.x,q.y,c,60,.9,{z:34,a:1,fi:0}); E.ring(q.x,q.y,c,52,.35); E.sparks(q.x,q.y,'#fff0c8',7,230); E.crack(q.x,q.y,c,44,1.3); E.smoke(q.x,q.y,'#2a2622',2,28,{a:.45}); } })); } },
  meteors(x,y,r,cs,n){ n = N(n||7); for(let i=0;i<n;i++){ const px = x+rr(-1,1)*r, py = y+rr(-.66,.66)*r; later(i*75,() => { add({x:px-170,y:py,z:420,vx:170/.34,vz:-420/.34,s:'fire1',c:cs[1],r0:26,r1:30,life:.34,fi:.03,tr:cs[0],keep:true,vr:8,end:q => { E.fire(px,py,9,44,cs); E.crack(px,py,cs[0],52,1.5); E.flash(px,py,cs[0],72); E.smoke(px,py,'#120a08',3,48,{a:.6}); E.sparks(px,py,cs[1],7,240); } }); }); } },
  spikes(x,y,c,r,n){ n = N(n||14); for(let i=0;i<n;i++){ const ringN = i%2, a = i/n*TAU, d = r*(ringN?.95:.55), px = x+cos(a)*d, py = y+sin(a)*d*.66; later(30+i*14,() => { const h = rr(34,56), t = cos(a)*.28; big('spike',px,py,c,h,1.25,{z:26,fi:.05,a:1,rot:t}); big('spike',px+3,py+3,'#eafaff',h*.55,1.0,{z:16,fi:.05,a:.55,rot:t}); }); } },
  wings(h,c,r,life){ for(const s of [-1,1]) big('wing',h.x+s*r*.72,h.y,c,r,life||1.2,{z:r*.62,a:.8,flip:s<0}); },
  eye(x,y,c,r,life){ big('eye',x,y,c,r,life||1.3,{z:r*1.25,a:.85}); },
  gear(x,y,c,r,life){ ground({x,y,s:'gear',c,r0:r*.6,r1:r,life:life||1.5,vr:2.2}); ground({x,y,s:'gear',c,r0:r*.3,r1:r*.52,life:life||1.5,vr:-4}); },
  claws(x,y,c,r,n){ for(let i=0;i<(n||3);i++) later(i*95,() => { big('paw',x+rr(-14,14),y+rr(-8,8),c,r,.34,{z:22,fi:.02,a:1,rot:i%2?-.7:.6}); E.sparks(x,y,c,9,300); }); },
  storm(x,y,c,r,n){ for(let i=0;i<N(n||9);i++) later(i*70,() => { const a = R()*TAU, d = Math.sqrt(R())*r, px = x+cos(a)*d, py = y+sin(a)*d*.66; E.bolt(px+rr(-70,70),py-460,px,py,c,6,.2); E.flash(px,py,c,64,.16); E.sparks(px,py,'#eafcff',6,260); E.splat(px,py,'#0a1018',26,1.2); }); },
  vortex(x,y,c,r,life){ for(let i=0;i<N(46);i++){ const a = i/46*TAU*3, d = r*(1.15-i/60); add({x:x+cos(a)*d,y:y+sin(a)*d*.66,z:rr(6,40),c,r0:rr(4,9),r1:1,vx:-cos(a)*d*1.2-sin(a)*260,vy:(-sin(a)*d*1.2+cos(a)*260)*.66,life:(life||.8)*rr(.6,1),tr:c}); } E.rune(x,y,c,r*.8,(life||.8)*1.4,{vr:-4}); },
  wall(x,y,c,r,h){ const n = N(18); for(let i=0;i<n;i++){ const a = i/n*TAU; E.pillar(x+cos(a)*r,y+sin(a)*r*.66,c,9,h||150,.7); } }
};
FX.S = S;
/* ---------- подписи бойцов ---------- */
const SIG = {
  pyro:(h,x,y,r,c) => { S.meteors(x,y,r,['#ff4a12','#ffb040','#ffe8a0'],9); S.demon(x,y,'#ff5a1c',120); S.wall(x,y,'#ff7a2a',r,120); },
  warlord:(h,x,y,r,c) => { S.blades(x,y,'#7fb2e8',r,9); S.wings(h,'#8fc4ff',90); },
  grisha:(h,x,y,r,c) => { S.eye(x,y,'#b08aff',120); S.vortex(x,y,'#8fe4ff',r); E.rune(x,y,'#ffb060',r*.6,1.6,{vr:-2.4}); E.rune(x,y,'#8fe4ff',r*1.25,1.8,{vr:1.1}); },
  golly:(h,x,y,r,c) => { S.spikes(x,y,'#3f9fdc',r,18); S.vortex(x,y,'#6fc8f0',r*1.1); S.demon(x,y,'#4ab4ee',110); },
  sasych:(h,x,y,r,c) => { S.claws(x,y,'#ff2038',96,4); S.hands(x,y,'#e01230',r*.8,8,48); S.demon(x,y,'#c40c22',115); },
  ilya:(h,x,y,r,c) => { S.hands(x,y,'#8dff3a',r,9,44); S.vortex(x,y,'#8dff3a',r); S.demon(x,y,'#5ac81e',110); },
  malit:(h,x,y,r,c) => { S.meteors(x,y,r,['#ff8a24','#ffd874','#fff0c0'],6); S.wall(x,y,'#ffb040',r*.8,110); },
  arcady:(h,x,y,r,c) => { S.meteors(x,y,r*.9,['#ff5a1c','#ffb040','#ffe8a0'],10); E.fire(x,y,26,r*.9); },
  illusionist:(h,x,y,r,c) => { S.eye(x,y,'#c890ff',125); S.vortex(x,y,'#e0b8ff',r*1.15); for(let i=0;i<N(8);i++){ const a = i/8*TAU; E.soul(x,y,a,260,'#c890ff',.9,{sq:.8}); } },
  electricGosha:(h,x,y,r,c) => { S.storm(x,y,'#7fe4ff',r*1.1,12); S.wings(h,'#6fdcff',86); S.vortex(x,y,'#c8f6ff',r); },
  mo3gi:(h,x,y,r,c) => { S.gear(x,y,'#ffb040',r); S.meteors(x,y,r*.8,['#ff8a24','#ffd874','#ffffff'],5); },
  tribupainer:(h,x,y,r,c) => { S.claws(x,y,'#ffb040',80,3); S.meteors(x,y,r*.7,['#ff7a1e','#ffc860','#fff0c0'],6); S.demon(x,y,'#ff8a2a',100); },
  mageHunter:(h,x,y,r,c) => { S.eye(x,y,'#a45aff',130); S.hands(x,y,'#a45aff',r,9,48); S.vortex(x,y,'#b87aff',r*1.1); },
  regina:(h,x,y,r,c) => { S.claws(x,y,'#ff5a8a',92,4); S.wings(h,'#ff3a6a',96); for(let k=0;k<N(26);k++) add({x:x+rr(-r,r),y:y+rr(-r,r)*.6,z:rr(60,200),s:'shard',c:'#ff4a76',vz:-60,vx:rr(-40,40),wob:3,vr:rr(-4,4),r0:6,r1:4,life:rr(.9,1.6)}); },
  yosyp:(h,x,y,r,c) => { S.hands(x,y,'#9cff62',r,8,46); S.demon(x,y,'#8dff3a',118); E.smoke(x,y,'#2c5a14',12,r,{a:.5}); },
  dawnMaiden:(h,x,y,r,c) => { S.wings(h,'#ffe08a',115,1.5); S.wall(x,y,'#ffc850',r,210); E.pillar(x,y,'#ffc24a',60,520,1.1); E.rune(x,y,'#ffd86a',r*1.2,2); },
  exileKnight:(h,x,y,r,c) => { S.blades(x,y,'#ff5a6a',r,7); S.hands(x,y,'#ff3a1a',r*.9,8,48); S.demon(x,y,'#ff2a1a',125); },
  juvsyut:(h,x,y,r,c) => { S.claws(x,y,'#ffb36b',100,3); S.spikes(x,y,'#b08a5a',r*.9,12); },
  chip:(h,x,y,r,c) => { S.wall(x,y,'#ffd568',r,150); S.blades(x,y,'#ffe8a0',r*.8,7); S.wings(h,'#ffd568',90); },
  savely:(h,x,y,r,c) => { S.gear(x,y,'#39e6ff',r*1.05); S.storm(x,y,'#39e6ff',r*.8,7); },
  juggernaut:(h,x,y,r,c) => { S.claws(x,y,'#ffe066',96,6); S.blades(x,y,'#fff0a8',r*.9,6); },
  earthshaker:(h,x,y,r,c) => { S.spikes(x,y,'#e0a860',r*1.15,18); E.crack(x,y,'#ffa03a',r*1.5,3); S.wall(x,y,'#ffb860',r,120); },
  sniper:(h,x,y,r,c) => { S.eye(x,y,'#ffb040',95,1); E.ring(x,y,'#ff3a1a',r*.5,.5); E.beam(h.x,h.y-18,x,y-8,'#ffd27a',7,.35); },
  vaspassir:(h,x,y,r,c) => { S.hands(x,y,'#8dff5a',r,7,42); S.vortex(x,y,'#b8ff6a',r); S.eye(x,y,'#8dff5a',95); },
  virsudi:(h,x,y,r,c) => { S.vortex(x,y,'#5ab8ff',r*1.25,1); S.hands(x,y,'#4aa8ff',r*.95,9,52); S.demon(x,y,'#3a90e8',112); },
  olex:(h,x,y,r,c) => { S.gear(x,y,'#39e6ff',r*1.15); S.storm(x,y,'#8ff4ff',r,9); S.eye(x,y,'#39e6ff',105); },
  sensed:(h,x,y,r,c) => { S.gear(x,y,'#9dff6a',r); S.meteors(x,y,r*.8,['#7ae02a','#c8ff8a','#ffffff'],6); },
  psih:(h,x,y,r,c) => { S.demon(x,y,'#ff2a44',130); S.claws(x,y,'#ff2a44',92,5); for(let i=0;i<N(7);i++) E.soul(x,y,i/7*TAU,230,'#ff5a6a',.9,{sq:.8}); },
  marin:(h,x,y,r,c) => { S.meteors(x,y,r,['#ff7a1e','#ffd874','#ffffff'],8); S.wall(x,y,'#ffd568',r*.8,120); },
  vyselki:(h,x,y,r,c) => { S.claws(x,y,'#ff6a3a',104,4); S.demon(x,y,'#ff4a1c',122); S.hands(x,y,'#ff5a2a',r*.8,6,44); },
  prok:(h,x,y,r,c) => { S.meteors(x,y,r*.8,['#ffb13b','#ffe08a','#ffffff'],7); S.gear(x,y,'#ffb13b',r*.9); }
};
FX.SIG = SIG;
FX.signature = (h,x,y,r,c,th) => { const f = SIG[h.def&&h.def.id]; if(!f || perfLevel >= 3) return; try { abyss(x,y,r,2.2,c); f(h,x,y,r,c); } catch(e){ console.warn('signature',h.def.id,e); } FX.waves.push({x,y,r:r*1.9,t:0,life:.55}); };
/* Реквием: демон во всё небо, крылья, кольцо рук и чёрные крылья дыма */
FX.requiem2 = (h,x,y,C) => {
  abyss(x,y,420,4,C[0]); S.demon(x,y,C[0],250,2.1); S.wings(h,C[0],190,1.5); S.hands(x,y,C[0],270,10,70); later(300,() => S.hands(x,y,C[0],440,12,60)); S.wall(x,y,C[0],170,260); later(170,() => S.wall(x,y,C[2],330,200));
  for(let i=0;i<N(8);i++){ const a = i/8*TAU+.2; later(i*30,() => E.bolt(x,y-30,x+cos(a)*430,y+sin(a)*290,C[0],7,.34)); } FX.waves.push({x,y,r:620,t:0,life:.8},{x,y,r:380,t:-.18,life:.7});
};
/* ---------- волна искажения: воздух дрожит за фронтом удара ---------- */
FX.waves = [];
const post0 = FX.post; let WB = null, last = 0;
FX.post = function(c){
  const t = performance.now(), dt = Math.min(.05,(t-last)/1000); last = t;
  if(FX.waves.length && perfLevel < 2 && !(window.GLModels && GLModels.soft)){
    const S0 = c.canvas.width/VW;
    for(const w of FX.waves){ w.t += dt; if(w.t <= 0) continue; const k = w.t/w.life; if(k >= 1) continue; const e = 1-Math.pow(1-k,2.2), R1 = w.r*e, X = w.x-cam.x+VW/2, Y = w.y-cam.y+VH/2, th = 26+R1*.10, pw = 1+.045*(1-k);
      const x0 = Math.max(0,X-R1-th), y0 = Math.max(0,Y-(R1+th)*.7), x1 = Math.min(VW,X+R1+th), y1 = Math.min(VH,Y+(R1+th)*.7), W = x1-x0, H = y1-y0; if(W < 8 || H < 8) continue;
      const bw = Math.ceil(W*S0*.5), bh = Math.ceil(H*S0*.5); if(!WB) WB = mk(16,16); if(WB.width < bw) WB.width = bw; if(WB.height < bh) WB.height = bh; const g = WB.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(c.canvas,x0*S0,y0*S0,W*S0,H*S0,0,0,bw,bh);
      c.save(); c.beginPath(); c.ellipse(X,Y,R1+th,(R1+th)*.68,0,0,TAU); c.ellipse(X,Y,R1,R1*.68,0,0,TAU,true); c.clip(); c.globalAlpha = .9*(1-k*.6); c.translate(X,Y); c.scale(pw,pw); c.translate(-X,-Y); c.drawImage(WB,0,0,bw,bh,x0,y0,W,H); c.restore(); }
    FX.waves = FX.waves.filter(w => w.t < w.life);
  } else if(FX.waves.length) FX.waves.length = 0;
  return post0.apply(this,arguments);
};
/* ---------- живая нечисть: на стороне Тьмы из земли поднимаются души, над Светом — огоньки; по краям ползёт туман ---------- */
let nextG = 0; const u0 = update;
update = function(dt){ const r = u0.apply(this,arguments);
  if(perfLevel < 2 && gameTime > nextG){ nextG = gameTime+.16+R()*.22; const x = cam.x+rr(-VW/2,VW/2), y = cam.y+rr(-VH/2,VH/2);
    if(Math.abs(x-y) > 420){ if(x > y){ const q = R(); if(q < .22) add({x,y,s:'soul'+(R()*3|0),c:'#8a2a3a',vz:rr(26,52),rot:-PI/2,r0:9,r1:15,life:rr(1.8,2.8),a:.34,wob:2,fi:.5}); else if(q < .55) E.smoke(x,y,'#150a12',1,70,{a:.34,vz:rr(4,12),life:rr(2.4,4),fi:.8}); else E.embers(x,y,'#ff4a1c',2,24,{life:rr(1.4,2.6),a:.8}); }
      else { if(R() < .5) E.smoke(x,y,'#26343a',1,80,{a:.2,vz:rr(2,8),life:rr(2.6,4.2),fi:.9}); else add({x,y,z:rr(8,50),c:'#9dffc8',vz:rr(4,16),vx:rr(-12,12),r0:rr(2,4),r1:1,life:rr(1.6,3),wob:3,a:.7,fi:.5}); } }
    else if(R() < .3) E.smoke(x,y,'#1c3440',1,110,{a:.22,vz:rr(1,5),vx:14,vy:14,life:rr(3,5),fi:1}); }
  if(gameTime < nextG-5) nextG = 0; return r; };
})();
