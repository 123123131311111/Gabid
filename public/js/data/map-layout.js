/* DotaSense 0.11.0 — КАРТА. Один файл и для игры, и для сервера.
   Карта строго симметрична: отражение через реку (x,y)->(y,x) меняет Свет и Тьму местами,
   поэтому дороги, башни, лагеря, руны и деревья у обеих команд на одинаковых расстояниях. */
(function(root){
'use strict';
const W = 6500, C = W/2, K = 1.846;
const mir = p => Object.assign({}, p, {x:p.y, y:p.x});                 /* Свет <-> Тьма */
const anti = p => Object.assign({}, p, {x:W-p.y, y:W-p.x});             /* лес у верхней линии <-> лес у нижней */
const P = (x,y) => ({x,y});
const bases = [P(813,5687), P(5687,813)];
const mid = [P(1230,5270),P(2300,4200),P(3250,3250),P(4200,2300),P(5270,1230)];
const top = [P(813,5060),P(640,4700),P(590,3250),P(640,1500),P(960,960),P(1500,640),P(3250,590),P(4700,640),P(5060,813)];
const bot = top.map(anti);                                              /* от базы Света к базе Тьмы */
const tw0 = [ {lane:0,tier:1,x:2420,y:4080},{lane:0,tier:2,x:1760,y:4740},{lane:1,tier:1,x:610,y:2450},{lane:1,tier:2,x:615,y:3960},{lane:2,tier:1,x:4050,y:5890},{lane:2,tier:2,x:2540,y:5885} ];
const towers = tw0.map(t => Object.assign({team:0},t)).concat(tw0.map(t => { const m = mir(t); return Object.assign({team:1},m,{lane:t.lane===0?0:t.lane}); }));
const rax0 = [{lane:0,x:1390,y:5110},{lane:1,x:640,y:4690},{lane:2,x:1810,y:5860}];
const barracks = [rax0, rax0.map(mir)];
/* лагеря: три в лесу у верхней линии, их отражения — у нижней, всё вместе зеркально для Тьмы */
const camp = (p,kinds,n) => ({x:p.x,y:p.y,kinds,n});
const w = [ camp(P(1330,4230),['small','small','slime'],'Опушка'), camp(P(2140,3260),['big','shaman','satyr'],'Каменный круг'), camp(P(1410,2330),['alpha','wolf','wolf'],'Логово стаи') ];
const s = [ camp(anti(w[0]),['small','slime','small'],'Болотце'), camp(anti(w[1]),['big','satyr','shaman'],'Древний алтарь'), camp(anti(w[2]),['alpha','wolf','wolf'],'Волчий овраг') ];
const camps = []; for(const c of w.concat(s)){ camps.push(c, mir(c)); }
const runes = [P(2520,2520),P(3980,3980)], lair = P(1760,1760);
/* лесные тропы (без деревьев): линия — лагеря — река — центр */
const tr0 = [ [P(640,4300),P(1330,4230),P(1760,3760),P(2140,3260),P(2560,2960)], [P(600,3050),P(1180,2860),P(1410,2330),P(1900,2080)], [P(1410,2330),P(1780,2800),P(2140,3260),P(2420,3900)], [P(1330,4230),P(1180,3560),P(1180,2860)], [P(640,1700),P(1100,1900),P(1410,2330)] ];
const trails = []; for(const t of tr0){ const a = t.map(anti); trails.push(t, t.map(mir), a, a.map(mir)); }
const seg = (px,py,a,b) => { const dx=b.x-a.x, dy=b.y-a.y; let t=((px-a.x)*dx+(py-a.y)*dy)/(dx*dx+dy*dy||1); t=t<0?0:t>1?1:t; const ex=px-a.x-dx*t, ey=py-a.y-dy*t; return Math.sqrt(ex*ex+ey*ey); };
const line = (px,py,l) => { let d=1e9; for(let i=1;i<l.length;i++) d=Math.min(d,seg(px,py,l[i-1],l[i])); return d; };
const lanes = [mid,top,bot];
function rng(s){ return () => { s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
function makeTrees(){
  const R = rng(90210), out = [], free = (x,y) => {
    if(x<45||y<45||x>W-45||y>W-45) return false;
    if(Math.abs(x-y)/1.41421 < 345) return false;                       /* река и берег */
    if((x<1480&&y>W-1480)||(x>W-1480&&y<1480)) return false;            /* базы */
    for(const l of lanes) if(line(x,y,l) < 182) return false;
    for(const t of trails) if(line(x,y,t) < 92) return false;
    for(const c of camps) if(Math.hypot(x-c.x,y-c.y) < 235) return false;
    for(const t of towers) if(Math.hypot(x-t.x,y-t.y) < 250) return false;
    for(const r of runes) if(Math.hypot(x-r.x,y-r.y) < 260) return false;
    return Math.hypot(x-lair.x,y-lair.y) > 380;
  };
  const noise = (x,y) => Math.sin(x*.0041+1.3)*Math.cos(y*.0037-.7)+.6*Math.sin((x+y)*.0071+2)+.4*Math.cos((x-y)*.0113);
  const q = [];
  /* четверть карты (лес Света у верхней линии), остальные три — отражения */
  for(let gy=60; gy<W; gy+=100) for(let gx=60; gx<C+60; gx+=100){
    const x = gx+(R()-.5)*62, y = gy+(R()-.5)*62, r = R();
    if(!(y > x+20 && x+y < W-60)) continue; if(!free(x,y)) continue;
    let edge = 1e9; for(const l of lanes) edge = Math.min(edge,line(x,y,l)); for(const t of trails) edge = Math.min(edge,line(x,y,t)+40);
    const dens = .30+.26*noise(x,y)+(edge<260?.34:0)+(x<420?.4:0); if(r > dens) continue;
    if(q.some(t => Math.hypot(t.x-x,t.y-y) < 88)) continue;
    q.push({x:Math.round(x),y:Math.round(y),v:(R()*6)|0,s:.86+R()*.34});
  }
  for(const t of q){ const a = anti(t); for(const p of [t,mir(t),a,mir(a)]) if(free(p.x,p.y)) out.push({x:p.x,y:p.y,radius:24,v:t.v,s:t.s,kind:p.y<p.x?'dire':'radiant'}); }
  return out;
}
const L = {WORLD:W, bases, lanes, towers, barracks, camps, runes, lair, trails, makeTrees, seg, line, mir, anti, raw:p => Object.assign({},p,{x:(p.x-C)/K+1800, y:(p.y-C)/K+1800})};
if(typeof module !== 'undefined' && module.exports) module.exports = L; else root.MAP_LAYOUT = L;
})(typeof window !== 'undefined' ? window : globalThis);
