/* DotaSense 0.11.0 — ОНЛАЙН.
   Правила простые:
   1) каждый клиент полностью считает СВОЕГО героя (движение, HP, смерть) и урон, который герой наносит;
   2) «хост мира» (один из игроков, назначает сервер) считает крипов, лес, Рошана, башни и ботов; остальные видят их как куклы;
   3) чужие герои рисуются по буферу позиций с задержкой ~0.1 с — плавно, без телепортов и дёрганья;
   4) удары, способности и предметы проигрываются у всех: урон от повтора не идёт, он приходит отдельным сообщением. */
(() => {
'use strict';
const SEND = 50;
let sock = null, me = null, myTeam = 0, bySlot = [], away = false, resumed = false, matchMs = 0, matchAt = 0, going = false;
let lastSend = 0, lastLoop = 0, nextNid = 1000, crTick = 0, crOff = null, crSeq = 0, applying = 0, lastAct = 0;
const nidMap = new Map(), structs = [], hitQ = [], thitQ = [], crhQ = [], crnQ = [], crdQ = [], shQ = [], evQ = [];
const now = () => Date.now();
const gT = t => myTeam ? (t === 2 ? 2 : 1 - t) : t;                    /* локальная команда <-> глобальная (операция обратима) */
const emit = (...a) => { if(sock && sock.connected) sock.emit(...a); };
const vol = (...a) => { const e = sock && sock.connected && sock.io.engine; if(e && e.writeBuffer.length < 16) sock.emit(...a); };   /* канал забит — пропускаем кадр, а не копим очередь */
const N = NET;
/* ---------- часы и запас воспроизведения (0.14.0) ----------
   Чужое движение показываем с небольшой задержкой. Раньше она была одна на всех (110 мс): при ровной связи это лишнее, при скачущей — мало,
   и бойцы дёргались. Теперь запас подбирается под каждого игрока по тому, насколько неровно приходят его пакеты. */
const pingBox = {ms:0, n:0};
function track(c, off, base){                 /* c: {off — лучшая оценка часов отправителя, late — насколько опаздывают пакеты} */
  const p = performance.now(); if(c.off === undefined || Math.abs(off - c.off) > 1500){ c.off = off; c.late = 0; c.at = p; c.play = undefined; return; }
  const dt = Math.min(1, (p - c.at)/1000); c.at = p; c.off = off < c.off ? off : c.off + Math.min((off - c.off)*.02, 40*dt);
  const l = off - c.off, st = 1 + c.late*.02; c.late = Math.max(0, l > c.late ? c.late + Math.min(l - c.late, st*9) : c.late - Math.min(c.late - l, st));   /* укладываем ~90% пакетов; редкие провалы закрывает продление + плавный догон */
}
const lagOf = (c, base) => c.off + Math.min(520, base + c.late);
/* момент, который сейчас показываем: плавно подстраивается, без скачков времени */
function playAt(c, base){
  const p = performance.now(), want = lagOf(c, base); if(c.play === undefined || Math.abs(want - c.play) > 700){ c.play = want; c.pt = p; return p - c.play; }
  const dt = Math.min(100, p - c.pt); c.pt = p; const d = want - c.play; if(dt > 0) c.play += d > 0 ? Math.min(d, dt*(d > 120 ? .5 : .22)) : Math.max(d, -dt*.07); return p - c.play;
}
const HB = 62, CB = 112;

/* ---------- кто за что отвечает ---------- */
N.owns = h => !!h && (h.nslot === undefined || h === playerHero || (N.host && !!h.isOnlineBot));
const rootHero = s => {
  if(!s) return null;
  for(let i = 0, o = s; o && i < 4; i++){ if(o.nslot !== undefined) return o; o = o.source && o.source !== o ? o.source : o.owner; }
  return null;
};
N.mayHurt = (target, source) => {
  if(source && source.netLocal) return true;
  const h = rootHero(source);
  if(h) return N.owns(h) || (target.nslot === undefined && !target.nid && !isBuilding(target) && !(target.type === 'summon' && rootHero(target)));
  if(target.type === 'summon'){ const o = rootHero(target); if(o) return N.owns(o); }
  if(target.nslot !== undefined) return N.owns(target);
  if(target.nid || isBuilding(target)) return N.host;
  return true;
};
const pend = (u, d) => { (u.netPend || (u.netPend = [])).push([performance.now(), d]); };
const pending = u => { const l = u.netPend; if(!l) return 0; const o = u.nslot !== undefined ? u.netRtt||0 : u.netRtt || N.hostRtt || 0, t = performance.now() - Math.max(260, Math.min(1400, pingBox.ms + o + 170)); while(l.length && l[0][0] < t) l.shift(); let s = 0; for(const p of l) s += p[1]; return s; };
const flash = (target, dmg, source) => { target.hitFlash = 0.18; target.combatTimer = 3.2; addDamageNumber(target, dmg, source); };
/* урон посчитан; если цель считает кто-то другой — отправляем ему и только показываем удар. true = дальше ничего не делать */
N.hurt = (target, dmg, hero, source) => {
  const h = hero && hero.nslot !== undefined ? hero : rootHero(source), slot = h ? h.nslot : -1;
  if(isBuilding(target)){ thitQ.push([slot, target.id, Math.round(dmg)]); flash(target, dmg, source); return true; }
  if(target.nslot !== undefined){
    if(N.owns(target)){ target.netKiller = slot; return false; }
    if(slot >= 0) hitQ.push([slot, target.nslot, Math.round(dmg*10)/10]);
    pend(target, dmg); target.hp = Math.max(1, target.hp - dmg); if(h) h.combatTimer = 3.2; flash(target, dmg, source); return true;
  }
  if(target.type === 'summon'){ const o = rootHero(target); if(o && !N.owns(o)){ if(slot >= 0 && target.sq) shQ.push([slot, o.nslot, target.sq, Math.round(dmg*10)/10]); target.netRtt = o.netRtt; pend(target, dmg); target.hp = Math.max(1, target.hp - dmg); flash(target, dmg, source); return true; } return false; }
  if(target.nid && !N.host){
    if(slot >= 0) crhQ.push([target.nid, slot, Math.round(dmg*10)/10]);
    pend(target, dmg); target.hp = Math.max(1, target.hp - dmg); flash(target, dmg, source); return true;
  }
  return false;
};
const kill0 = killUnit;
killUnit = function(u, src){
  if(!N.on || applying || !u || u.dead) return kill0(u, src);
  const h = rootHero(src);
  if(isBuilding(u)){ if(h && N.owns(h)) thitQ.push([h.nslot, u.id, 6000]); return; }
  if(u.type === 'summon'){ const o = rootHero(u); if(o && !N.owns(o)){ if(h && N.owns(h) && u.sq) shQ.push([h.nslot, o.nslot, u.sq, 1e5]); return; } return kill0(u, src); }
  if(u.nslot !== undefined){
    if(!N.owns(u)){ if(h && N.owns(h)) hitQ.push([h.nslot, u.nslot, 8000]); return; }
    kill0(u, src);
    if(u.dead) emit('dead', {s:u.nslot, by:h && h.team !== u.team ? h.nslot : -1, r:u.respawnTimer});
    return;
  }
  if(u.nid){
    if(!N.host){ if(h && N.owns(h)) crhQ.push([u.nid, h.nslot, 1e6]); return; }
    kill0(u, src); if(u.dead) crdQ.push([u.nid, h ? h.nslot : -1]);
    return;
  }
  return kill0(u, src);
};
const applyKill = (u, hero) => { applying++; try { kill0(u, hero || null); } catch(err) { console.warn('kill', err); u.dead = true; } finally { applying--; } };

/* ---------- ссылки на цели: 1..8 — герои, 10..40 — строения, остальное — номер крипа ---------- */
const codeOf = u => !u ? 0 : u.nslot !== undefined ? u.nslot + 1 : u.sidx !== undefined ? 10 + u.sidx : u.nid ? u.nid : u.type === 'summon' && u.sq && rootHero(u) ? 60100 + rootHero(u).nslot*512 + u.sq%512 : 0;
const refOf = c => c <= 0 ? null : c < 10 ? bySlot[c-1] || null : c < 49 ? structs[c-10] || null : c > 60050 ? units.find(u => u.type === 'summon' && !u.dead && codeOf(u) === c) || null : nidMap.get(c) || null;

/* ---------- события, которые видят все ---------- */
const ev = d => { lastAct = performance.now(); d.t = now() - matchBase; emit('ev', d); };
N.cast = (hero, slot, s, tx, ty) => { if(N.owns(hero) && hero.nslot !== undefined){ ev({k:'sk', s:hero.nslot, i:slot, id:s.id, l:s.level, x:Math.round(hero.x), y:Math.round(hero.y), a:hero.facing, tx:Math.round(tx), ty:Math.round(ty)}); if(hero === playerHero) snapSoon = true; } };
N.towerShot = (tw, target) => ev({k:'tw', id:tw.id, to:codeOf(target), a:tw.facing});
N.rune = (hero, rune) => { if(!N.owns(hero)) return false; ev({k:'rune', s:hero.nslot, x:Math.round(rune.x), y:Math.round(rune.y)}); return true; };
const uc0 = Unit.prototype.updateCombat;
Unit.prototype.updateCombat = function(dt){
  if(!N.on || this.nslot === undefined || !N.owns(this)) return uc0.call(this, dt);
  const cd = this.atkCd, t = this.attackTarget; uc0.call(this, dt);
  if(t && this.atkCd > cd + .02) ev({k:'atk', s:this.nslot, a:Math.round((this.attackAngle||0)*100)/100, to:codeOf(t)});
};
const use0 = useInventoryItem;
useInventoryItem = function(hero, index){
  const it = hero && hero.inventory && hero.inventory[index], id = it && it.id, x = hero && hero.x, y = hero && hero.y, r = use0.apply(this, arguments);
  if(r && N.on && id && N.owns(hero) && hero.nslot !== undefined){ ev({k:'it', s:hero.nslot, id, x:Math.round(x), y:Math.round(y), mx:Math.round(mouse.wx), my:Math.round(mouse.wy)}); snapSoon = true; }
  return r;
};
const buy0 = buyShopItem;
buyShopItem = function(){ const r = buy0.apply(this, arguments); if(r && N.on) snapSoon = true; return r; };

/* событие чужого героя ждёт, пока его картинка дойдёт до того же момента: удар и способность выходят там, где боец стоит на экране */
const WAIT = {atk:1, sk:1, it:1};
function recvEv(d){
  if(!N.on || !d) return; const h = WAIT[d.k] && bySlot[d.s], c = h && !N.owns(h) && h.netC;
  if(c && c.play !== undefined && Number.isFinite(d.t)){ const w = c.play + d.t - performance.now(); if(w > 6 && w < 600){ evQ.push([performance.now() + w, d]); return; } }
  if(h && evQ.some(q => q[1].s === d.s)){ evQ.push([0, d]); return; }                   /* порядок событий одного героя сохраняем */
  onEv(d);
}
function runEv(){ if(!evQ.length) return; const p = performance.now(), hold = new Set(); for(let i = 0; i < evQ.length; i++){ const [at, d] = evQ[i]; if(at > p || hold.has(d.s)){ hold.add(d.s); continue; } evQ.splice(i--, 1); try { onEv(d); } catch(err) { console.warn('ev', err); } } }
function onEv(d){
  if(!N.on || !d) return;
  if(d.k === 'tw'){
    const tw = structs.find(s => s.id === d.id), t = refOf(d.to); if(!tw || tw.dead) return;
    tw.facing = d.a; towerFireBolt({id:tw.id, angle:d.a, team:tw.team}, t);
    if(t && t.nslot !== undefined && N.owns(t)) applyDamage(t, tw.dmg, {team:tw.team, source:tw, type:'tower', attack:true, towerShot:true});
    return;
  }
  if(d.k === 'cc') return onCC(d);
  if(d.k === 'sh') return onSummonHit(d);
  const h = bySlot[d.s]; if(!h || N.owns(h)) return;
  if(d.k === 'atk'){
    if(h.dead) return;
    const t = refOf(d.to); h.facing = h.attackAngle = d.a;
    if(t && !t.dead){
      const base = Object.getPrototypeOf(h).getAttackRange.call(h), rng = base > 220 ? 1e5 : 220, keep = h.stunTimer;
      h.getAttackRange = () => rng; h.attackTarget = t; h.atkCd = 0; h.stunTimer = 0;
      try { uc0.call(h, 0); } catch(err) {} finally { delete h.getAttackRange; h.attackTarget = null; h.stunTimer = keep; }
    }
    if(!h.isAttacking || h.attackAnimProgress > .2){ h.attackAngle = d.a; h.attackAnimProgress = 0; h.isAttacking = true; }
  } else if(d.k === 'sk'){
    const s = h.skills.find(q => q.id === d.id); if(!s) return;
    if(Math.hypot(h.x-d.x, h.y-d.y) < 500){ h.x = d.x; h.y = d.y; } h.facing = d.a; s.level = d.l;
    h.castingSkillLevel = d.l; h.scepterSkillBoost = hasScepter(h) && (d.i === 0 || d.i === 1 || s.def.ult);
    try {
      if(s.def.passive) return;
      s.def.cast(h, d.tx, d.ty, d.l);
      if(window.Hero3D && Hero3D.hasAnim && Hero3D.hasAnim(h.def.id)) startChipCastAnim(h, d.i, s.def, d.tx, d.ty);
      if(h.def.id === 'earthshaker') triggerAftershockPulse(h);
      if(!(h.def.id === 'shadow' && d.i <= 2)) castSkillVisual(h, s, d.tx, d.ty);
      if(playerHero && Math.hypot(h.x-playerHero.x, h.y-playerHero.y) < 1600){ if(s.def.ult) playHeroSfx('ultimate'); else playAbilitySound('cast'); }
    } catch(err) { console.warn('replay', d.id, err); }
    finally { h.castingSkillLevel = 0; h.scepterSkillBoost = false; }
  } else if(d.k === 'it'){
    let i = h.inventory.findIndex(q => q && q.id === d.id);
    if(i < 0){ i = h.inventory.findIndex(q => !q); if(i < 0) i = 5; h.inventory[i] = createInventoryItem(d.id); }
    const it = h.inventory[i]; if(!it) return;
    it.cooldown = 0; if('charges' in it) it.charges = Math.max(1, it.charges||0);
    const mx = mouse.wx, my = mouse.wy; mouse.wx = d.mx; mouse.wy = d.my; h.x = d.x; h.y = d.y;
    try { use0(h, i); } catch(err) { console.warn('item', d.id, err); } finally { mouse.wx = mx; mouse.wy = my; }
  } else if(d.k === 'rune'){
    const i = runes.findIndex(r => Math.hypot(r.x-d.x, r.y-d.y) < 60); if(i < 0) return;
    const r = runes[i]; runes.splice(i, 1);
    h.addBuff({type:r.type, t:r.duration, val:1, name:r.name}); addText(h.x, h.y-65, r.name, r.color, 1.3, 16); fxRing(h.x, h.y, 80, r.color, .55); RuneVisuals.pickup(r.x, r.y, r.color);
  }
}

/* ---------- контроль (стан, замедление, дебаффы): замечаем, что повесили на чужого героя, и сообщаем его хозяину ---------- */
const CC = [['stunTimer'],['silenceTimer'],['slowT','slow'],['attackSlowT','attackSlow'],['windTimer'],['nullifyTimer'],['liftTimer'],['knockbackTimer','knockbackX','knockbackY']];
function watchCC(){
  const active = performance.now() - lastAct < 3500;
  for(const t of bySlot){
    if(!t || N.owns(t)) continue;
    const p = t.netCC || (t.netCC = {b:new WeakSet()}); let out = null;
    for(const [k, ...rest] of CC){
      const v = Number(t[k]) || 0;
      if(active && v > (p[k]||0) + .12){ out = out || {}; out[k] = Math.round(v*100)/100; for(const q of rest) out[q] = Math.round((t[q]||0)*100)/100; }
      p[k] = v;
    }
    let buffs = null;
    for(const b of t.buffs) if(!p.b.has(b)){
      p.b.add(b);
      if(active && !b.net && NEGATIVE_BUFF_TYPES.has(b.type) && !b.source && !b.damage) (buffs = buffs || []).push({type:b.type, val:b.val, t:b.t, x:b.x, y:b.y, radius:b.radius});
    }
    if(!out && !buffs) continue;
    const by = bySlot.find(h => h && N.owns(h) && h.team !== t.team && Math.hypot(h.x-t.x, h.y-t.y) < 2600); if(!by) continue;
    emit('ev', {k:'cc', s:by.nslot, to:t.nslot, c:out, b:buffs});
  }
}
function onCC(d){
  const t = bySlot[d.to]; if(!t || !N.owns(t) || t.dead || t.invulnerable) return;
  if(d.c) for(const [k, ...rest] of CC) if(d.c[k] > 0 && !((t[k]||0) > d.c[k]*.5)){ t[k] = Math.min(d.c[k], 12); for(const q of rest) if(Number.isFinite(d.c[q])) t[q] = d.c[q]; }
  if(Array.isArray(d.b)) for(const b of d.b.slice(0, 6)) if(NEGATIVE_BUFF_TYPES.has(b.type) && (b.type === 'virsudiAttrLoss' || !t.buffs.some(q => q.type === b.type))) t.addBuff({...b, net:true});
}

/* ---------- урон по моим героям и по крипам хоста ---------- */
function onHits(list){
  if(!N.on) return;
  for(const [by, to, d] of list){
    const t = bySlot[to], h = bySlot[by]; if(!t || t.dead || !N.owns(t) || t.invulnerable || t.windTimer > 0) continue;
    let dmg = d; const src = {team:h ? h.team : 1 - t.team, source:h};
    if(t.shieldHp > 0){ const a = Math.min(t.shieldHp, dmg); t.shieldHp -= a; dmg -= a; }
    if(h) t.damageContributors.set(h, (t.damageContributors.get(h)||0) + dmg);
    t._hpBeforeHit = t.hp; t.hp -= dmg; lastFightTime = gameTime; flash(t, dmg, src);
    if(t.hp > 0) gollyOnDamaged(t, dmg, src); grishaOnDamaged(t, h, src, dmg); virsudiOnDamaged(t, h, src);
    if(t.hp <= 0) killUnit(t, h);
  }
}
function onCrh(list){
  if(!N.on || !N.host) return;
  for(const [nid, by, d] of list){
    const u = nidMap.get(nid), h = bySlot[by]; if(!u || u.dead) continue;
    u.hp -= d; u.hitFlash = .18; if(u.type === 'neutral' && h && !u.attackTarget) u.attackTarget = h;
    if(u.hp <= 0) killUnit(u, h);
  }
}
function onKill(d){
  if(!N.on) return;
  const v = bySlot[d.v], k = d.by >= 0 ? bySlot[d.by] : null;
  if(v && !N.owns(v) && !v.dead){ v.damageContributors = new Map(); for(const s of d.as||[]) if(bySlot[s]) v.damageContributors.set(bySlot[s], v.maxHp); v.aegisTimer = 0; applyKill(v, k); v.respawnTimer = d.r; }
  for(const [s, kk, dd, aa] of d.sc||[]){ const h = bySlot[s]; if(h){ h.kills = kk; h.deaths = dd; h.assists = aa; } }
}
function onTowers(list){
  if(!N.on) return;
  for(const [id, hp, max, alive, by] of list){
    const t = structs.find(s => s.id === id); if(!t || t.dead) continue;
    t.maxHp = max;
    if(!alive){ applyKill(t, bySlot[by]); t.hp = 0; continue; }
    if(hp < t.hp - .5) noteStructureAttack(t, null, t.team !== 0); t.hp = hp;
  }
}

/* ---------- мир: крипы, лес, Рошан ---------- */
const worldUnit = u => u.type === 'creep' || u.type === 'neutral';
function indexWorld(){
  for(const u of units) if(worldUnit(u)){
    if(!u.nid){
      if(!N.host) continue;
      do { nextNid = nextNid >= 60000 ? 1000 : nextNid + 1; } while(nidMap.has(nextNid));
      u.nid = nextNid; crnQ.push([u.nid, gT(u.team), u.lane, u.creepKind, waveCount, Math.round(u.x), Math.round(u.y), Math.round(u.maxHp), u.mega?1:0]);
    }
    if(nidMap.get(u.nid) !== u) nidMap.set(u.nid, u);
  }
}
function sendWorld(){
  indexWorld();
  if(crnQ.length) emit('crn', crnQ.splice(0));
  if(crdQ.length) emit('crd', crdQ.splice(0));
  if(crTick++ % 2) return;                                            /* 10 раз в секунду */
  const full = crTick % 20 === 1, out = [];
  for(const u of units){
    if(!u.nid || (u.dead && u.type === 'creep')) continue;
    if(u.type === 'neutral'){ const idle = u.dead || (!u.attackTarget && !u.moveTarget && u.hp >= u.maxHp); if(idle && !full && u.netIdle) continue; u.netIdle = idle; }
    out.push(u.nid, Math.round(u.x), Math.round(u.y), u.dead ? 0 : Math.max(1, Math.round(u.hp/u.maxHp*60000)), codeOf(u.attackTarget));
  }
  const a = new Uint16Array(out.length + 3), t = (now() - matchBase) >>> 0; a[0] = crSeq = (crSeq+1) & 65535; a[1] = t & 65535; a[2] = t >>> 16; a.set(out, 3);
  vol('cr', a.buffer);
  for(const [id, u] of nidMap) if(u.dead && u.type === 'creep') nidMap.delete(id);
}
let matchBase = 0;
function addCreep([nid, team, lane, kind, wave, x, y, maxHp, mega]){
  if(nidMap.has(nid)) return;
  const c = new Creep(gT(team), lane, kind, {x:0, y:0}); applyCreepEvolution(c, creepEvolutionStage(wave));
  c.nid = nid; c.x = x; c.y = y; c.mega = !!mega; c.maxHp = maxHp; c.hp = maxHp; c.netSeen = performance.now();
  units.push(c); nidMap.set(nid, c);
}
/* полный список живых крипов: для вернувшихся игроков и после смены хоста */
function announceWorld(){ indexWorld(); crnQ.length = 0; for(const u of units){ if(u.type === 'creep' && !u.dead) crnQ.push([u.nid, gT(u.team), u.lane, u.creepKind, waveCount, Math.round(u.x), Math.round(u.y), Math.round(u.maxHp), u.mega?1:0]); u.netIdle = false; } }
let askedWorld = 0, crC = {};
function onCr(buf){
  if(!N.on || N.host) return;
  const a = new Uint16Array(buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)), t = a[1] + a[2]*65536, p = performance.now(), off = p - t;
  crOff = off; track(crC, off);
  let miss = false;
  for(let i = 3; i + 4 < a.length; i += 5){
    const u = nidMap.get(a[i]); if(!u){ if(a[i] >= 1000) miss = true; continue; }
    u.netSeen = p; const hp = a[i+3]/60000*u.maxHp;
    if(!a[i+3]){ if(!u.dead) applyKill(u, null); continue; }
    if(u.dead){ if(u.type !== 'neutral') continue; u.dead = false; u.netBuf = null; u.x = a[i+1]; u.y = a[i+2]; if(u.isRoshan){ killStreakBanner = {text:'РОШАН ВОЗВРАТИЛСЯ', color:'#ffb347', t:3.2, scale:1.1}; RoshanVisuals.spawn(u.x, u.y); RoshanVisuals.resetBorn(u); } }
    u.hp = Math.max(1, hp - pending(u)); u.netTo = a[i+4];
    push(u, t, a[i+1], a[i+2], 0);
  }
  if(miss && p - askedWorld > 1500){ askedWorld = p; emit('world?', 1); }
}
function push(u, t, x, y, a){ const b = u.netBuf || (u.netBuf = []); if(b.length && t <= b[b.length-1].t) return; b.push({t, x, y, a}); if(b.length > 24) b.splice(0, b.length - 24); }
/* позиция из буфера на момент t; после последней точки — короткое продление, чтобы потерянный пакет не был заметен */
const OUT = {x:0, y:0, a:0, jump:false, ext:false};
function sample(b, t){
  let i = b.length - 1; while(i > 0 && b[i].t > t) i--;
  const p = b[i], q = b[i+1]; OUT.jump = false; OUT.ext = !q && t > p.t;
  if(!q){ const o = b[i-1]; let k = 0; if(o && p.t > o.t && Math.hypot(p.x-o.x, p.y-o.y) < 120) k = Math.min(Math.max(0, t-p.t), 160)/(p.t-o.t); OUT.x = p.x + (o ? (p.x-o.x)*k : 0); OUT.y = p.y + (o ? (p.y-o.y)*k : 0); OUT.a = p.a; return OUT; }
  if(Math.hypot(q.x-p.x, q.y-p.y) > Math.max(260, (q.t-p.t)*1.6)){ OUT.x = q.x; OUT.y = q.y; OUT.a = q.a; OUT.jump = true; return OUT; }
  const k = Math.max(0, Math.min(1, (t-p.t)/(q.t-p.t||1))); let da = q.a - p.a; da -= Math.round(da/6.2831853)*6.2831853;
  OUT.x = p.x + (q.x-p.x)*k; OUT.y = p.y + (q.y-p.y)*k; OUT.a = p.a + da*k; return OUT;
}
function walk(u, ox, oy, dt, face){
  const moved = Math.hypot(u.x-ox, u.y-oy), sp = dt > 0 ? moved/dt : 0;
  if(sp > 25) u.netMove = .16; else u.netMove = Math.max(0, (u.netMove||0) - dt);
  u.moving = u.netMove > 0 && !(u.stunTimer > 0);
  if(!u.moving){ u.footstepTimer = 0; return; }
  const s = Math.max(28, u.getSpeed()); u.walkPhase += Math.min(sp, s*1.6)/(s*.62)*dt;
  if(face && sp > 25){ const a = Math.atan2(u.y-oy, u.x-ox); let d = a - u.facing; d -= Math.round(d/6.2831853)*6.2831853; u.facing += d*Math.min(1, dt*12); }
  u.footstepTimer -= dt;
  if(u.footstepTimer <= 0){ u.footstepTimer = clamp(46/(s*.62), .14, .42); if(u.type === 'hero') spawnFootstepDust(u.x, u.y + u.radius*.55, u.footstepColor || 'rgba(196,182,140,0.55)'); }
}
/* после паузы в пакетах боец не прыгает на новое место, а быстро и плавно догоняет его */
function glide(u, o, dt){
  if(o.jump){ u.gx = u.gy = 0; u.gl = 0; u.lx = o.x; u.ly = o.y; return o; }
  if(u.gl && !o.ext && u.lx !== undefined){ const ex = u.lx - o.x, ey = u.ly - o.y, e = Math.hypot(ex, ey); if(e > 2 && e < 420){ u.gx = ex; u.gy = ey; } }
  u.gl = o.ext ? 1 : 0; if(u.gx || u.gy){ const k = Math.exp(-dt*13); u.gx *= k; u.gy *= k; if(Math.abs(u.gx) + Math.abs(u.gy) < .4) u.gx = u.gy = 0; o.x += u.gx; o.y += u.gy; } u.lx = o.x; u.ly = o.y; return o;
}
let crFrame = -1, crNow = 0; const crPlay = () => { if(crFrame !== lastLoop){ crFrame = lastLoop; crNow = playAt(crC, CB); } return crNow; };
/* ---------- призванные существа и копии: считает хозяин, у остальных они стоят там же, с тем же здоровьем ---------- */
let sumSeq = 0, sumEmpty = 0, sumTick = 0; const SUM = new Map();
function sendSummons(){
  if(sumTick++ % 2) return; const own = [], rows = []; for(const h of bySlot) if(h && N.owns(h)) own.push(h.nslot); if(!own.length) return;
  for(const u of units){ if(u.type !== 'summon' || u.dead) continue; const o = rootHero(u); if(!o || !N.owns(o)) continue; if(!u.sq) u.sq = sumSeq = sumSeq%60000 + 1; rows.push([o.nslot, u.sq, String(u.summonKind), Math.round(u.x), Math.round(u.y), Math.round(u.hp), Math.round(u.maxHp), Math.round((u.facing||0)*100)/100, codeOf(u.attackTarget), Math.round((Number.isFinite(u.life)?u.life:9)*10)/10, u.cloneIndex === undefined ? -1 : u.cloneIndex]); if(rows.length >= 60) break; }
  if(!rows.length && sumEmpty >= 4) return; sumEmpty = rows.length ? 0 : sumEmpty + 1; vol('su', {t:now() - matchBase, o:own, r:rows});
}
function onSummons(d){
  if(!N.on || !d || !Array.isArray(d.r) || !Array.isArray(d.o)) return; const p = performance.now(), seen = new Set();
  for(const [slot, sq, kind, x, y, hp, mhp, a, to, life, ci] of d.r){
    const h = bySlot[slot]; if(!h || N.owns(h)) continue; const key = slot + ':' + sq; seen.add(key); let e = SUM.get(key); if(!e) SUM.set(key, e = {born:p, u:null}); e.at = p;
    if(!e.u || !units.includes(e.u)){
      let best = null, bd = 1e9; for(const u of units){ if(u.type !== 'summon' || u.dead || u.sq || u.summonKind !== kind || rootHero(u) !== h) continue; if(ci >= 0 && u.cloneIndex !== undefined && u.cloneIndex !== ci) continue; const q = Math.hypot(u.x-x, u.y-y); if(q < bd){ bd = q; best = u; } }
      if(!best && p - e.born > 900 && !h.dead){ const il = /illusion|Copy|psih/i.test(kind); best = new TimedSummon(h, x, y, {kind, life, hp:mhp, radius:il?h.radius:22, speed:il?h.getSpeed():200, copyDef:il?h.def:null, isIllusion:kind==='illusion'}); units.push(best); }
      if(!best) continue; e.u = best; best.sq = sq; best.netBuf = null; best.lx = undefined;
    }
    const u = e.u; u.netAt = p; u.maxHp = mhp; u.netRtt = h.netRtt; u.hp = Math.max(1, hp - pending(u)); u.netTo = to; if(Number.isFinite(u.life)) u.life = life + .6; push(u, d.t, x, y, a);
  }
  for(const [key, e] of SUM){ if(!d.o.includes(+key.split(':')[0]) || seen.has(key)) continue; SUM.delete(key); if(e.u && !e.u.dead) endSummon(e.u); }
}
const endSummon = u => { applying++; try { u.hp = 0; kill0(u, null); } catch(err) {} finally { applying--; } u.dead = true; };
N.summon = (u, dt) => {
  if(u.dead) return; const h = rootHero(u); if(!h || N.owns(h)) return; if(!u.netBorn) u.netBorn = performance.now();
  if(!u.sq){ if(performance.now() - u.netBorn > 2500) endSummon(u); return; } if(performance.now() - (u.netAt||0) > 3500){ endSummon(u); return; }
  if(u.netBuf && u.netBuf.length && h.netC && h.netC.play !== undefined){ const o = glide(u, sample(u.netBuf, performance.now() - h.netC.play - 50), dt); u.x = o.x; u.y = o.y; const t = refOf(u.netTo); u.attackTarget = t && !t.dead ? t : null; u.moveTarget = null; if(!u.attackTarget) u.facing = o.a; }
};
function onSummonHit(d){ if(!Array.isArray(d.l)) return; for(const [q, dmg] of d.l){ const u = units.find(v => v.type === 'summon' && !v.dead && v.sq === q), o = u && rootHero(u); if(!o || !N.owns(o) || u.invulnerable) continue; const src = bySlot[d.s]; u.hp -= dmg * (u.damageTakenMultiplier > 0 && dmg < 9e4 ? 1 : 1); flash(u, Math.min(dmg, u.maxHp), {team:src ? src.team : 1 - u.team, source:src}); if(u.hp <= 0) kill0(u, src || null); } }
function sendSummonHits(){ if(!shQ.length) return; const m = new Map(); for(const [s, to, q, d] of shQ.splice(0)){ const k = s + ':' + to; if(!m.has(k)) m.set(k, {k:'sh', s, to, l:[]}); m.get(k).l.push([q, d]); } for(const d of m.values()) emit('ev', d); }
N.puppet = (u, dt) => {
  if(u.type === 'creep' && performance.now() - u.netSeen > 2500 && !document.hidden){ u.dead = true; u.hp = 0; nidMap.delete(u.nid); return; }
  u.tickTimers(dt); tickYosypEffects(u, dt);
  const ox = u.x, oy = u.y;
  if(u.netBuf && u.netBuf.length && crOff !== null){ const o = glide(u, sample(u.netBuf, crPlay()), dt); u.x = o.x; u.y = o.y; }
  walk(u, ox, oy, dt, true);
  const t = refOf(u.netTo); u.attackTarget = t && !t.dead ? t : null;
  if(u.attackTarget) u.updateCombat(dt);                              /* удар виден; урон пройдёт только по моему герою */
};

/* ---------- герои ---------- */
const PRIM_SKIP = new Set(['x','y','facing','hp','nslot','dead','team','isPlayer','isOnlineRemote','isOnlineBot','netKiller','netTo','netMove','atkCd','stunTimer','slowT','silenceTimer','liftTimer','knockbackTimer','windTimer','isAttacking','attackAnimProgress','moving','walkPhase','netNick','respawnTimer','kills','deaths','assists','type','radius','owner']);
const BASE = ['level','xp','dmg','armor','speed','atkRange','atkTime','hpRegen','mpRegen','spellAmp','skinId','shadowSouls','bkbActive','timurPillow','aegisTimer','shieldHp','shieldT','bikeTimer','bikeShieldTimer','olexHeat','olexOverheat','ultimateSoulBonus','illusionDamageBonus','illusionLifeBonus','ultimateIllusions','auraDamageBonus'];
let snapSoon = true;
function snapOf(h){
  const p = {}; for(const k in h){ const v = h[k]; if(!PRIM_SKIP.has(k) && k[0] !== '_' && (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'boolean' || (typeof v === 'string' && v.length < 40))) p[k] = typeof v === 'number' ? Math.round(v*1000)/1000 : v; }
  return {s:h.nslot, id:h.def.id, hp:Math.round(h.hp), p, t:h.talents, orbs:h.orbs, sh:h.shardSkill ? 1 : 0,
    inv:h.inventory.map(i => i && {id:i.id, c:Math.round((i.cooldown||0)*10)/10, a:Math.round((i.activeTimer||0)*10)/10, n:i.charges}),
    sk:h.skills.map(s => [s.id, s.level, Math.round((s.cd||0)*10)/10, s.free?1:0]),
    b:h.buffs.slice(0, 24).map(b => ({type:b.type, id:b.id, val:b.val, t:Math.round((b.t||0)*10)/10, multiplier:b.multiplier, spellMult:b.spellMult, rangeBonus:b.rangeBonus, x:b.x, y:b.y, radius:b.radius, isOrb:b.isOrb, name:b.name}))};
}
const sigOf = d => JSON.stringify([d.p.level, d.p.maxHp, d.p.dmg, d.p.skinId, d.p.shadowSouls, d.inv.map(i => i && [i.id, i.n, i.a > 0, i.c > 0]), d.sk.map(s => [s[1], s[2] > 0]), d.b.map(b => b.type), d.orbs]);
function sendSnaps(){
  const t = performance.now();
  for(const h of bySlot){
    if(!h || !N.owns(h)) continue;
    if(t < (h.netSnapAt||0) && !(snapSoon && h === playerHero)) continue;
    const d = snapOf(h), sig = sigOf(d); h.netSnapAt = t + (h === playerHero ? 400 : 900);
    if(sig === h.netSig && t - (h.netSnapFull||0) < 4000) continue;
    h.netSig = sig; h.netSnapFull = t; emit('snap', d);
  }
  snapSoon = false;
}
function readInv(h, d){ h.inventory = Array.from({length:6}, (_, i) => { const q = d.inv && d.inv[i]; if(!q) return null; const old = h.inventory[i], it = old && old.id === q.id ? old : createInventoryItem(q.id); if(!it) return null; it.cooldown = q.c||0; it.activeTimer = q.a||0; if(q.n !== undefined) it.charges = q.n; return it; }); }
function onSnap(d, mine){
  const h = bySlot[d && d.s]; if(!N.on || !h || (N.owns(h) && !mine) || d.id !== h.def.id) return;
  const p = d.p || {}; for(const k of mine ? Object.keys(p) : BASE) if(p[k] !== undefined) h[k] = p[k];
  readInv(h, d); if(Array.isArray(d.t)) h.talents = d.t.slice(); if(d.orbs) h.orbs = d.orbs.slice();
  for(const [id, level, cd, free] of d.sk||[]){ const s = h.skills.find(q => q.id === id); if(s){ s.level = level; s.cd = cd; if(free) s.free = true; } else if(d.sh && !h.shardSkill && level > 0) { try { grantShardSkill(h); } catch(err) {} } }
  const keep = h.buffs.filter(b => b.source && N.owns(b.source));          /* мой яд на нём продолжает тикать у меня */
  h.buffs = (d.b||[]).map(b => ({...b, net:true})).concat(keep);
}
function revive(h, x, y){ h.respawnTimer = 0; h.onlineRespawnOk = true; try { h.update(0); } catch(err) { h.dead = false; } finally { h.onlineRespawnOk = false; } h.dead = false; if(x !== undefined){ h.x = x; h.y = y; } h.netBuf = null; }
function readRow(h, r, force){
  const [, x, y, a, hp, mhp, mp, mmp, gold, fl, resp, t] = r, p = performance.now(), off = p - t;
  if(h.netOff === undefined || Math.abs(off - h.netOff) > 1500) h.netBuf = null; if(h.netOff === undefined || !h.netC) h.netC = {}; h.netOff = off; track(h.netC, off);
  push(h, t, x, y, a);
  h.maxHp = mhp; h.mp = mp; h.maxMp = mmp; h.coins = gold;
  if(fl & 1){ if(h.dead) revive(h, x, y); h.hp = Math.max(1, Math.min(mhp, hp - pending(h))); }
  else { h.hp = 0; if(force) h.dead = true; h.respawnTimer = resp; }
  if(force){ h.x = x; h.y = y; h.hp = fl & 1 ? hp : 0; h.netBuf = null; h.netOff = undefined; h.netC = undefined; }
  h.invisible = !!(fl & 4); h.undetectable = !!(fl & 8); h.invulnerable = !!(fl & 16);
}
function moveRemotes(dt){
  const p = performance.now();
  for(const h of bySlot){
    if(!h || N.owns(h) || h.dead || !h.netBuf || !h.netBuf.length) continue;
    const ox = h.netX ?? h.x, oy = h.netY ?? h.y, o = glide(h, sample(h.netBuf, playAt(h.netC, HB)), dt);
    h.x = o.x; h.y = o.y; if(!h.isAttacking) h.facing = o.a;
    walk(h, o.jump ? h.x : ox, o.jump ? h.y : oy, dt, false); virsudiBubbleTick(h, dt); h.netX = h.x; h.netY = h.y;
  }
}
const r1 = v => Math.round(v*10)/10;
function sendState(){
  const h = [];
  for(const u of bySlot) if(u && N.owns(u)) h.push([u.nslot, r1(u.x), r1(u.y), Math.round((u.facing||0)*100)/100, r1(Math.max(0,u.hp)), Math.round(u.maxHp), Math.round(u.mp||0), Math.round(u.maxMp||0), Math.round(u.coins||0),
    (u.dead?0:1)|(u.moving?2:0)|(u.invisible?4:0)|(u.undetectable?8:0)|(u.invulnerable?16:0), u.dead ? r1(u.respawnTimer||0) : 0]);
  if(hitQ.length) emit('hits', hitQ.splice(0));
  if(thitQ.length) emit('thits', thitQ.splice(0));
  if(crhQ.length) emit('crh', crhQ.splice(0));
  if(h.length) vol('st', {t:now() - matchBase, h});
  sendSummonHits(); sendSummons();
}

/* ---------- часы матча: к времени сервера прибавляем дорогу пакета, поэтому у всех они идут одинаково ---------- */
let clk = 0, clkOk = false;
function clock(ms){ const c = ms + Math.min(400, pingBox.ms/2) - performance.now(); if(!clkOk || Math.abs(c - clk) > 1200){ clk = c; clkOk = true; } else clk += (c - clk)*.06; matchMs = ms; matchAt = performance.now(); }
function syncClock(dt){
  if(!going){ prematchTime = PREMATCH_SECONDS; return; }
  const E = (performance.now() + clk)/1000;
  if(E < PREMATCH_SECONDS){ if(Math.abs(prematchTime - (PREMATCH_SECONDS-E)) > .3) prematchTime = PREMATCH_SECONDS-E; return; }
  prematchTime = 0; const want = E - PREMATCH_SECONDS, diff = want - gameTime;
  if(Math.abs(diff) > 3){ gameTime = want; waveCount = want < 8 ? 0 : 1 + Math.floor((want-8)/WAVE_INTERVAL); waveTimer = want < 8 ? 8-want : WAVE_INTERVAL - (want-8)%WAVE_INTERVAL; }
  else if(Math.abs(diff) > .03){ const s = clamp(diff*.1, -dt*.5, dt*.5); gameTime += s; waveTimer -= s; }
}

/* ---------- состав матча ---------- */
function bindRoster(list, hostId){
  N.hostId = hostId; const wasHost = N.host; N.host = hostId === me;
  for(const m of list){
    const h = bySlot[m.slot]; if(!h) continue;
    const ai = (m.bot || m.away) && m.id !== me, was = !!h.isOnlineBot;
    h.netNick = m.bot ? 'Бот' : (m.nick || 'Игрок') + (m.away ? ' (бот)' : ''); h.netAway = !!m.away;
    h.isOnlineRemote = m.id !== me; h.isOnlineBot = ai && N.host;
    if(was !== h.isOnlineBot){ h.netBuf = null; h.netOff = undefined; h.netC = undefined; h.netX = h.netY = undefined; h.attackTarget = null; h.moveTarget = null; h.netSig = ''; }
  }
  if(N.host && !wasHost){                                              /* подхватываем мир: крипы продолжают с того же места */
    for(const u of units) if(u.nid){
      nidMap.set(u.nid, u); nextNid = Math.max(nextNid, u.nid >= 1000 ? u.nid : 0); u.netBuf = null; u.attackTarget = null;
      if(u.type === 'creep'){ let b = 0, bd = 1e9; u.path.forEach((p, i) => { const d = Math.hypot(p.x-u.x, p.y-u.y); if(d < bd){ bd = d; b = i; } }); u.wpIdx = clamp(b + (bd < 400 ? u.dir : 0), 0, u.path.length-1); }
      if(u.type === 'neutral' && u.dead && !(u.respawnTimer > 0)) u.respawnTimer = 20;
    }
    crnQ.length = crdQ.length = 0; announceWorld();
  } else if(!N.host && wasHost){ crOff = null; crC = {}; for(const u of units) if(u.nid){ u.netSeen = performance.now(); u.netBuf = null; } crnQ.length = crdQ.length = 0; }
}
function begin(d){
  const fail = text => { const st = document.getElementById('match-status'), mp = document.getElementById('mode-picker'); if(mp) mp.hidden = false; if(st) st.textContent = 'Не удалось запустить матч: ' + text; };
  const local = d && Array.isArray(d.roster) && d.roster.find(m => m.id === d.id); if(!local) return fail('ваш герой не найден в составе.');
  const idx = m => HERO_DEFS.findIndex(h => h.id === m.heroId), sort = (a, b) => a.slot - b.slot;
  const own = d.roster.filter(m => m.team === local.team && m !== local).sort(sort), foe = d.roster.filter(m => m.team !== local.team).sort(sort), fb = idx(local);
  if(d.roster.some(m => idx(m) < 0)) return fail('сервер прислал неизвестного героя.');
  const pk = m => m ? idx(m) : fb;
  try {
    N.on = false; me = d.id; myTeam = local.team;
    gameMode = d.settings && GAME_MODES[d.settings.ruleset] ? d.settings.ruleset : 'turbo'; rankedOnlineMatch = !!(d.settings && d.settings.ranked);
    if(typeof shopCloseAll === 'function') shopCloseAll();
    startGame(fb, [pk(foe[0]), pk(own[0]), pk(own[1]), pk(foe[1]), pk(foe[2]), pk(own[2]), pk(foe[3])]);
    orientOnlineMapForTeam(local.team);
    /* порядок героев в startGame: я, 3 союзника, 4 врага */
    const seat = [local, own[0], own[1], own[2], foe[0], foe[1], foe[2], foe[3]], all = heroes.slice(); bySlot = [];
    seat.forEach((m, i) => { const h = all[i]; if(!m){ h.netDrop = true; return; } h.nslot = m.slot; h.isPlayer = m === local; h.assignedLane = [0,2,1][m.slot % 4] ?? 0; bySlot[m.slot] = h; });
    heroes = heroes.filter(h => !h.netDrop); units = units.filter(u => !u.netDrop); playerHero = all[0];
    nidMap.clear(); structs.length = 0; for(const q of [hitQ, thitQ, crhQ, crnQ, crdQ]) q.length = 0;
    for(const u of units){ if(isBuilding(u)) structs.push(u); else if(u.nid) nidMap.set(u.nid, u); }
    structs.sort((a, b) => a.id < b.id ? -1 : 1).forEach((u, i) => { u.sidx = i; });
    N.seed = d.seed|0; N.on = true; N.host = d.hostId === me; onlineMatchActive = true; crOff = null; crTick = 0; nextNid = 1000; matchBase = now(); snapSoon = true; lastAct = 0;
    const s = d.state; going = s.m > 0; clkOk = false; clock(s.m); evQ.length = shQ.length = 0; SUM.clear(); crC = {};
    bindRoster(d.roster, d.hostId);
    for(const p of s.players){ const h = bySlot[p.slot]; if(!h) continue; h.x = p.x; h.y = p.y; h.moveTarget = null; h.kills = p.k; h.deaths = p.d; h.assists = p.a; if(d.resume && p.snap) onSnap(p.snap, true); if(d.resume && p.row) readRow(h, p.row, true); if(d.resume && !p.alive){ h.dead = true; h.hp = 0; h.respawnTimer = Math.max(3, h.respawnTimer||0); } h.isPlayer = h === playerHero; }
    for(const [id, hp, max, alive] of s.towers){ const t = structs.find(u => u.id === id); if(!t) continue; t.maxHp = max; t.hp = hp; if(!alive) quietFall(t); }
    cam.x = playerHero.x; cam.y = playerHero.y; syncClock(0);
    document.getElementById('mode-picker')?.setAttribute('hidden', ''); document.activeElement && document.activeElement.blur && document.activeElement.blur(); canvas.focus();
    emit('ready', 1); if(!N.host) emit('world?', 1);
    if(d.resume) addText(playerHero.x, playerHero.y-120, 'ВЫ ВЕРНУЛИСЬ В МАТЧ', '#8dffb0', 2.5, 22);
  } catch(err) { console.error('match begin', err); N.on = false; onlineMatchActive = false; gameState = 'menu'; menuStage = 'home'; fail(err.message || 'ошибка'); }
}
/* строение, упавшее до моего возвращения: тот же учёт, но без наград и шума */
function quietFall(t){ const t0 = texts.length; applyKill(t, null); texts.length = Math.min(texts.length, t0); }

function leave(){
  if(!N.on && !onlineMatchActive) return;
  N.on = false; N.host = true; onlineMatchActive = false; bySlot = []; nidMap.clear(); going = false;
  emit('match:leave'); window.dispatchEvent(new Event('net:left'));
}

/* ---------- сокет ---------- */
window.__netInfo = () => ({on:N.on, host:N.host, ping:pingBox.ms, connected:!!(sock && sock.connected)});
window.__netDebug = {onEv, bySlot:() => bySlot, nid:nidMap, structs};
function attach(s){
  if(!s || s === sock) return; sock = s;
  const on = (ev, fn) => s.on(ev, function(){ if(!PERFD.on) return fn.apply(this, arguments); pB('s_net'); try { return fn.apply(this, arguments); } finally { pX(); } });
  on('match:begin', begin);
  on('go', d => { going = true; clkOk = false; clock(d.m||0); });
  on('st', d => { if(!N.on) return; if(d.m > 0){ going = true; clock(d.m); } if(d.q) for(const [s, r] of d.q){ if(s < 0) N.hostRtt = r; else if(bySlot[s]) bySlot[s].netRtt = r; } for(const r of d.h){ const h = bySlot[r[0]]; if(h && !N.owns(h)) readRow(h, r); } });
  on('snap', d => onSnap(d)); on('hits', onHits); on('crh', onCrh); on('kill', onKill); on('tw', onTowers); on('ev', recvEv); on('su', onSummons); on('cr', onCr);
  on('crn', l => { if(N.on && !N.host) l.forEach(addCreep); });
  on('crd', l => { if(N.on && !N.host) for(const [nid, by] of l){ const u = nidMap.get(nid); if(u && !u.dead) applyKill(u, by >= 0 ? bySlot[by] : null); if(nid >= 1000) nidMap.delete(nid); } });
  on('world?', () => { if(N.on && N.host) announceWorld(); });
  on('roster', d => { if(N.on) bindRoster(d.roster, d.hostId); });
  on('note', d => { if(N.on && d){ killStreakBanner = {text:String(d.text).toUpperCase(), color:'#ffd568', t:2.6, scale:.8}; } });
  on('over', d => { if(!N.on) return; winner = gT(d.winner); gameState = 'over'; });
  on('ward:placed', d => { if(N.on) wardNetAdd(d); }); on('ward:expired', d => { if(N.on) wardNetRemove(d); });
  /* связь пропала и вернулась, страница жива: продолжаем тем же героем, а если за нас играл бот — берём состояние, которое он оставил */
  window.addEventListener('net:resumed', e => {
    const r = e.detail; if(!N.on || !r || !r.ok || !r.state) return;
    going = r.state.m > 0; clkOk = false; clock(r.state.m); evQ.length = 0; crOff = null; hitQ.length = thitQ.length = crhQ.length = 0;
    for(const p of r.state.players){ const h = bySlot[p.slot]; if(!h) continue; if((r.away || h !== playerHero) && p.snap) onSnap(p.snap, true); if((r.away || h !== playerHero) && p.row) readRow(h, p.row, true); h.isPlayer = h === playerHero; }
    for(const [id, hp, max, alive] of r.state.towers){ const t = structs.find(u => u.id === id); if(t && !t.dead){ t.maxHp = max; t.hp = hp; if(!alive) quietFall(t); } }
    if(r.away){ cam.x = playerHero.x; cam.y = playerHero.y; } snapSoon = true; emit('world?', 1);
  });
}
window.__shadowOnlineWard = {
  ready:() => !!(sock && sock.connected && N.on),
  buy:(have, cb) => { sendState(); sock.timeout(4000).emit('ward:buy', {have}, (err, res) => cb(err ? {ok:false, reason:'offline'} : res)); },
  discard:() => emit('ward:discard'),
  place:(x, y, rid, cb) => sock.timeout(4000).emit('ward:place', {x, y, rid}, (err, res) => cb(err ? {ok:false, reason:'offline'} : res))
};

/* ---------- такт ---------- */
const upd0 = update;
update = function(dt){
  lastLoop = performance.now();
  if(!N.on) return upd0.apply(this, arguments);
  syncClock(dt); runEv(); upd0.apply(this, arguments);
  if(N.on){ pB('s_net'); try { moveRemotes(dt); watchCC(); } finally { pX(); } }
};
let pingAt = 0;
function beat(){
  attach(window.__shadowOnlineSocket);
  const t = performance.now();
  if(N.on && gameState === 'menu') leave();
  /* вкладка свёрнута: кадры не рисуются, но матч должен идти (у хоста — для всех) */
  if(N.on && gameState === 'playing' && lastLoop && t - lastLoop > 180){ let d = Math.min(1, (t - lastLoop)/1000); while(d > .001){ const s = Math.min(1/30, d); d -= s; update(s); } lastLoop = performance.now(); }
  if(N.on && gameState === 'playing' && t - lastSend > SEND - 8){ lastSend = t; pB('s_net'); try { sendState(); sendSnaps(); if(N.host) sendWorld(); } finally { pX(); } }
  if(sock && sock.connected && t - pingAt > (pingBox.n < 6 ? 500 : 2500)){ pingAt = t; const t0 = performance.now(); sock.emit('ping:t', () => { const ms = Math.round(performance.now() - t0); pingBox.n++; pingBox.ms = pingBox.ms ? Math.round(pingBox.ms*.7 + Math.min(ms, pingBox.ms*3 + 60)*.3) : ms; if(N.on) emit('rtt', pingBox.ms); }); }
  const entry = onlineEntryElement;
  if(entry){ const v = gameState==='menu' && menuStage==='home' && !menuWide() && !settingsOpen && !storeOpen && !changelogOpen; if(entry.hidden === v){ entry.hidden = !v; entry.style.display = v ? 'block' : 'none'; } }
}
/* таймер в воркере: браузер не замедляет его в фоне, как обычный setInterval */
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),' + SEND + ')'], {type:'text/javascript'}))); w.onmessage = beat; w.onerror = () => setInterval(beat, SEND); }
catch(err) { setInterval(beat, SEND); }
document.addEventListener('visibilitychange', () => { if(N.on) emit('hidden', document.hidden); });

/* значок связи в углу */
const hud = document.createElement('div'); hud.id = 'net-hud'; hud.style.cssText = 'position:fixed;left:10px;top:50%;z-index:30;font:600 12px Segoe UI,Arial;color:#cfe;background:rgba(8,6,12,.62);padding:4px 8px;border-radius:6px;pointer-events:none;display:none'; document.body.appendChild(hud);
setInterval(() => {
  const s = N.on && gameState === 'playing'; hud.style.display = s ? 'block' : 'none'; if(!s) return;
  const c = sock && sock.connected, ms = pingBox.ms; hud.textContent = c ? 'ПИНГ ' + (ms || '…') : 'НЕТ СВЯЗИ — ПЕРЕПОДКЛЮЧАЕМСЯ'; hud.style.color = !c ? '#ff7a6a' : ms > 180 ? '#ffb35a' : '#9fe8b4'; hud.style.fontSize = c ? '12px' : '16px';
}, 700);
})();
