/* =========================================================
   DotaSense 0.10.8.2 — НОВЫЕ КАЗАРМЫ
   Вместо плоского «домика» — объёмное здание в стиле башен своей стороны:
   • светлая сторона: беломраморный храм с колоннами, бирюзовой кровлей, золотом и сияющим кристаллом;
   • тёмная сторона: обсидиановая крепость с шипами, багровой кровлей и пылающим кристаллом.
   Здание рисуется ОДИН раз в кэш (в 2× разрешении) и дальше выводится одной картинкой — ноль нагрузки.
   Живые детали поверх: пульсирующий кристалл, свет в воротах, дым и искры у повреждённого здания.
   ========================================================= */
(function(){
'use strict';
const TAU = Math.PI * 2;
const cache = new Map();

function lin(g, x0, y0, x1, y1, stops){ const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; }

/* палитры двух сторон */
const PAL = {
  light: {
    plinthTop: '#e9e2cf', plinthSide: '#a99f86', rim: '#d9b25a',
    wallHi: '#fbf7ec', wallLo: '#cfc6b0', wallSide: '#b2a88f', trim: '#d9b25a', trimDark: '#9c7a2e',
    roofHi: '#4cc3d6', roofLo: '#1d6c84', roofEdge: '#e8c66a',
    gateIn: '#7ff3ff', gateOut: '#174e61', crystal: '#9ff6ff', crystalCore: '#ffffff', banner: '#2aa6c0', bannerHi: '#7fe6f5'
  },
  dark: {
    plinthTop: '#4a3a3d', plinthSide: '#241a1d', rim: '#9b2c2c',
    wallHi: '#5a4a4f', wallLo: '#2a1f23', wallSide: '#1c1417', trim: '#8f2a2a', trimDark: '#4a1010',
    roofHi: '#a3262e', roofLo: '#4a0c12', roofEdge: '#ff6a3d',
    gateIn: '#ff8a4a', gateOut: '#3a0a0a', crystal: '#ff5a3a', crystalCore: '#ffe0a0', banner: '#8a1820', bannerHi: '#e04a3a'
  }
};

function build(light, r, k){
  const P = light ? PAL.light : PAL.dark;
  const W = Math.ceil(r * 3.4 * k), H = Math.ceil(r * 3.9 * k);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.scale(k, k);
  const ox = r * 1.7, oy = r * 2.75;          /* опорная точка (центр юнита) внутри картинки */
  g.translate(ox, oy);
  g.lineJoin = 'round';

  /* мягкая тень на земле */
  const sh = g.createRadialGradient(r * 0.25, r * 0.55, r * 0.2, r * 0.25, r * 0.55, r * 1.6);
  sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.scale(1, 0.45); g.fillStyle = sh; g.beginPath(); g.arc(r * 0.25, r * 1.2, r * 1.6, 0, TAU); g.fill(); g.restore();

  /* постамент: две ступени */
  for(const [w, h, y] of [[1.55, 0.22, 0.52], [1.32, 0.2, 0.34]]){
    g.fillStyle = P.plinthSide;
    g.beginPath(); g.ellipse(0, r * y + r * h * 0.5, r * w, r * w * 0.36, 0, 0, Math.PI); g.lineTo(-r * w, r * y); g.ellipse(0, r * y, r * w, r * w * 0.36, 0, Math.PI, 0, true); g.closePath(); g.fill();
    g.fillStyle = lin(g, 0, r * (y - 0.4), 0, r * (y + 0.4), [[0, P.plinthTop], [1, P.plinthSide]]);
    g.beginPath(); g.ellipse(0, r * y, r * w, r * w * 0.36, 0, 0, TAU); g.fill();
    g.strokeStyle = P.rim; g.lineWidth = 1.4; g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1;
  }

  const bw = r * 1.02, top = -r * 0.62, base = r * 0.36, depth = r * 0.34;
  /* боковая стена (объём вправо-вверх) */
  g.fillStyle = lin(g, bw, 0, bw + depth, 0, [[0, P.wallSide], [1, light ? '#8f866f' : '#120c0e']]);
  g.beginPath(); g.moveTo(bw, base); g.lineTo(bw + depth, base - depth * 0.55); g.lineTo(bw + depth, top - depth * 0.55); g.lineTo(bw, top); g.closePath(); g.fill();
  /* фасад */
  g.fillStyle = lin(g, -bw, top, bw, base, [[0, P.wallHi], [1, P.wallLo]]);
  g.fillRect(-bw, top, bw * 2, base - top);
  /* кладка */
  g.strokeStyle = light ? 'rgba(120,100,60,0.22)' : 'rgba(0,0,0,0.35)'; g.lineWidth = 0.8;
  for(let row = 0; row < 5; row++){
    const y = top + (base - top) * (row + 1) / 6;
    g.beginPath(); g.moveTo(-bw, y); g.lineTo(bw, y); g.stroke();
    for(let c = 0; c < 6; c++){ const x = -bw + bw * 2 * (c + (row % 2 ? 0.5 : 0)) / 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - (base - top) / 6); g.stroke(); }
  }
  /* колонны / контрфорсы */
  for(const cx of [-bw * 0.86, -bw * 0.42, bw * 0.42, bw * 0.86]){
    const cw = r * 0.13;
    g.fillStyle = lin(g, cx - cw, 0, cx + cw, 0, light ? [[0, '#fffdf6'], [0.5, '#e6ddc6'], [1, '#a99f86']] : [[0, '#6a575c'], [0.5, '#3a2c30'], [1, '#140e10']]);
    g.fillRect(cx - cw, top + r * 0.04, cw * 2, base - top - r * 0.04);
    g.fillStyle = P.trim; g.fillRect(cx - cw * 1.35, top, cw * 2.7, r * 0.07); g.fillRect(cx - cw * 1.35, base - r * 0.07, cw * 2.7, r * 0.07);
    if(!light){ /* шипы у контрфорсов */
      g.fillStyle = '#d8c7b0';
      g.beginPath(); g.moveTo(cx - cw * 0.7, top); g.lineTo(cx, top - r * 0.32); g.lineTo(cx + cw * 0.7, top); g.closePath(); g.fill();
    }
  }
  /* ворота: арка с сиянием изнутри */
  const gw = r * 0.3, gt = top + r * 0.36;
  g.fillStyle = P.trimDark; g.beginPath(); g.moveTo(-gw - r * 0.06, base); g.lineTo(-gw - r * 0.06, gt); g.arc(0, gt, gw + r * 0.06, Math.PI, 0); g.lineTo(gw + r * 0.06, base); g.closePath(); g.fill();
  const gg = g.createRadialGradient(0, base - r * 0.1, r * 0.02, 0, gt, r * 0.55);
  gg.addColorStop(0, P.gateIn); gg.addColorStop(1, P.gateOut);
  g.fillStyle = gg; g.beginPath(); g.moveTo(-gw, base); g.lineTo(-gw, gt); g.arc(0, gt, gw, Math.PI, 0); g.lineTo(gw, base); g.closePath(); g.fill();
  /* решётка ворот */
  g.strokeStyle = light ? 'rgba(20,60,70,0.55)' : 'rgba(30,5,5,0.7)'; g.lineWidth = 1;
  for(let i = -2; i <= 2; i++){ g.beginPath(); g.moveTo(i * gw * 0.38, gt - (i === 0 ? gw : gw * 0.8)); g.lineTo(i * gw * 0.38, base); g.stroke(); }
  /* карниз */
  g.fillStyle = lin(g, 0, top - r * 0.12, 0, top + r * 0.05, [[0, P.trim], [1, P.trimDark]]);
  g.fillRect(-bw - r * 0.1, top - r * 0.1, bw * 2 + r * 0.2, r * 0.14);
  g.beginPath(); g.moveTo(bw + r * 0.1, top - r * 0.1); g.lineTo(bw + depth + r * 0.1, top - r * 0.1 - depth * 0.55); g.lineTo(bw + depth + r * 0.1, top + r * 0.04 - depth * 0.55); g.lineTo(bw + r * 0.1, top + r * 0.04); g.closePath(); g.fill();

  /* крыша: двускатная, в перспективе */
  const rb = top - r * 0.1, rh = light ? r * 0.78 : r * 0.95;
  const L = -bw - r * 0.16, R = bw + r * 0.16;
  /* задний скат (виден из-за объёма) */
  g.fillStyle = P.roofLo;
  g.beginPath(); g.moveTo(R, rb); g.lineTo(R + depth, rb - depth * 0.55); g.lineTo(depth * 0.5, rb - rh - depth * 0.55); g.lineTo(0, rb - rh); g.closePath(); g.fill();
  /* передний скат */
  g.fillStyle = lin(g, 0, rb - rh, 0, rb, [[0, P.roofHi], [1, P.roofLo]]);
  g.beginPath(); g.moveTo(L, rb); g.lineTo(0, rb - rh); g.lineTo(R, rb); g.closePath(); g.fill();
  /* черепица */
  g.strokeStyle = light ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.35)'; g.lineWidth = 0.9;
  for(let i = 1; i < 5; i++){ const t = i / 5; g.beginPath(); g.moveTo(L + (0 - L) * t, rb - rh * t); g.lineTo(R + (0 - R) * t, rb - rh * t); g.stroke(); }
  g.strokeStyle = P.roofEdge; g.lineWidth = 2;
  g.beginPath(); g.moveTo(L, rb); g.lineTo(0, rb - rh); g.lineTo(R, rb); g.stroke();
  g.beginPath(); g.moveTo(0, rb - rh); g.lineTo(depth * 0.5, rb - rh - depth * 0.55); g.stroke();
  if(!light){ /* рога-шипы на коньке */
    g.fillStyle = '#e8d6bb';
    for(const sx of [-1, 1]){ g.beginPath(); g.moveTo(L * 0.55 * (sx < 0 ? 1 : -1), rb - rh * 0.45); g.quadraticCurveTo(sx * r * 0.75, rb - rh * 1.05, sx * r * 0.95, rb - rh * 1.25); g.lineTo(sx * r * 0.6, rb - rh * 0.62); g.closePath(); g.fill(); }
  }
  /* знамёна по бокам */
  for(const sx of [-1, 1]){
    const bx = sx * (bw + r * 0.05), by = top + r * 0.06;
    g.fillStyle = lin(g, bx - r * 0.12, 0, bx + r * 0.12, 0, [[0, P.bannerHi], [1, P.banner]]);
    g.beginPath(); g.moveTo(bx - r * 0.12, by); g.lineTo(bx + r * 0.12, by); g.lineTo(bx + r * 0.12, by + r * 0.62); g.lineTo(bx, by + r * 0.5); g.lineTo(bx - r * 0.12, by + r * 0.62); g.closePath(); g.fill();
    g.strokeStyle = P.trim; g.lineWidth = 1; g.stroke();
    g.fillStyle = P.trim; g.beginPath(); g.arc(bx, by + r * 0.2, r * 0.05, 0, TAU); g.fill();
  }
  /* шпиль под кристаллом */
  g.fillStyle = lin(g, -r * 0.08, 0, r * 0.08, 0, [[0, P.trim], [1, P.trimDark]]);
  g.beginPath(); g.moveTo(-r * 0.09, rb - rh + r * 0.04); g.lineTo(0, rb - rh - r * 0.3); g.lineTo(r * 0.09, rb - rh + r * 0.04); g.closePath(); g.fill();

  /* общий объёмный свет: тёплый сверху-слева, тень справа-снизу */
  g.globalCompositeOperation = 'source-atop';
  const vol = g.createLinearGradient(-r * 1.2, -r * 1.6, r * 1.4, r * 0.8);
  vol.addColorStop(0, 'rgba(255,240,210,0.18)'); vol.addColorStop(0.55, 'rgba(0,0,0,0)'); vol.addColorStop(1, 'rgba(0,0,20,0.28)');
  g.fillStyle = vol; g.fillRect(-ox, -oy, W / k, H / k);
  g.globalCompositeOperation = 'source-over';
  return {cv, ox, oy, w: W / k, h: H / k, crystalY: rb - rh - r * 0.42, gateY: base - r * 0.2, P};
}

