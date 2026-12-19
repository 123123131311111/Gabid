/* DotaSense 0.11.0 — связка игры с GPU-моделями: какие юниты видны и в какой позе они сейчас. */
(function(){
'use strict';
const W3 = window.World3D = {get on(){ return !!(window.GLModels && GLModels.ok && !W3.off); }, off:false, frame:0};
const REC = new WeakMap();
function pose3D(u){
  let def = null, radius = u.radius, anim = null, fa = u.facing||0;
  if(u.isAttacking && u.attackTarget && u.attackTarget.alive) fa = Math.atan2(u.attackTarget.y-u.y, u.attackTarget.x-u.x);
  const hd = heroLikeDef(u);
  const std = () => { if(u.isAttacking) return {kind:'attack', p:Math.min(1,u.attackAnimProgress||0)}; return u.moving ? {kind:'walk', p:(u.walkPhase||0)%1} : null; };
  if(hd && Hero3D.has(hd.id)){
    def = hd;
    if(u.skinId && u.skinId !== hd.skinId && (SKIN_BY_ID[baseSkin(u.skinId)] || String(u.skinId).indexOf('+')>=0)){
      if(!u._skinDefCache || u._skinDefCache.skinId !== u.skinId) u._skinDefCache = {...hd, skinId:u.skinId}; def = u._skinDefCache; }
    if(u.castAnim){ const cp = (gameTime-u.castAnim.t0)/u.castAnim.dur; if(cp>=0 && cp<1){ anim = {kind:'cast', slot:u.castAnim.slot, p:cp}; fa = u.castAnim.facing; } else u.castAnim = null; }
    if(!anim) anim = std(); if(u.bikeTimer>0 && hd.id==='mo3gi') anim = null;
  } else if((u.type==='creep'||u.type==='neutral') && !u.isRoshan){ def = creepMonsterDef(u); anim = std(); }
  else if(u.isRoshan){ radius = u.radius; def = u._rdef || (u._rdef = {id:'mon_roshan', skinId:'t2', color:'#c96a3a', color2:'#ffb070'}); anim = std(); }
  else if(u.type==='summon'){
    const t = 't'+(u.team===1?1:0);
    if(u.summonKind==='vaspCopy' && u.copyDef) { def = u.copyDef; anim = std(); }
    else if(u.summonKind==='vyDog'){ def = u._d3||(u._d3={id:'vy_dog',skinId:t,color:'#8a2a1e'}); radius *= 1.15; anim = std(); }
    else if(u.summonKind==='senseRobot'){ def = u._d3||(u._d3={id:'sense_robot',skinId:t,color:'#ffb347'}); radius *= 1.2; anim = std(); }
    else if(u.summonKind==='mo3giDrone'){ const br = !!(u.owner && u.owner.def && u.owner.def.id==='mo3gi' && baseSkin(u.owner.skinId)==='mo3giArcana'); def = u._d3||(u._d3={id:br?'mon_drone_brain':'mon_drone',skinId:t,color:'#ffffff'}); }
    else if(u.summonKind==='steelCopy' && u.copyDef){ def = u.copyDef; anim = std(); }
    else if(u.summonKind==='electricRemnant' && u.owner && u.owner.def){ def = u.owner.def; radius = 24; fa = u._fa===undefined?(u._fa = u.owner.facing||0):u._fa; }
    else if(u.summonKind==='iceGolem') def = u._d3||(u._d3={id:'mon_icegolem',skinId:t,color:'#8eeaff'});
    else if(u.summonKind==='healingWard') def = u._d3||(u._d3={id:'mon_healward',skinId:t,color:'#59f08c'});
  }
  return def && Hero3D.has(def.id) ? {def,radius,fa,anim} : null;
}
const shown = u => !(u.dead || (u.invisible && u !== playerHero) || u.ballState || (u.team !== 0 && !isVisibleToPlayer(u) && !u.arcMotion));
let cost = 0;                     /* сколько мс занимает перерисовка моделей; на слабой видеокарте позы обновляем через кадр-два, движение остаётся плавным */
W3.prepass = function(list){
  if(window.Cam3D && Cam3D.ground) return;
  W3.frame++;
  const every = cost > 16 ? 3 : cost > 7 ? 2 : 1;
  if(every > 1 && W3.frame % every && W3.scale === appliedRenderScale && !list.some(u => shown(u) && u.type !== 'tower' && (REC.get(u)||0).fn !== GLModels.frame && pose3D(u))) return;
  const t0 = performance.now(); W3.scale = appliedRenderScale;
  GLModels.begin(appliedRenderScale);
  for(const u of list){
    if(u.dead || (u.invisible && u !== playerHero) || u.ballState) continue;
    if(u.team !== 0 && !isVisibleToPlayer(u) && !u.arcMotion) continue;
    const p = pose3D(u); if(!p) continue;
    const r = GLModels.request(u, p.def, p.radius, p.fa, gameTime, p.anim, u.hitFlash>0 ? Math.min(.5,u.hitFlash*2.6) : 0);
    if(r) REC.set(u, r);
  }
  GLModels.commit(GFX.shadows && perfLevel < 3);
  cost += (performance.now() - t0 - cost)*.1; W3.cost = cost;
};
W3.shown = shown; W3.unit = u => { if(window.Cam3D && Cam3D.ground) return Cam3D.NO; const r = REC.get(u); return r && r.canvas && r.fn === GLModels.frame ? r : null; };
W3.pose = pose3D;
})();
