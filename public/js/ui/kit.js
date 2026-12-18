/* DotaSense 0.13.0 — набор деталей интерфейса: каменные плиты с бронзовой окантовкой, кнопки, значки, подписи.
   Всё неподвижное рисуется один раз в отдельную картинку и потом просто копируется — интерфейс не грузит кадр. */
(function(){
'use strict';
const PI = Math.PI, TAU = PI*2, C = {gold:'#e6bf74',gold2:'#f7e6bb',bronze:'#8f6c3a',dark:'#0b0c0f',text:'#eadfc6',mute:'#9c9484',red:'#c9412f',green:'#74d487',blue:'#6fb4f2'};
const cacheMap = new Map();
/* картинка-кэш: fn(g) рисует в координатах 0..w, 0..h; pad — запас под свечение */
function cached(key,x,y,w,h,fn,pad){
  pad = pad||0; const k = Math.min(2,Math.max(1,(typeof appliedRenderScale==='number'?appliedRenderScale:1))), id = key+'|'+w.toFixed(1)+'|'+h.toFixed(1)+'|'+k; let c = cacheMap.get(id);
  if(!c){ if(cacheMap.size > 420) cacheMap.clear(); c = document.createElement('canvas'); c.width = Math.max(1,Math.ceil((w+pad*2)*k)); c.height = Math.max(1,Math.ceil((h+pad*2)*k)); const g = c.getContext('2d'); g.scale(k,k); g.translate(pad,pad); fn(g,w,h); cacheMap.set(id,c); }
  ctx.drawImage(c,x-pad,y-pad,w+pad*2,h+pad*2);
}
if(document.fonts && document.fonts.load){ Promise.all(['400 16px "DS Body"','700 16px "DS Body"','400 16px "DS Title"','400 16px "Segoe UI"','700 16px "Segoe UI"','700 16px Georgia','700 16px Consolas'].flatMap(f => [document.fonts.load(f,'Бой'),document.fonts.load(f,'Dota1')])).then(() => cacheMap.clear()).catch(() => {}); }
let grain = null;
function noise(){ if(grain) return grain; const n = 128; grain = document.createElement('canvas'); grain.width = grain.height = n; const g = grain.getContext('2d'), d = g.createImageData(n,n); for(let i=0;i<n*n;i++){ const v = Math.random()*255|0; d.data[i*4] = d.data[i*4+1] = d.data[i*4+2] = v; d.data[i*4+3] = 13; } g.putImageData(d,0,0); g.globalAlpha = .05; for(let i=0;i<60;i++){ g.strokeStyle = i%2?'#fff':'#000'; const x = Math.random()*n, y = Math.random()*n; g.beginPath(); g.moveTo(x,y); g.lineTo(x+Math.random()*30-15,y+Math.random()*9-4); g.stroke(); } return grain; }
/* контур со срезанными углами; c — срез или [лв,пв,пн,лн] */
function cut(g,x,y,w,h,c){ const a = Array.isArray(c)?c:[c,c,c,c]; g.beginPath(); g.moveTo(x+a[0],y); g.lineTo(x+w-a[1],y); g.lineTo(x+w,y+a[1]); g.lineTo(x+w,y+h-a[2]); g.lineTo(x+w-a[2],y+h); g.lineTo(x+a[3],y+h); g.lineTo(x,y+h-a[3]); g.lineTo(x,y+a[0]); g.closePath(); }
const lin = (g,x0,y0,x1,y1,s) => { const q = g.createLinearGradient(x0,y0,x1,y1); s.forEach((c,i) => Array.isArray(c)?q.addColorStop(c[0],c[1]):q.addColorStop(i/(s.length-1),c)); return q; };
const METAL = (g,x,y,w,h) => lin(g,x,y,x+w*.25,y+h,[[0,'#f2d596'],[.18,'#b98d4a'],[.5,'#6d4d24'],[.8,'#a67c3f'],[1,'#e2bd78']]);
const diamond = (g,x,y,r,c) => { g.beginPath(); g.moveTo(x,y-r); g.lineTo(x+r,y); g.lineTo(x,y+r); g.lineTo(x-r,y); g.closePath(); g.fillStyle = c; g.fill(); };
const STY = {
  panel:{f:['#23262c','#14161a','#0c0d10'],a:.94,b:1}, solid:{f:['#23262c','#15171b','#0d0e11'],a:.985,b:1}, tile:{f:['#2b2f36','#1a1c21','#111216'],a:.95,b:.55}, hot:{f:['#54452c','#2f281c','#1a1610'],a:.98,b:1.2},
  slot:{f:['#08090b','#101216','#17191e'],a:.96,b:.45}, red:{f:['#e06344','#a8301f','#5c1410'],a:1,b:1.2}, redHot:{f:['#ff8a62','#cc4329','#7a1c14'],a:1,b:1.3}, green:{f:['#8fdc6a','#3f9a3a','#1d5a22'],a:1,b:1.2}, gold:{f:['#ffe6a4','#d59d3e','#8a5a18'],a:1,b:1.2}, off:{f:['#3a3d44','#26282d','#191a1e'],a:.95,b:.35}
};
function paintPlate(g,x,y,w,h,st,c,o){
  const s = STY[st]||STY.panel; o = o||{};
  cut(g,x+1,y+1,w-2,h-2,c); g.save(); if(o.shadow!==0){ g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = o.shadow||10; g.shadowOffsetY = 2; } g.globalAlpha = s.a; g.fillStyle = lin(g,0,y,0,y+h,s.f); g.fill(); g.restore();
  g.save(); cut(g,x+1,y+1,w-2,h-2,c); g.clip(); g.fillStyle = g.createPattern(noise(),'repeat'); g.fillRect(x,y,w,h);
  if(o.tint){ const q = g.createRadialGradient(x+w/2,y+(o.ty==null?0:o.ty*h),2,x+w/2,y+(o.ty==null?0:o.ty*h),Math.max(w,h)*.7); q.addColorStop(0,o.tint); q.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x,y,w,h); }
  g.fillStyle = lin(g,0,y,0,y+Math.min(h*.5,26),['rgba(255,240,205,.11)','rgba(255,240,205,0)']); g.fillRect(x,y,w,Math.min(h*.5,26)); g.restore();
  g.lineJoin = 'miter'; cut(g,x+1,y+1,w-2,h-2,c); g.lineWidth = o.lw||2; g.globalAlpha = Math.min(1,s.b); g.strokeStyle = o.edge||METAL(g,x,y,w,h); g.stroke(); g.globalAlpha = 1;
  const q = (Array.isArray(c)?c:[c,c,c,c]).map(v => Math.max(0,v-1.2)); cut(g,x+3,y+3,w-6,h-6,q); g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,.7)'; g.stroke(); if(w > 46 && h > 30 && !o.plain){ cut(g,x+5,y+5,w-10,h-10,q); g.strokeStyle = 'rgba(240,208,145,'+(.16*s.b)+')'; g.stroke(); }
  if(o.gems){ for(const [gx,gy] of o.gems){ diamond(g,x+w*gx,y+h*gy,6,'#3a2810'); diamond(g,x+w*gx,y+h*gy,4.4,'#f2d596'); diamond(g,x+w*gx,y+h*gy,2,o.gem||'#b5382a'); } }
}
function plate(x,y,w,h,st,c,o){ o = o||{}; cached('p'+st+JSON.stringify(c)+JSON.stringify(o),x,y,w,h,g => paintPlate(g,0,0,w,h,st,c==null?8:c,o),12); }
/* ---------- текст ---------- */
const font = (px,o) => (o&&o.t?'':(o&&o.w||700)+' ')+px.toFixed(1)+'px '+(o&&o.t?"'DS Title', Georgia, serif":"'DS Body', 'Segoe UI', Arial, sans-serif");
function text(s,x,y,px,col,al,o){ o = o||{}; ctx.font = font(px,o); ctx.textAlign = al||'left'; ctx.textBaseline = 'middle'; if('letterSpacing' in ctx) ctx.letterSpacing = (o.sp||0)+'px'; s = String(s); if(o.max) s = fit(s,o.max); if(o.sh!==0){ ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillText(s,x+1,y+1.4); } ctx.fillStyle = col||C.text; ctx.fillText(s,x,y); if('letterSpacing' in ctx) ctx.letterSpacing = '0px'; ctx.textBaseline = 'alphabetic'; return s; }
const fit = (s,m) => { if(ctx.measureText(s).width <= m) return s; while(s.length > 1 && ctx.measureText(s+'…').width > m) s = s.slice(0,-1); return s.trimEnd()+'…'; };
function width(s,px,o){ ctx.font = font(px,o); if('letterSpacing' in ctx) ctx.letterSpacing = (o&&o.sp||0)+'px'; const w = ctx.measureText(s).width; if('letterSpacing' in ctx) ctx.letterSpacing = '0px'; return w; }
function lines(s,m,px,o,n){ ctx.font = font(px,o); const out = []; let l = ''; for(const w of String(s).split(/\s+/)){ const t = l?l+' '+w:w; if(l && ctx.measureText(t).width > m){ out.push(l); l = w; } else l = t; } if(l) out.push(l); if(n && out.length > n){ out.length = n; out[n-1] = fit(out[n-1]+'…',m); } return out; }
/* ---------- значки ---------- */
const GL = {
  bolt:(g,r) => { g.beginPath(); g.moveTo(r*.25,-r); g.lineTo(-r*.55,r*.12); g.lineTo(-r*.04,r*.12); g.lineTo(-r*.25,r); g.lineTo(r*.58,-r*.2); g.lineTo(r*.06,-r*.2); g.closePath(); g.fill(); },
  swords:(g,r) => { for(const s of [-1,1]){ g.save(); g.rotate(s*.78); g.beginPath(); g.moveTo(0,-r*1.12); g.lineTo(r*.13,-r*.85); g.lineTo(r*.1,r*.35); g.lineTo(-r*.1,r*.35); g.lineTo(-r*.13,-r*.85); g.closePath(); g.fill(); g.fillRect(-r*.34,r*.35,r*.68,r*.12); g.fillRect(-r*.06,r*.47,r*.12,r*.42); g.restore(); } },
  cup:(g,r) => { g.beginPath(); g.moveTo(-r*.55,-r*.85); g.lineTo(r*.55,-r*.85); g.quadraticCurveTo(r*.5,r*.15,r*.12,r*.32); g.lineTo(r*.12,r*.62); g.lineTo(r*.45,r*.9); g.lineTo(-r*.45,r*.9); g.lineTo(-r*.12,r*.62); g.lineTo(-r*.12,r*.32); g.quadraticCurveTo(-r*.5,r*.15,-r*.55,-r*.85); g.fill(); g.lineWidth = r*.14; for(const s of [-1,1]){ g.beginPath(); g.arc(s*r*.58,-r*.45,r*.28,-PI/2,PI/2,s<0); g.stroke(); } },
  people:(g,r) => { for(const [x,y,k] of [[-.55,.12,.72],[.55,.12,.72],[0,-.06,1]]){ g.save(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(x*r,(y-.42)*r,r*.27*k,0,TAU); g.fill(); g.beginPath(); g.moveTo((x-.42*k)*r,r*(y+.72)); g.quadraticCurveTo((x-.4*k)*r,r*(y-.06),x*r,r*(y-.06)); g.quadraticCurveTo((x+.4*k)*r,r*(y-.06),(x+.42*k)*r,r*(y+.72)); g.closePath(); g.fill(); g.restore(); } },
  scroll:(g,r) => { g.lineWidth = r*.15; g.strokeRect(-r*.55,-r*.75,r*1.1,r*1.5); for(let i=0;i<4;i++) g.fillRect(-r*.3,-r*.45+i*r*.28,r*(i===3?.35:.6),r*.11); },
  gear:(g,r) => { g.beginPath(); for(let i=0;i<32;i++){ const a = i/32*TAU, q = (i%4<2?1:.76)*r; g.lineTo(Math.cos(a)*q,Math.sin(a)*q); } g.closePath(); g.moveTo(r*.36,0); g.arc(0,0,r*.36,0,TAU,true); g.fill('evenodd'); },
  star:(g,r) => { g.beginPath(); for(let i=0;i<10;i++){ const a = i/10*TAU-PI/2, q = i%2?r*.43:r; g.lineTo(Math.cos(a)*q,Math.sin(a)*q); } g.closePath(); g.fill(); },
  sword:(g,r) => { g.save(); g.rotate(.75); g.beginPath(); g.moveTo(0,-r*1.1); g.lineTo(r*.17,-r*.8); g.lineTo(r*.13,r*.3); g.lineTo(-r*.13,r*.3); g.lineTo(-r*.17,-r*.8); g.closePath(); g.fill(); g.fillRect(-r*.42,r*.3,r*.84,r*.15); g.fillRect(-r*.08,r*.45,r*.16,r*.5); g.restore(); },
  shield:(g,r) => { g.beginPath(); g.moveTo(0,-r); g.lineTo(r*.78,-r*.66); g.quadraticCurveTo(r*.8,r*.45,0,r); g.quadraticCurveTo(-r*.8,r*.45,-r*.78,-r*.66); g.closePath(); g.fill(); },
  boot:(g,r) => { g.beginPath(); g.moveTo(-r*.5,-r*.9); g.lineTo(r*.12,-r*.9); g.lineTo(r*.16,r*.05); g.quadraticCurveTo(r*.9,r*.2,r*.9,r*.7); g.lineTo(-r*.55,r*.7); g.closePath(); g.fill(); },
  skull:(g,r) => { g.beginPath(); g.arc(0,-r*.2,r*.72,0,TAU); g.rect(-r*.4,r*.2,r*.8,r*.62); g.fill(); g.globalCompositeOperation = 'destination-out'; for(const s of [-1,1]){ g.beginPath(); g.arc(s*r*.28,-r*.12,r*.2,0,TAU); g.fill(); } g.fillRect(-r*.05,r*.5,r*.1,r*.34); },
  up:(g,r) => { g.fillRect(-r*.2,-r*.8,r*.4,r*1.6); g.fillRect(-r*.8,-r*.2,r*1.6,r*.4); },
  left:(g,r) => { g.lineWidth = r*.34; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(r*.35,-r*.8); g.lineTo(-r*.45,0); g.lineTo(r*.35,r*.8); g.stroke(); },
  right:(g,r) => { g.lineWidth = r*.34; g.beginPath(); g.moveTo(-r*.35,-r*.8); g.lineTo(r*.45,0); g.lineTo(-r*.35,r*.8); g.stroke(); },
  close:(g,r) => { g.lineWidth = r*.3; g.beginPath(); g.moveTo(-r*.7,-r*.7); g.lineTo(r*.7,r*.7); g.moveTo(r*.7,-r*.7); g.lineTo(-r*.7,r*.7); g.stroke(); },
  lens:(g,r) => { g.lineWidth = r*.24; g.beginPath(); g.arc(-r*.16,-r*.16,r*.56,0,TAU); g.moveTo(r*.28,r*.28); g.lineTo(r*.85,r*.85); g.stroke(); }
};
function icon(n,x,y,r,col){ cached('i'+n+col,x-r*1.4,y-r*1.4,r*2.8,r*2.8,g => { g.translate(r*1.4,r*1.4); g.fillStyle = g.strokeStyle = col||C.gold; GL[n](g,r); }); }
function coin(x,y,r){ cached('coin',x-r-1,y-r-1,r*2+2,r*2+2,g => { g.translate(r+1,r+1); const q = g.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r); q.addColorStop(0,'#fff6c8'); q.addColorStop(.5,'#eab83e'); q.addColorStop(1,'#8f5f14'); g.fillStyle = q; g.beginPath(); g.arc(0,0,r,0,TAU); g.fill(); g.lineWidth = Math.max(1,r*.13); g.strokeStyle = '#5a3a0a'; g.stroke(); g.beginPath(); g.arc(0,0,r*.66,0,TAU); g.strokeStyle = 'rgba(110,72,14,.75)'; g.stroke(); diamond(g,0,0,r*.36,'#7a4f10'); diamond(g,-r*.05,-r*.06,r*.28,'#fff0b0'); }); }
/* светлая линия с ромбом посередине */
function rule(x,y,w,col){ cached('rule'+col,x,y-5,w,10,g => { g.fillStyle = lin(g,0,0,w,0,['rgba(0,0,0,0)',col||C.gold,'rgba(0,0,0,0)']); g.fillRect(0,4.5,w,1); diamond(g,w/2,5,3.6,col||C.gold); }); }
function bar(x,y,w,h,k,c1,c2,o){ o = o||{}; k = Math.max(0,Math.min(1,k||0)); ctx.fillStyle = '#050607'; ctx.fillRect(x,y,w,h); if(o.lag > k){ ctx.fillStyle = o.lagC||'rgba(255,214,150,.75)'; ctx.fillRect(x+1,y+1,(w-2)*Math.min(1,o.lag),h-2); } if(k > 0){ ctx.fillStyle = lin(ctx,0,y,0,y+h,[c1,c2]); ctx.fillRect(x+1,y+1,(w-2)*k,h-2); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(x+1,y+1,(w-2)*k,Math.max(1,h*.32)); } if(o.ticks){ ctx.fillStyle = 'rgba(0,0,0,.36)'; const n = Math.min(40,o.ticks); for(let i=1;i<n;i++) ctx.fillRect(x+w*i/n,y+1,1,h*(i%4?.45:.9)); } ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(214,176,108,.4)'; ctx.strokeRect(x+.5,y+.5,w-1,h-1); }
const inside = r => !!r && mouse.x >= r.x && mouse.x <= r.x+r.w && mouse.y >= r.y && mouse.y <= r.y+r.h;
/* лицо бойца, обрезанное по рамке */
const FACE = new Map(); let faceT = 0, faceN = 0;
function face(def,x,y,w,h,o){ o = o||{}; const S = Math.round(Math.max(w,h)), k = def.id+'|'+(def.skinId||'')+'|'+S; let c = FACE.get(k); if(!c){ const n = performance.now(); if(n-faceT > 12){ faceT = n; faceN = 0; } if(faceN < 2 && window.MenuScene && GLModels.ok && Hero3D.has(def.id)){ faceN++; try { c = MenuScene.bust(def,0,S,S); FACE.set(k,c); if(FACE.size > 160) FACE.delete(FACE.keys().next().value); } catch(e){} } }
  if(!c){ ctx.fillStyle = def.color||'#222'; ctx.globalAlpha *= .4; ctx.fillRect(x,y,w,h); ctx.globalAlpha /= .4; return false; } const sw = c.width*w/S, sh = c.height*h/S, sy = (c.height-sh)*(o.ay==null?.16:o.ay), z = o.zoom||1; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(c,(c.width-sw/z)/2,sy+(sh-sh/z)*.4,sw/z,sh/z,x,y,w,h); return true; }
/* ---------- обычные кнопки меню в новом виде ---------- */
drawMenuButton = function(r,label,o){ o = o||{}; const hov = inside(r), big = o.primary, on = o.active; if(gameState==='menu') menuButtonHitboxes.push({x:r.x,y:r.y,w:r.w,h:r.h,key:o.hoverKey||label+':'+Math.round(r.x)+':'+Math.round(r.y)});
  ctx.save(); ctx.shadowBlur = 0; plate(r.x,r.y,r.w,r.h,big?(hov?'redHot':'red'):on||hov?'hot':'tile',Math.min(9,r.h*.24),hov?{edge:'#f7e0a8'}:{}); const px = Math.min(o.fontSize||(o.large?21:13),r.h*.62); let t = String(label); if(t === '⚙'){ icon('gear',r.x+r.w/2,r.y+r.h/2,Math.min(r.w,r.h)*.27,hov?C.gold2:C.gold); ctx.restore(); return; } let q = px+1; while(q > 9 && width(t,q,{sp:.6}) > r.w-14) q -= .5; text(t,r.x+r.w/2,r.y+r.h/2+.5,q,big?'#fff4d8':hov||on?'#fff1cc':C.gold,'center',{sp:.6}); ctx.restore(); };
window.UI = {C,cached,plate,paintPlate,cut,lin,METAL,diamond,text,fit,width,lines,icon,coin,rule,bar,inside,face,font,STY};
})();
