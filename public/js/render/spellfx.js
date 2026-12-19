/* =========================================================
   DotaSense 0.11.0 — ЭФФЕКТЫ. Частицы на готовых спрайтах (без теней canvas — они и давали просадки),
   стихии для каждого бойца, ульта Шадоу «Реквием душ» и мрачная атмосфера.
   Слои: земля (следы, трещины, руны) → бойцы → дым → свет.
   ========================================================= */
(function(){
'use strict';
const TAU = Math.PI*2, R = Math.random, rr = (a,b) => a+(b-a)*Math.random(), cos = Math.cos, sin = Math.sin, PI = Math.PI;
const mk = (w,h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const FX = window.SpellFX = {P:[], G:[], dark:0, darkT:0, darkC:'0,0,0', on:true};
const lvl = () => perfLevel, cap = () => [1500,850,380,110][lvl()]||110, lod = () => [1,.7,.4,.15][lvl()]||.15;
/* ---------- спрайты: белые заготовки + перекраска ---------- */
const BASE = {}, TINT = new Map();
function noiseBlob(N,pow,soft,seed,stretch){ const c = mk(N,N), g = c.getContext('2d'), im = g.createImageData(N,N), H = (x,y) => { let h = (x*374761393+y*668265263+seed*69069)|0; h = Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; }, n = (x,y) => { const i = Math.floor(x), j = Math.floor(y); let f = x-i, k = y-j; f = f*f*(3-2*f); k = k*k*(3-2*k); return (H(i,j)*(1-f)+H(i+1,j)*f)*(1-k)+(H(i,j+1)*(1-f)+H(i+1,j+1)*f)*k; };
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const u = (x/N-.5)*2, v = (y/N-.5)*2/(stretch||1), d = Math.hypot(u,v), q = n(x/N*4,y/N*4)*.55+n(x/N*8,y/N*8)*.3+n(x/N*16,y/N*16)*.15; const a = Math.max(0,Math.min(1,(1-d-(1-q)*soft)*2.1)); const i = (y*N+x)*4; im.data[i] = im.data[i+1] = im.data[i+2] = 255; im.data[i+3] = Math.pow(a,pow)*255; } g.putImageData(im,0,0); return c; }
function bases(){
  let c = mk(64,64), g = c.getContext('2d'), q = g.createRadialGradient(32,32,0,32,32,32); q.addColorStop(0,'rgba(255,255,255,1)'); q.addColorStop(.18,'rgba(255,255,255,.85)'); q.addColorStop(.42,'rgba(255,255,255,.28)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0,0,64,64); BASE.glow = c;
  c = mk(96,24); g = c.getContext('2d'); q = g.createLinearGradient(0,0,96,0); q.addColorStop(0,'rgba(255,255,255,0)'); q.addColorStop(.72,'rgba(255,255,255,.9)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(0,12); g.quadraticCurveTo(64,2,96,12); g.quadraticCurveTo(64,22,0,12); g.fill(); BASE.spark = c;
  for(let i=0;i<4;i++){ BASE['smoke'+i] = noiseBlob(96,1.15,.95,i*7+3); BASE['fire'+i] = noiseBlob(72,.8,1.05,i*13+50,1.35); }
  c = mk(256,256); g = c.getContext('2d'); for(let i=0;i<3;i++){ g.lineWidth = [26,10,3][i]; g.strokeStyle = `rgba(255,255,255,${[.16,.4,1][i]})`; g.beginPath(); g.arc(128,128,108,0,TAU); g.stroke(); } g.globalCompositeOperation = 'destination-out'; for(let i=0;i<70;i++){ const a = R()*TAU, w = R()*.09; g.strokeStyle = `rgba(0,0,0,${R()*.22})`; g.lineWidth = 34; g.beginPath(); g.arc(128,128,108,a,a+w); g.stroke(); } BASE.ring = c;
  /* рунный круг */
  c = mk(256,256); g = c.getContext('2d'); g.translate(128,128); g.strokeStyle = '#fff'; g.lineCap = 'round'; for(const [r,w] of [[120,3],[112,1.4],[84,2],[40,1.6]]){ g.lineWidth = w; g.beginPath(); g.arc(0,0,r,0,TAU); g.stroke(); } g.lineWidth = 2; for(let k=0;k<2;k++){ g.beginPath(); for(let i=0;i<=3;i++){ const a = i/3*TAU+k*PI/3-PI/2; g.lineTo(cos(a)*84,sin(a)*84); } g.stroke(); } for(let i=0;i<18;i++){ g.save(); g.rotate(i/18*TAU); g.translate(0,-98); g.lineWidth = 2; g.beginPath(); const s = i*37%7; g.moveTo(0,-8); g.lineTo(0,8); if(s&1){ g.moveTo(0,-8); g.lineTo(5,-3); g.lineTo(0,1); } if(s&2){ g.moveTo(0,0); g.lineTo(-5,5); } if(s&4){ g.moveTo(-5,-5); g.lineTo(5,2); } g.stroke(); g.restore(); } BASE.rune = c;
  /* трещины */
  c = mk(256,256); g = c.getContext('2d'); g.translate(128,128); g.lineCap = 'round'; g.strokeStyle = '#fff'; const br = (x,y,a,l,w,d) => { for(let i=0;i<5;i++){ const nx = x+cos(a)*l/5, ny = y+sin(a)*l/5; g.lineWidth = w*(1-i/6); g.beginPath(); g.moveTo(x,y); g.lineTo(nx,ny); g.stroke(); x = nx; y = ny; a += rr(-.5,.5); if(d && R()<.4) br(x,y,a+rr(-1,1),l*.4,w*.55,d-1); } }; for(let i=0;i<11;i++) br(0,0,i/11*TAU+rr(-.2,.2),rr(80,122),rr(4,7),2); BASE.crack = c;
  c = mk(128,128); g = c.getContext('2d'); g.translate(64,64); for(let i=0;i<46;i++){ const a = R()*TAU, d = Math.pow(R(),.8)*52; g.fillStyle = `rgba(255,255,255,${rr(.4,1)})`; g.beginPath(); g.ellipse(cos(a)*d,sin(a)*d,rr(2,15)*(1-d/70),rr(2,9)*(1-d/70),a,0,TAU); g.fill(); } BASE.splat = c;
  /* осколок, перо-полумесяц */
  c = mk(32,64); g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(16,0); g.lineTo(27,40); g.lineTo(16,64); g.lineTo(5,40); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(16,0); g.lineTo(27,40); g.lineTo(16,52); g.fill(); BASE.shard = c;
  c = mk(160,160); g = c.getContext('2d'); g.translate(80,80); for(let i=0;i<3;i++){ g.fillStyle = `rgba(255,255,255,${[.22,.5,1][i]})`; const t = [24,13,5][i]; g.beginPath(); g.arc(0,0,72,-1.15,1.15); g.quadraticCurveTo(72-t*1.5,0,cos(-1.15)*72,sin(-1.15)*72); g.fill(); } BASE.slash = c;
  /* душа: кричащий череп с хвостом (смотрит вправо) */
  for(let v=0;v<3;v++){ c = mk(160,72); g = c.getContext('2d'); q = g.createLinearGradient(0,0,130,0); q.addColorStop(0,'rgba(255,255,255,0)'); q.addColorStop(1,'rgba(255,255,255,.6)'); g.fillStyle = q; g.beginPath(); g.moveTo(0,36+v*5-5); g.bezierCurveTo(40,20-v*6,80,16,118,14); g.lineTo(118,58); g.bezierCurveTo(84,58,44,52+v*5,0,36+v*5-5); g.fill(); for(let i=0;i<4;i++){ g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(8+i*9,30+i*5); g.bezierCurveTo(50,18+i*12,80,24+i*8,112,20+i*10); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(120,33,24,20,0,0,TAU); g.fill(); g.beginPath(); g.moveTo(118,44); g.lineTo(144,42); g.lineTo(138,58+v*3); g.lineTo(116,56); g.fill(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.ellipse(130,28,6,7,.2,0,TAU); g.ellipse(114,28,5,7,-.1,0,TAU); g.fill(); g.beginPath(); g.ellipse(130,47+v,7,5+v*1.6,0,0,TAU); g.fill(); g.beginPath(); g.moveTo(141,35); g.lineTo(137,41); g.lineTo(143,41); g.fill(); g.globalCompositeOperation = 'source-over'; BASE['soul'+v] = c; }
}
bases();
function tint(name,color){ const k = name+color; let c = TINT.get(k); if(c) return c; if(TINT.size > 420){ TINT.clear(); } const b = BASE[name]; c = mk(b.width,b.height); const g = c.getContext('2d'); g.drawImage(b,0,0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0,0,c.width,c.height); if(name==='glow'){ g.globalCompositeOperation = 'lighter'; g.globalAlpha = .75; g.drawImage(b,c.width*.3,c.height*.3,c.width*.4,c.height*.4); } TINT.set(k,c); return c; }
FX.tint = tint; FX.BASE = BASE; FX.mk = mk;
/* ---------- частицы ---------- */
const FREE = [];
function add(o){ const P = FX.P; if(P.length >= cap()) { if(!o.keep) return null; P.shift(); } const p = FREE.pop()||{}; p.t = 0; p.s = 'glow'; p.c = '#fff'; p.x = p.y = 0; p.z = 0; p.vx = p.vy = p.vz = 0; p.g = 0; p.dr = 1; p.r0 = 10; p.r1 = 0; p.a = 1; p.rot = 0; p.vr = 0; p.life = .6; p.dk = false; p.len = 0; p.fn = null; p.tr = null; p.keep = false; p.fi = .08; p.end = null; p.flip = false; Object.assign(p,o); P.push(p); return p; }
function ground(o){ const G = FX.G; if(G.length > 70) G.shift(); G.push(Object.assign({t:0,life:1,s:'ring',c:'#fff',r0:20,r1:100,a:1,rot:R()*TAU,vr:0,sq:.66,add:true},o)); }
FX.add = add; FX.ground = ground;
const N = n => Math.max(1,Math.round(n*lod()));
const onS = (x,y,m) => x>cam.x-VW/2-m&&x<cam.x+VW/2+m&&y>cam.y-VH/2-m&&y<cam.y+VH/2+m;
const E = {
  sparks(x,y,c,n,sp,o){ o = o||{}; for(let i=N(n);i>0;i--){ const a = R()*TAU, v = rr(.3,1)*sp; add(Object.assign({x,y,z:rr(4,26),s:'spark',c,vx:cos(a)*v,vy:sin(a)*v*.66,vz:rr(20,sp*.8),g:420,dr:.94,r0:rr(1.6,3.6),r1:.4,len:rr(5,10),life:rr(.3,.75)},o)); } },
  embers(x,y,c,n,r,o){ for(let i=N(n);i>0;i--){ const a = R()*TAU, d = Math.sqrt(R())*r; add(Object.assign({x:x+cos(a)*d,y:y+sin(a)*d*.66,c,vz:rr(30,120),vx:rr(-18,18),r0:rr(2.5,6),r1:.5,life:rr(.7,1.6),wob:rr(1,3)},o||{})); } },
  smoke(x,y,c,n,r,o){ for(let i=N(n);i>0;i--){ const a = R()*TAU, d = Math.sqrt(R())*r*.7; add(Object.assign({x:x+cos(a)*d,y:y+sin(a)*d*.66,z:rr(0,12),s:'smoke'+(i&3),c,dk:true,vz:rr(14,52),vx:cos(a)*r*.35,vy:sin(a)*r*.2,dr:.95,r0:rr(.22,.4)*r+8,r1:rr(.5,.85)*r+14,a:rr(.35,.7),rot:R()*TAU,vr:rr(-.8,.8),life:rr(.9,1.9)},o||{})); } },
  fire(x,y,n,r,cs,o){ cs = cs||['#ff4a12','#ff8a24','#ffd874']; for(let i=N(n);i>0;i--){ const a = R()*TAU, d = Math.sqrt(R())*r; add(Object.assign({x:x+cos(a)*d,y:y+sin(a)*d*.66,s:'fire'+(i&3),c:cs[i%cs.length],vz:rr(50,170),vx:rr(-12,12),dr:.97,r0:rr(.16,.34)*r+7,r1:2,rot:rr(-.5,.5),vr:rr(-2,2),life:rr(.35,.95),a:.95},o||{})); } },
  shards(x,y,c,n,r,o){ for(let i=N(n);i>0;i--){ const a = R()*TAU, v = rr(.4,1)*r*2.2; add(Object.assign({x,y,z:rr(2,14),s:'shard',c,vx:cos(a)*v,vy:sin(a)*v*.66,vz:rr(90,300),g:620,r0:rr(5,13),r1:3,rot:R()*TAU,vr:rr(-9,9),life:rr(.5,.95)},o||{})); } },
  flash(x,y,c,r,life){ add({x,y,z:16,c,r0:r*.34,r1:r*.7,life:life||.22,a:.9,fi:0,keep:true}); add({x,y,z:16,c:'#ffffff',r0:r*.11,r1:r*.03,life:(life||.22)*.6,a:.7,fi:0}); },
  ring(x,y,c,r,life,o){ ground(Object.assign({x,y,c,r0:r*.16,r1:r*1.18,life:life||.5},o||{})); },
  rune(x,y,c,r,life,o){ ground(Object.assign({x,y,s:'rune',c,r0:r*.72,r1:r*1.1,life:life||1,vr:1.1},o||{})); },
  crack(x,y,c,r,life){ ground({x,y,s:'crack',c:'#050203',r0:r*.7,r1:r*1.1,life:life||2.4,add:false,a:.85,ez:9,rot:0}); ground({x,y,s:'crack',c,r0:r*.68,r1:r*1.07,life:(life||2.4)*.8,a:1,ez:9,rot:0}); },
  splat(x,y,c,r,life,ad){ ground({x,y,s:'splat',c,r0:r*.8,r1:r,life:life||2,add:!!ad,a:.8,ez:9}); },
  pillar(x,y,c,w,h,life){ add({x,y,c,life:life||.7,keep:true,fn:'pillar',r0:w,r1:h,a:1,fi:.05}); },
  slash(x,y,c,r,a,o){ add(Object.assign({x,y,z:18,s:'slash',c,r0:r*.82,r1:r*1.16,rot:a,life:.24,a:1,fi:0,sq:.72},o||{})); add(Object.assign({x,y,z:18,s:'slash',c:'#ffffff',r0:r*.8,r1:r*1.05,rot:a,life:.14,a:.85,fi:0,sq:.72},o||{})); },
  bolt(x0,y0,x1,y1,c,w,life){ const pts = [], n = Math.max(4,Math.min(16,Math.hypot(x1-x0,y1-y0)/34|0)), nx = -(y1-y0), ny = x1-x0, l = Math.hypot(nx,ny)||1; for(let i=0;i<=n;i++){ const k = i/n, j = i&&i<n?rr(-1,1)*Math.min(26,l*.09):0; pts.push(x0+(x1-x0)*k+nx/l*j,y0+(y1-y0)*k+ny/l*j); } add({x:x1,y:y1,c,fn:'bolt',pts,r0:w||5,life:life||.22,keep:true,a:1,fi:0}); },
  beam(x0,y0,x1,y1,c,w,life){ add({x:x1,y:y1,c,fn:'bolt',pts:[x0,y0,x1,y1],r0:w||7,life:life||.25,a:.95,fi:0}); },
  soul(x,y,a,v,c,life,o){ return add(Object.assign({x,y,z:18,s:'soul'+(R()*3|0),c,vx:cos(a)*v,vy:sin(a)*v,r0:20,r1:24,rot:a,face:true,life:life||1.2,a:.95,keep:true,wob:2,tr:c},o||{})); },
  rays(x,y,c,n,r,life){ for(let i=0;i<n;i++){ const a = i/n*TAU+rr(-.1,.1); add({x:x+cos(a)*r*.2,y:y+sin(a)*r*.13,z:10,s:'spark',c,vx:cos(a)*r*2.6,vy:sin(a)*r*1.7,dr:.88,r0:rr(5,9),r1:1,len:rr(9,16),life:life||.4}); } }
}; FX.E = E;
/* ---------- обновление и отрисовка ---------- */
FX.tick = function(dt){
  const P = FX.P, late = []; let w = 0; for(let i=0;i<P.length;i++){ const p = P[i]; p.t += dt; if(p.t >= p.life){ if(p.end){ const f = p.end, q = {x:p.x,y:p.y}; p.end = null; late.push(f,q); } p.pts = null; p.tr = null; p.face = p.home = undefined; p.wob = 0; p.sq = undefined; if(FREE.length < 900) FREE.push(p); continue; }
    if(p.home){ const h = p.home, k = p.t/p.life, dx = h.x-p.x, dy = h.y-p.y; p.vx += dx*dt*9; p.vy += dy*dt*9; p.vx *= 1-2.2*dt; p.vy *= 1-2.2*dt; if(p.face) p.rot = Math.atan2(p.vy,p.vx); if(k>.85 && dx*dx+dy*dy<500) p.t = p.life; }
    p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.vz -= p.g*dt; if(p.z < 0 && p.g){ p.z = 0; p.vz *= -.32; p.vx *= .6; p.vy *= .6; } if(p.dr !== 1){ const d = Math.pow(p.dr,dt*60); p.vx *= d; p.vy *= d; if(!p.g) p.vz *= d; } if(p.wob) p.x += sin(p.t*6+p.r0)*p.wob*dt*9; p.rot += p.vr*dt;
    if(p.tr && R()<.5*lod()) P.length < cap() && add({x:p.x-p.vx*.03,y:p.y-p.vy*.03,z:p.z,c:p.tr,r0:p.r0*.55,r1:1,life:.35,a:.5});
    P[w++] = p; } P.length = w; for(let i=0;i<late.length;i+=2) late[i](late[i+1]);
  const G = FX.G; w = 0; for(let i=0;i<G.length;i++){ const g = G[i]; g.t += dt; g.rot += g.vr*dt; if(g.t < g.life) G[w++] = g; } G.length = w;
  FX.dark = Math.max(0,FX.dark-dt/(FX.darkT||1));
};
FX.drawGround = function(ctx){ if(!FX.G.length) return; ctx.save(); for(const g of FX.G){ if(!onS(g.x,g.y,g.r1+40)) continue; const k = g.t/g.life, e = g.ez?Math.min(1,k*g.ez):1-Math.pow(1-k,3), r = g.r0+(g.r1-g.r0)*e, a = g.a*(g.ez?Math.min(1,(1-k)*1.8):Math.pow(1-k,1.3)); if(a<.01) continue; ctx.globalCompositeOperation = g.add?'lighter':'source-over'; ctx.globalAlpha = Math.min(1,a); ctx.setTransform(CT.a,0,0,CT.d,CT.e,CT.f); ctx.translate(g.x,g.y); ctx.scale(1,g.sq); ctx.rotate(g.rot); const s = r*(g.s==='ring'?256/216:g.s==='rune'?256/240:1.04); ctx.drawImage(tint(g.s,g.c),-s,-s,s*2,s*2); } ctx.restore(); };
let CT = {a:1,d:1,e:0,f:0};
FX.one = one; FX.CT = v => { CT = v; }; FX.setT = ctx => { const t = ctx.getTransform(); CT.a = t.a; CT.d = t.d; CT.e = t.e; CT.f = t.f; };
function one(ctx,p){
  const k = p.t/p.life, a = p.a*(p.fi&&p.t<p.fi?p.t/p.fi:1)*(k>.45?1-Math.pow((k-.45)/.55,1.6):1); if(a<.012) return; ctx.globalAlpha = a>1?1:a;
  if(p.fn==='bolt'){ const q = p.pts; for(const [w,c,al] of [[p.r0*3.4,p.c,.22],[p.r0*1.3,p.c,.7],[p.r0*.45,'#ffffff',1]]){ ctx.globalAlpha = a*al; ctx.strokeStyle = c; ctx.lineWidth = w*(1-k*.6); ctx.beginPath(); ctx.moveTo(q[0],q[1]); for(let i=2;i<q.length;i+=2) ctx.lineTo(q[i],q[i+1]); ctx.stroke(); } return; }
  if(p.fn==='pillar'){ const w = p.r0*(1-k*.75), h = p.r1; const g = tint('spark',p.c); ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(-PI/2); ctx.globalAlpha = a*.6; ctx.drawImage(g,-h*.12,-w,h*1.3,w*2); ctx.globalAlpha = a; ctx.drawImage(g,-h*.1,-w*.42,h*1.15,w*.84); ctx.drawImage(tint('spark','#ffffff'),-h*.08,-w*.16,h,w*.32); ctx.restore(); ctx.globalAlpha = a; ctx.drawImage(tint('glow',p.c),p.x-w*2.4,p.y-w*1.5,w*4.8,w*3); return; }
  const r = p.r0+(p.r1-p.r0)*k, y = p.y-p.z, img = tint(p.s,p.c);
  if(p.s==='glow'){ ctx.drawImage(img,p.x-r*2,y-r*2,r*4,r*4); return; }
  let rot = p.rot; if(p.s==='spark') rot = Math.atan2(p.vy-p.vz,p.vx);
  const c = cos(rot), s = sin(rot), sq = p.sq||1, fl = p.flip?-1:1; ctx.setTransform(CT.a*c*fl,CT.d*s*sq*fl,-CT.a*s,CT.d*c*sq,CT.a*p.x+CT.e,CT.d*y+CT.f);
  if(p.s==='spark') ctx.drawImage(img,-r*p.len*.75,-r,r*p.len,r*2); else if(p.s.charCodeAt(1)===111&&p.s.charCodeAt(0)===115) ctx.drawImage(img,-r*2.6,-r,r*3.6,r*2*.9); else if(p.s==='shard') ctx.drawImage(img,-r*.5,-r,r,r*2); else ctx.drawImage(img,-r*1.35,-r*1.35,r*2.7,r*2.7);
  ctx.setTransform(CT.a,0,0,CT.d,CT.e,CT.f);
}
FX.drawTop = function(ctx){ const P = FX.P; if(!P.length || (window.Cam3D && Cam3D.ground)) return; FX.setT(ctx); ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for(const p of P) if(p.dk && onS(p.x,p.y-p.z,80)) one(ctx,p); ctx.globalCompositeOperation = 'lighter'; for(const p of P) if(!p.dk && (p.fn || onS(p.x,p.y-p.z,80))) one(ctx,p); ctx.restore(); };
FX.darken = (a,t,c) => { FX.dark = Math.max(FX.dark,a); FX.darkT = t; FX.darkC = c||'0,0,0'; };

/* ---------- стихии ---------- */
const boom = m => { try { if(window.__fx973Shake) window.__fx973Shake(m,.4); } catch(e){} };
const T = {
  fire:{c:['#ff5a1c','#ffb040','#ffe8a0'],hit(x,y,r){ E.fire(x,y,20,r*.75); E.smoke(x,y,'#170d0b',7,r*.7); E.embers(x,y,'#ff8a30',14,r*.8); E.crack(x,y,'#ff5a18',r*.85,1.8); E.flash(x,y,'#ff7a2a',r*.9); }},
  ice:{c:['#6fd8ff','#d8f6ff','#ffffff'],hit(x,y,r){ E.shards(x,y,'#a8ecff',20,r*.7); E.smoke(x,y,'#bfe8f8',6,r*.7,{a:.28}); E.splat(x,y,'#8fdcf8',r*.95,2.2,true); E.embers(x,y,'#e8fbff',12,r*.9,{vz:rr(10,40)}); E.flash(x,y,'#8fe4ff',r*.8); for(let i=N(9);i>0;i--){ const a = i/9*TAU, d = r*.6; add({x:x+cos(a)*d,y:y+sin(a)*d*.66,s:'shard',c:'#c8f4ff',r0:r*.2,r1:r*.27,z:r*.13,life:rr(.6,.9),fi:.06,rot:cos(a)*.4}); } }},
  bolt:{c:['#59d0ff','#c8f6ff','#ffffff'],hit(x,y,r){ for(let i=0;i<3;i++) E.bolt(x+rr(-90,90),y-rr(330,460),x+rr(-r,r)*.4,y+rr(-r,r)*.25,'#6fdcff',5,rr(.16,.32)); for(let i=N(5);i>0;i--){ const a = R()*TAU; E.bolt(x,y,x+cos(a)*r,y+sin(a)*r*.66,'#59d0ff',2.6,rr(.18,.4)); } E.sparks(x,y,'#c8f6ff',20,r*2.4); E.flash(x,y,'#7fe4ff',r); E.splat(x,y,'#0a1018',r*.6,1.6); }},
  soul:{c:['#ff3a1a','#ff8a3a','#7a0e14'],hit(x,y,r){ E.smoke(x,y,'#0c0506',12,r*.85,{a:.75}); E.fire(x,y,16,r*.6,['#ff2a10','#c4120e','#ff8a3a']); E.crack(x,y,'#ff2e12',r*1.02,2.6); for(let i=0;i<3;i++){ const a = R()*TAU; add({x:x+cos(a)*r*.3,y:y+sin(a)*r*.2,s:'soul'+i,c:'#ff6a3a',vz:rr(110,190),vx:rr(-20,20),rot:-PI/2,r0:15,r1:22,life:rr(.7,1.05),wob:2}); } E.flash(x,y,'#ff3a1a',r*.9); E.embers(x,y,'#ff6a2a',16,r*.8); }},
  void:{c:['#b06aff','#e8c8ff','#5a1ea0'],hit(x,y,r){ E.smoke(x,y,'#0d0618',9,r*.8,{a:.7}); E.embers(x,y,'#b87aff',18,r*.9); E.rays(x,y,'#9a4aff',N(12),r*.8); E.flash(x,y,'#a45aff',r*.9); E.splat(x,y,'#6a2ac0',r*.8,1.5,true); }},
  arcane:{c:['#a884ff','#8fe4ff','#ffffff'],hit(x,y,r){ E.rays(x,y,'#b89aff',N(14),r*.9); E.embers(x,y,'#8fe4ff',16,r*.9); E.shards(x,y,'#d8c8ff',8,r*.5); E.flash(x,y,'#b08aff',r); E.smoke(x,y,'#140c26',5,r*.6,{a:.5}); }},
  toxic:{c:['#8dff3a','#d8ff8a','#2a6a12'],hit(x,y,r){ E.smoke(x,y,'#2c5a14',10,r*.85,{a:.5,vz:rr(8,30)}); E.splat(x,y,'#3c8a1c',r*.95,2.8); E.splat(x,y,'#8dff3a',r*.7,1.8,true); E.embers(x,y,'#b8ff6a',18,r*.85,{vz:rr(20,70)}); E.sparks(x,y,'#a8ff4a',12,r*1.6,{g:700}); E.flash(x,y,'#7ae02a',r*.7); }},
  blood:{c:['#ff2a44','#ff8a9a','#5a0612'],hit(x,y,r){ for(let i=0;i<3;i++) E.slash(x+rr(-12,12),y+rr(-8,8),'#ff2a44',r*.72,rr(0,TAU),{life:.22+i*.07}); E.splat(x,y,'#4a0610',r*.8,3.2); E.sparks(x,y,'#ff3a50',24,r*2,{s:'glow',r0:rr(2,5),g:760}); E.smoke(x,y,'#1c0508',5,r*.6); E.flash(x,y,'#ff2038',r*.7); }},
  holy:{c:['#ffd86a','#fff6d0','#ffffff'],hit(x,y,r){ E.pillar(x,y,'#ffd86a',r*.42,r*3.4,.75); E.rays(x,y,'#ffe8a0',N(16),r); E.embers(x,y,'#fff0b0',22,r,{vz:rr(50,150)}); E.flash(x,y,'#ffdf80',r); }},
  earth:{c:['#e0a860','#fff0c8','#5a4430'],hit(x,y,r){ for(let i=N(15);i>0;i--){ const a = R()*TAU, v = rr(.4,1.1)*r*1.7; add({x,y,s:'shard',c:i%2?'#6a543c':'#4a3a2c',dk:true,vx:cos(a)*v,vy:sin(a)*v*.66,vz:rr(140,380),g:820,r0:rr(7,16),r1:6,rot:R()*TAU,vr:rr(-9,9),life:rr(.7,1.1),a:1}); } E.smoke(x,y,'#4a3c2c',12,r,{a:.55}); E.crack(x,y,'#ffa03a',r*1.1,2.6); E.flash(x,y,'#ffc070',r*.7); }},
  tech:{c:['#39e6ff','#c8fbff','#ffffff'],hit(x,y,r){ for(let i=N(16);i>0;i--){ const a = i/16*TAU; add({x:x+cos(a)*r*.75,y:y+sin(a)*r*.5,s:'shard',c:i%3?'#39e6ff':'#7fff9a',vz:rr(50,170),r0:rr(4,8),r1:2,life:rr(.5,.9),rot:PI/4}); } E.beam(x-r,y,x+r,y,'#39e6ff',4,.3); E.sparks(x,y,'#8ff4ff',14,r*2); E.flash(x,y,'#39e6ff',r*.8); }},
  steel:{c:['#bfe0ff','#ffffff','#6fb0ff'],hit(x,y,r,h){ const a = h?(h.facing||0):R()*TAU; E.slash(x,y,'#8fc8ff',r*.95,a); E.slash(x,y,'#8fc8ff',r*.7,a+.7,{life:.32}); E.sparks(x,y,'#fff0c8',22,r*2.6); E.flash(x,y,'#a8d4ff',r*.55); E.smoke(x,y,'#3a3630',4,r*.6,{a:.4}); }},
  gun:{c:['#ffb040','#fff0c0','#ffffff'],hit(x,y,r){ E.fire(x,y,12,r*.5); E.smoke(x,y,'#1c1a1a',9,r*.75,{a:.65}); E.sparks(x,y,'#ffe0a0',26,r*2.8); E.flash(x,y,'#ffb040',r); E.crack(x,y,'#ff8a2a',r*.7,1.5); }},
  water:{c:['#4aa8ff','#c8ecff','#ffffff'],hit(x,y,r){ E.sparks(x,y,'#8fd4ff',28,r*1.9,{s:'glow',r0:rr(3,6),g:620}); E.splat(x,y,'#2a6ab0',r*.9,1.6,true); E.smoke(x,y,'#1c3a5a',6,r*.7,{a:.4}); E.flash(x,y,'#5ab8ff',r*.7); }}
};
const HERO_T = {pyro:'fire',warlord:'steel',grisha:'arcane',golly:'ice',sasych:'blood',ilya:'toxic',malit:'gun',arcady:'fire',illusionist:'arcane',shadow:'soul',electricGosha:'bolt',mo3gi:'gun',tribupainer:'gun',mageHunter:'void',regina:'blood',yosyp:'toxic',dawnMaiden:'holy',exileKnight:'soul',juvsyut:'earth',chip:'holy',savely:'tech',juggernaut:'steel',earthshaker:'earth',sniper:'gun',vaspassir:'toxic',virsudi:'water',olex:'tech',sensed:'gun',psih:'void',marin:'gun',vyselki:'fire',prok:'gun'};
const themeOf = h => T[HERO_T[h&&h.def&&h.def.id]]||T.arcane;
const skinC = (h,c) => { const s = h&&h.skinId&&SKIN_BY_ID[baseSkin(h.skinId)]; return s&&isPaidSkin(s)&&s.accent||c; };
FX.theme = T; FX.themeOf = themeOf;
castSkillVisual = function(hero,skill,tx,ty){
  if(!FX.on) return; const th = themeOf(hero), c = skinC(hero,th.c[0]), def = skill.def, ult = !!def.ult, self = def.type!=='point'||skill.id==='earthshakerFissure'||!Number.isFinite(tx), x = self?hero.x:tx, y = self?hero.y:ty, near = onS(hero.x,hero.y,500)||onS(x,y,500); if(!near) return;
  const r = ult?190:(self?115:100);
  E.rune(hero.x,hero.y+10,c,ult?120:66,ult?1.1:.65,{a:.6}); E.flash(hero.x,hero.y-20,c,ult?64:40,.2); E.embers(hero.x,hero.y,th.c[1],ult?16:8,40);
  for(let i=N(ult?12:6);i>0;i--){ const a = R()*TAU; add({x:hero.x+cos(a)*70,y:hero.y+sin(a)*46,z:rr(10,60),c,r0:4,r1:1.5,vx:-cos(a)*150,vy:-sin(a)*100,life:.4}); }
  if(skill.id==='shadowRequiem'){ requiemStart(hero); return; }
  const dx = x-hero.x, dy = y-hero.y, d = Math.hypot(dx,dy);
  if(!self && d>80){ const n = N(Math.min(26,d/22)); for(let i=0;i<n;i++){ const k = i/n; add({x:hero.x+dx*k+rr(-7,7),y:hero.y+dy*k+rr(-7,7),z:20,c:i%3?c:th.c[1],r0:rr(4,8),r1:1,life:.2+.35*k,vz:rr(0,40),fi:.02+.12*k}); } E.beam(hero.x,hero.y-18,x,y-8,c,4,.2); }
  th.hit(x,y,r,hero); E.ring(x,y,c,r,ult?.7:.45); if(ult){ if(FX.signature) FX.signature(hero,x,y,r,c,th); E.ring(x,y,th.c[1],r*1.5,.95); E.pillar(x,y,c,24,330,.7); E.rune(x,y,c,r*1.1,1.7,{a:.6}); for(let k=0;k<6;k++){ const a = k/6*TAU+R(); th.hit===T.steel.hit?E.slash(x+cos(a)*70,y+sin(a)*46,c,90,a):E.smoke(x+cos(a)*r*.7,y+sin(a)*r*.46,'#0c0809',2,60); } if(hero===playerHero||onS(x,y,0)){ boom(7); FX.darken(.34,.9); } }
};
/* ---------- РЕКВИЕМ ДУШ ---------- */
function reqCol(h){ const v = baseSkin(h.skinId)==='shadowVoid'; return v?['#9a4aff','#7df3ff','#3a1480']:['#ff2a12','#ff9a4a','#7a0a10']; }
function requiemStart(h){
  const C = reqCol(h), souls = Math.max(10,h.shadowSouls||0); FX.darken(.72,2.4,'10,0,4'); boom(4); h._rq = {t:0,C,souls}; if(typeof playSynthSfx==='function'&&onS(h.x,h.y,400)) playSynthSfx('requiemCharge');
  E.rune(h.x,h.y,C[0],230,1.0,{vr:2.6,r0:260,r1:150}); E.rune(h.x,h.y,C[1],120,1.0,{vr:-3.4}); ground({x:h.x,y:h.y,s:'splat',c:'#050102',add:false,r0:60,r1:300,life:2.8,a:.8,ez:3}); E.crack(h.x,h.y,C[0],210,2.8);
  for(let i=0;i<Math.min(26,12+souls*.5)*Math.max(.4,lod());i++){ const a = R()*TAU, d = rr(230,420); add({x:h.x+cos(a)*d,y:h.y+sin(a)*d*.7,z:rr(10,90),s:'soul'+(i%3),c:i%3?C[0]:C[1],home:h,face:true,vx:-sin(a)*260,vy:cos(a)*180,rot:a,r0:13,r1:20,life:rr(.55,.85),a:.9,tr:C[0],keep:true}); }
  E.smoke(h.x,h.y,'#060203',14,150,{a:.8,life:rr(.8,1.4)}); }
function requiemBurst(h){
  const C = h._rq?h._rq.C:reqCol(h), x = h.x, y = h.y; h._rq = null; FX.darken(.6,1.6,'20,0,4'); boom(16); if(typeof playSynthSfx==='function'&&onS(x,y,700)) playSynthSfx('requiem');
  if(FX.requiem2) FX.requiem2(h,x,y,C); E.flash(x,y,C[0],190,.3); E.flash(x,y,'#ffffff',70,.12); for(const [c,r,t] of [['#ffffff',330,.4],[C[0],520,.75],[C[1],700,1.05],[C[2],860,1.4]]) E.ring(x,y,c,r,t); E.crack(x,y,C[0],430,3.6); ground({x,y,s:'crack',c:C[1],r0:260,r1:300,life:1.6,ez:8,rot:1.1}); E.rune(x,y,C[0],330,2.6,{vr:.5}); E.splat(x,y,'#080203',400,4.2);
  E.pillar(x,y,C[0],40,620,.9); E.fire(x,y,34,230,[C[0],C[2],C[1]]); E.smoke(x,y,'#070203',30,330,{a:.85,vz:rr(20,80),life:rr(1.3,2.6)}); E.embers(x,y,C[1],60,420,{life:rr(1,2.4)}); E.rays(x,y,C[0],N(26),360,.6);
  const n = Math.round(26*Math.max(.35,lod())); for(let w=0;w<3;w++) setTimeout(() => { if(gameState!=='playing') return; for(let i=0;i<n;i++){ const a = i/n*TAU+w*.12; E.soul(x+cos(a)*40,y+sin(a)*28,a,(560-w*95)*(1+.06*sin(i*3)),i%4?C[0]:C[1],1.5,{r0:19-w*2,r1:29-w*2,sq:.86}); } E.ring(x,y,w%2?C[1]:C[0],430+w*130,.8); for(let i=0;i<8;i++){ const a = i/8*TAU+w*.4, d = 130+w*95; E.fire(x+cos(a)*d,y+sin(a)*d*.68,4,40,[C[0],C[2],C[1]]); } boom(7-w*2); },w*150);
  for(let k=1;k<5;k++) setTimeout(() => { for(let i=0;i<7;i++){ const a = i/7*TAU+k*.5, d = k*105; if(gameState==='playing') E.pillar(x+cos(a)*d,y+sin(a)*d*.68,C[i%2?0:2],20,190,.5); } },k*95);
}
/* ---------- старые функции эффектов → новые ---------- */
const hexOf = c => typeof c==='string'&&c[0]==='#'?c:'#ffffff', old = {ring:fxRing,hit:fxHit,beam:fxBeam,part:spawnParticles,blades:spawnRadialBlades};
fxRing = function(x,y,r,color,life){ if(lvl()>=3||!onS(x,y,r+80)) return; E.ring(x,y,hexOf(color),r,(life||.4)*1.25); if(r>=80){ E.sparks(x,y,hexOf(color),Math.min(14,r/14),r*1.7); E.embers(x,y,hexOf(color),Math.min(8,r/24),r*.8); } };
fxHit = function(x,y,color){ if(!onS(x,y,60)) return; const c = hexOf(color); E.flash(x,y-8,c,26,.16); E.sparks(x,y,c,9,190); };
fxBeam = function(x1,y1,x2,y2,color,life){ if(!onS(x1,y1,300)&&!onS(x2,y2,300)) return; const c = hexOf(color); E.beam(x1,y1,x2,y2,c,5,(life||.3)*1.1); E.sparks(x2,y2,c,5,150); };
spawnParticles = function(x,y,color,count,spread){ if(!onS(x,y,120)) return; const c = hexOf(color), n = Math.min(60,(count||16)*.7), sp = 130*(spread||1); E.sparks(x,y,c,n*.6,sp*1.5); E.embers(x,y,c,n*.5,18+26*(spread||1)); };
spawnRadialBlades = function(x,y,r,color,count){ if(!onS(x,y,r+60)) return; E.rays(x,y,hexOf(color),N(Math.min(18,(count||20)*.6)),r*.75,.32); };
const aoe0 = spawnAoE; spawnAoE = function(x,y,radius,dmg,source,delay,color){ const r = aoe0.apply(this,arguments); try { if(onS(x,y,radius+100)){ const th = source&&source.def?themeOf(source):null, go = () => { if(gameState!=='playing'||!onS(x,y,radius+200)) return; if(th) th.hit(x,y,Math.min(260,radius),source); E.ring(x,y,hexOf(color),radius,.5); }; if(delay>0){ E.rune(x,y,hexOf(color),radius*.92,delay+.1,{a:.8,r0:radius*.92,r1:radius*.96}); setTimeout(go,delay*1000); } else if(!(source&&source.def&&source.def.id==='shadow'&&radius>320)) go(); } } catch(e){} return r; };
/* койлы Шадоу: земля взрывается чёрно-красным пламенем */
const coil0 = castShadowCoil; castShadowCoil = function(hero,x,y,level,range,damage,speed,bd){ const r = coil0.apply(this,arguments); try { const a = hero.facing||0, cx = hero.x+cos(a)*bd, cy = hero.y+sin(a)*bd, rad = bd<350?142:(bd<650?158:178), C = reqCol(hero); if(onS(cx,cy,300)){ T.soul.hit(cx,cy,rad,hero); E.ring(cx,cy,C[0],rad*1.1,.5); E.ring(cx,cy,C[1],rad*.6,.35); for(let i=0;i<9;i++){ const q = i/9*TAU; E.pillar(cx+cos(q)*rad*.6,cy+sin(q)*rad*.42,C[i%2?0:2],15,130+R()*70,.45); } E.pillar(cx,cy,C[0],40,260,.55); boom(5); FX.darken(.22,.5,'12,0,2'); } } catch(e){} return r; };
/* удар ближнего боя — яркий полумесяц в цвете бойца */
const imp0 = atkImpact; atkImpact = function(target,a,c1,c2,kind,owner){ const r = imp0.apply(this,arguments); try { if(target&&onS(target.x,target.y,60)&&lvl()<3){ const c = owner&&owner.def?skinC(owner,themeOf(owner).c[0]):hexOf(c1); if(owner&&owner.def&&(owner.def.atkRange||0)<=250) E.slash(target.x,target.y-6,c,34+(owner.radius||20)*.9,a+rr(-.5,.5)); E.sparks(target.x,target.y,c,7,230); E.flash(target.x,target.y-8,c,22,.12); } } catch(e){} return r; };
/* снаряды: светящееся ядро + хвост стихии; души Реквиема — черепа */
const IMG = {}; FX.projectile = function(p){
  if(window.Cam3D && Cam3D.ground) return true;
  if(lvl()>=3 || !Number.isFinite(p.x)) return false; const o = projectileOwner(p), a = projectileHeading(p), r = Math.max(5,p.radius||6); ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if(p.kind==='shadowSoul'){ const C = reqCol(o||{}), t = gameTime*6+(p.soulAngle||0)*5; ctx.translate(p.x,p.y-16+sin(t)*3); ctx.rotate(a); ctx.globalAlpha = .9; ctx.drawImage(tint('glow',C[0]),-r*4,-r*4,r*8,r*8); ctx.drawImage(tint('soul'+(((p.soulAngle||0)*9|0)%3),C[1]),-r*5,-r*1.7,r*7.4,r*3.4); ctx.restore(); if(R()<.5*lod()) add({x:p.x,y:p.y,z:16,c:C[0],r0:8,r1:1,life:.4}); if(R()<.16*lod()) E.smoke(p.x,p.y,'#080203',1,24); return true; }
  const th = o&&o.def?themeOf(o):null, c = th?skinC(o,th.c[0]):hexOf(p.color), n = performance.now(), big = p.isSpell?1.5:1; ctx.translate(p.x,p.y-12); ctx.rotate(a); ctx.globalAlpha = .75; ctx.drawImage(tint('glow',c),-r*3.4*big,-r*3.4*big,r*6.8*big,r*6.8*big); ctx.globalAlpha = 1; ctx.drawImage(tint('spark',c),-r*6.5*big,-r*1.1*big,r*8*big,r*2.2*big); ctx.drawImage(tint('spark','#ffffff'),-r*3*big,-r*.5*big,r*4.2*big,r*big); ctx.restore();
  if(n-(p._fxT||0) > 26){ p._fxT = n; const k = HERO_T[o&&o.def&&o.def.id]; if(k==='fire') E.fire(p.x,p.y-10,1.5,10*big); else if(k==='ice') add({x:p.x,y:p.y,z:12,s:'shard',c:'#c8f4ff',r0:6*big,r1:2,life:.35,rot:R()*6,vr:5}); else if(k==='toxic') add({x:p.x,y:p.y,z:12,c:'#a8ff4a',r0:5*big,r1:1,life:.5,vz:-20}); else if(k==='gun') E.smoke(p.x,p.y-8,'#2a2726',.8,9,{a:.35,life:.4}); else add({x:p.x+rr(-4,4),y:p.y+rr(-4,4),z:12,c:th?th.c[1]:c,r0:4*big,r1:.5,life:.32}); }
  return true; };
/* ---------- связь с игрой ---------- */
const upd0 = update; update = function(dt){ const r = upd0.apply(this,arguments); try { FX.tick(dt||0); for(const h of heroes){ if(h._rq){ h._rq.t += dt; if(h.dead) h._rq = null; else { if(R()<.6) E.embers(h.x,h.y,h._rq.C[0],2,60,{vz:rr(120,260)}); if(h._rq.t >= .8) requiemBurst(h); } } } } catch(e){ console.warn('fx',e); } return r; };
const dwo0 = drawWorldObjects; drawWorldObjects = function(){ try { FX.setT(ctx); FX.drawGround(ctx); } catch(e){} dwo0.apply(this,arguments); try { FX.drawTop(ctx); } catch(e){ console.warn(e); } };
/* затемнение сцены и виньетка: мир темнее, свет — ярче */
let VIG = null; FX.post = function(ctx){ const w = VW, h = VH; if(!VIG || VIG.w !== w || VIG.h !== h){ const c = mk(Math.ceil(w/4),Math.ceil(h/4)), g = c.getContext('2d'), q = g.createRadialGradient(c.width/2,c.height*.46,c.height*.34,c.width/2,c.height*.5,c.width*.62); q.addColorStop(0,'rgba(4,2,8,0)'); q.addColorStop(.6,'rgba(4,2,8,.24)'); q.addColorStop(1,'rgba(3,1,6,.66)'); g.fillStyle = q; g.fillRect(0,0,c.width,c.height); VIG = {c,w,h}; } ctx.drawImage(VIG.c,0,0,w,h); if(FX.dark > .01){ ctx.fillStyle = `rgba(${FX.darkC},${Math.min(.7,FX.dark)*.75})`; ctx.fillRect(0,0,w,h); } };
/* тени canvas (shadowBlur) в мире — самая дорогая операция; свечение теперь дают спрайты */
const SBD = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'shadowBlur'); FX.noShadow = false;
if(SBD && SBD.set){ const c = canvas.getContext('2d'); try { Object.defineProperty(c,'shadowBlur',{configurable:true,get(){ return SBD.get.call(this); },set(v){ SBD.set.call(this,FX.noShadow?0:v); }}); } catch(e){} }
})();