function sprite(light, r){
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const k = Math.max(2, Math.ceil(dpr * 1.5));
  const key = (light ? 'L' : 'D') + '|' + r + '|' + k;
  let s = cache.get(key);
  if(!s){ s = build(light, r, k); cache.set(key, s); }
  return s;
}

function glow(g, x, y, rad, color, a){
  const gr = g.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
}

window.drawBarracksModel = function(u){
  try {
    const light = (u.team === 0) !== (typeof structuresSwapped !== 'undefined' && structuresSwapped);
    const r = Math.round(u.radius || 34);
    const s = sprite(light, r);
    const t = (typeof gameTime === 'number' ? gameTime : 0) + (u.x || 0) * 0.001;
    const hpK = u.maxHp > 0 ? Math.max(0, u.hp / u.maxHp) : 1;
    ctx.drawImage(s.cv, -s.ox, -s.oy, s.w, s.h);
    const lite = typeof perfLevel === 'number' && perfLevel >= 3;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    /* свет из ворот и кристалл на шпиле */
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.4);
    if(!lite) glow(ctx, 0, s.gateY, r * 0.75, s.P.gateIn, 0.28 * pulse * (0.4 + 0.6 * hpK));
    const cy = s.crystalY + Math.sin(t * 1.6) * r * 0.05;
    if(!lite) glow(ctx, 0, cy, r * 0.8, s.P.crystal, 0.45 * pulse);
    ctx.globalAlpha = 1;
    ctx.fillStyle = s.P.crystal;
    ctx.beginPath(); ctx.moveTo(0, cy - r * 0.26); ctx.lineTo(r * 0.12, cy); ctx.lineTo(0, cy + r * 0.2); ctx.lineTo(-r * 0.12, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = s.P.crystalCore; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(0, cy - r * 0.16); ctx.lineTo(r * 0.05, cy - r * 0.02); ctx.lineTo(0, cy + r * 0.09); ctx.lineTo(-r * 0.05, cy - r * 0.02); ctx.closePath(); ctx.fill();
    ctx.restore();
    /* повреждения: тёмные подпалины и дым */
    if(hpK < 0.7 && !lite){
      const dmg = 1 - hpK / 0.7;
      ctx.save();
      ctx.globalAlpha = 0.35 * dmg; ctx.fillStyle = '#120a06';
      ctx.beginPath(); ctx.ellipse(-r * 0.45, -r * 0.2, r * 0.32, r * 0.2, 0.4, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.5, r * 0.05, r * 0.26, r * 0.16, -0.3, 0, TAU); ctx.fill();
      for(let i = 0; i < 4; i++){
        const ph = (t * 0.35 + i * 0.25) % 1;
        ctx.globalAlpha = (1 - ph) * 0.35 * dmg; ctx.fillStyle = '#3a3330';
        ctx.beginPath(); ctx.arc(-r * 0.4 + i * r * 0.25 + Math.sin(t + i) * r * 0.1, -r * 0.6 - ph * r * 1.6, r * (0.14 + ph * 0.3), 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if(u.towerHitT > 0){ ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -r * 0.2, r * 1.2, '#ffffff', 0.25 * Math.min(1, u.towerHitT / 0.16)); ctx.restore(); }
    return true;
  } catch(err){ if(!window.__barracksWarn){ window.__barracksWarn = 1; console.warn('barracks model', err); } return false; }
};
})();
