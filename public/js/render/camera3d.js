/* DotaSense 0.14.0 — КАМЕРА. Колёсико приближает: сверху вниз → настоящий 3D-вид за спиной бойца, Y — посмотреть ему в лицо.
   Игра, сеть и интерфейс не меняются: мышь всегда указывает на ту же точку карты, просто считается через 3D-камеру. */
(function(){
'use strict';
const S3 = window.Scene3D, A = window.GLModels && GLModels._; if(!S3 || !A) { window.Cam3D = null; return; }
const SOFT = GLModels.soft, TAU = Math.PI*2, cl = (v,a,b) => v<a?a:v>b?b:v, ss = (a,b,v) => { v = cl((v-a)/(b-a),0,1); return v*v*(3-2*v); }, mix = (a,b,k) => a+(b-a)*k, wrap = a => Math.atan2(Math.sin(a),Math.cos(a));
const C = window.Cam3D = {on:false, ground:false, NO:{none:true,ax:0,ay:0}, z:0, want:0, face:false, orbY:0, orbP:0, yaw:0, blend:0, cam:null, q:SOFT?.55:1, ms:0};
const ok = () => GLModels.ok && !A.lost && World3D.on && Terrain3D.on;
const PROPS = [], REC = new WeakMap(), P0 = {}; let items = [], boxes = [], fxC = null, fxG = null, FR = [0,0,1], lastMatch = null, hurt = 0;
C.prop = (id,skin,s,x,y,h,yaw) => { PROPS.push([id,skin,s,x,y,h||0,yaw||0]); };
/* ---------- куда смотрим ---------- */
function focus(){ const u = typeof getControlledUnit === 'function' ? getControlledUnit() : playerHero; return u && !u.dead ? u : null; }
function place(dt){
  const z = C.z, u = focus(), vh = VH, f = vh*1.35, m = u ? ss(.10,.5,z) : 0; if(m > .5){ cameraManual = false; edgePan.x = edgePan.y = 0; }
  const near = u ? cl(205+(u.radius||24)*2.3,220,350) : 260, dist = Math.exp(mix(Math.log(f),Math.log(near),Math.pow(z,.9))), k = ss(0,1,z);
  const back = u ? Math.atan2(-Math.cos(u.facing||0),-Math.sin(u.facing||0)) : 0, w = C.face ? ss(.05,.4,z) : ss(.38,.78,z);
  /* за спину камера заходит плавно и только когда боец идёт — при каждом ударе её не дёргает */
  const goal = u ? (C.face?back+Math.PI:back) : 0, moving = u && (u.moving || C.turn > 0); C.turn = Math.max(0,(C.turn||0)-dt); if(C.hold === undefined) C.hold = goal; if(moving || C.z < .3) C.hold += wrap(goal-C.hold)*(1-Math.exp(-(C.turn>0?6:1.9)*dt));
  if(w <= 0){ C.hold = goal; C.orbY = 0; C.orbP = 0; } const yaw = wrap(C.hold)*w+C.orbY*ss(.05,.3,z);
  C.yaw += wrap(yaw-C.yaw)*(1-Math.exp(-12*dt)); const pitch = cl(mix(1.08,C.face?.20:.34,Math.pow(k,.85))+C.orbP*ss(.05,.3,z),.07,1.25);
  if(!C.tx || !m){ C.tx = u?u.x:cam.x; C.tz = u?u.y:cam.y; } if(u){ const d = Math.hypot(u.x-C.tx,u.y-C.tz), e = d > 500 ? 1 : 1-Math.exp(-16*dt); C.tx += (u.x-C.tx)*e; C.tz += (u.y-C.tz)*e; }
  const hh = u ? (u.radius||24)*2.1 : 40; const c = {x:mix(cam.x,C.tx,m)+fx973SX()*.4, z:mix(cam.y,C.tz,m), y:hh*ss(.2,1,z)*.92+fx973SY()*.25, yaw:C.yaw, pitch, dist, f, ox:C.ox = (C.ox||0)+(mix(0,C.face?0:-.15,ss(.45,1,z))*(VW>760?1:.4)-(C.ox||0))*(1-Math.exp(-6*dt)), oy:mix(0,-.10,k)*(C.face?.2:1)};
  return C.cam = c; }
/* ---------- эффекты на земле: те же 2D-рисунки, но на холсте, который стелется по карте ---------- */
function groundFx(c){
  const N = SOFT?768:[1536,1280,1024,768][perfLevel]||1024, R = mix(Math.max(VW,VH)*1.5,1300,ss(0,.8,C.z)); if(!fxC || fxC.width !== N){ fxC = document.createElement('canvas'); fxC.width = fxC.height = N; fxG = fxC.getContext('2d'); try { Object.defineProperty(fxG,'shadowBlur',{configurable:true,get:() => 0,set(){}}); } catch(e){} }
  const ah = R*.26*ss(.1,.8,C.z), cx = c.x-Math.sin(c.yaw)*ah, cy = c.z-Math.cos(c.yaw)*ah; FR = [cx-R/2,cy-R/2,R]; PROPS.length = 0;
  const s = {ctx,VW,VH,x:cam.x,y:cam.y,r:appliedRenderScale}, k = N/R; ctx = fxG; VW = VH = R; cam.x = cx; cam.y = cy; C.ground = true;
  try { ctx.setTransform(1,0,0,1,0,0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.clearRect(0,0,N,N); ctx.setTransform(k,0,0,k,0,0); ctx.save(); ctx.translate(-cx+R/2,-cy+R/2); Terrain3D.draw(ctx); SpellFX.noShadow = true; drawItemRangePreview(); drawWards(); drawWorldObjects(); fx973World(); drawWardPlacement(); ctx.restore(); ctx.setTransform(k,0,0,k,0,0); drawFog(); }
  catch(e){ if(!C._w){ C._w = 1; console.warn('3D: эффекты земли',e); } } finally { C.ground = false; SpellFX.noShadow = false; ctx = s.ctx; VW = s.VW; VH = s.VH; cam.x = s.x; cam.y = s.y; } }
/* ---------- кого рисуем ---------- */
function unitItem(u,dt){
  const p = World3D.pose(u); if(!p) return null; const s = A.clipSet(p.def); if(!s || !s.ref || !s.ext) return null; let st = REC.get(u); const T = gameTime;
  if(!st || st.key !== s.key) REC.set(u,st = {key:s.key,yaw:p.fa,name:'',fade:0,from:null,seed:Math.random()*9}); st.yaw += wrap(p.fa-st.yaw)*(1-Math.exp(-14*dt));
  const fr = A.frameOf(s,p.anim,T+st.seed); if(!fr) return null; if(fr.name !== st.name){ if(st.last){ st.from = st.last; st.fade = 1; } st.name = fr.name; } st.last = fr.k<.5?fr.a:fr.b; if(st.fade > 0) st.fade = Math.max(0,st.fade-dt/.14);
  const my = Math.min(s.ext.y,3.6), mr = Math.min(s.ext.r,1.8), ppu = Math.min(p.radius*3.5/my,p.radius*2.3/mr)*unitVisualScale(u);
  let up = 0; if(u.arcMotion) up = Math.sin(cl(u.arcMotion.t/u.arcMotion.duration,0,1)*Math.PI)*u.arcMotion.height; else if(u.windTimer > 0) up = 40+Math.sin(T*6)*5; else if(u.liftTimer > 0) up = Math.sin((.65-u.liftTimer)/.65*Math.PI)*45; if(u.summonKind === 'mo3giDrone') up += 26+Math.sin(T*6)*3;
  let tint = 1; if(u.tribuInvisibilityTimer > 0 || u.invisible) tint = [.55,.6,.75]; st.top = up+my*ppu; st.up = up;
  return {u,fr,ref:s.ref,from:st.fade>0?st.from:null,kf:st.fade,x:u.x,y:up,z:u.y+u.radius*.45,s:ppu,yaw:st.yaw-Math.PI/2,rim:s.rim,flash:u.hitFlash>0?Math.min(.5,u.hitFlash*2.6):0,fade:u.invisible||u.tribuInvisibilityTimer>0||u.summonKind==='electricRemnant'?.5:1,tint}; }
const STR = u => { const sk = 't'+((u.team===0)!==structuresSwapped?0:1); return u.type==='barracks' ? ['bld_rax',sk,44,3.2] : u.isBase ? ['bld_ancient',sk,56,4.6] : ['bld_tower',sk+(u.tier>1?'b':''),u.tier>1?42:38,4]; };
function collect(c,dt,lim,fogW){
  items = []; boxes = []; const e = S3.eye(c), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), vw = VW, vh = VH, put = q => { items.push(q); return q; };
  const me = focus(), L = Math.hypot(e[0]-c.x,e[2]-c.z)||1; const seen = (x,z,r,h) => { const dx = x-c.x, dz = z-c.z; if(dx*dx+dz*dz > lim*lim) return 0; const p = S3.project(c,vw,vh,x,h*.4,z,P0); if(p.d < 8-r) return 0; if(p.d < 40) return 1; const m = (r+h)*p.k+30; return p.x > -m && p.x < vw+m && p.y > -m && p.y < vh+m; };
  for(const u of units){ if(!World3D.shown(u)) continue; const str = u.type==='tower'||u.type==='ancient'||u.type==='barracks'; if(!seen(u.x,u.y,u.radius+40,str?240:90)) continue;
    if(str){ if(!u.alive || u.hp <= 0) continue; const q = STR(u), m = S3.mesh(q[0],q[1]); if(m) put({m,u,x:u.x,y:0,z:u.y+u.radius*.35,s:q[2],yaw:0,tint:u.towerHitT>0?1.5:1}); REC.set(u,{top:q[2]*q[3],up:0}); boxes.push([u,q[2]*q[3],u.radius*1.1]); continue; }
    const q = unitItem(u,dt); if(q){ if(u !== me && C.z > .3){ const dx = q.x-c.x, dz = q.z-c.z, a = (dx*(e[0]-c.x)+dz*(e[2]-c.z))/L, b = Math.abs(dx*(e[2]-c.z)-dz*(e[0]-c.x))/L; if(a > 30 && a < L+80) q.fade *= cl((b-u.radius*.6)/(u.radius*1.6),.16,1); } put(q); const st = REC.get(u); boxes.push([u,st.top,u.radius*.95]); } else if(!u.ballState) REC.get(u) || REC.set(u,{top:60,up:0}); }
  /* деревья и предметы: то, что загораживает бойца, становится прозрачным */
  const hx = c.x, hz = c.z; let n = 0; const far2 = lim*lim, shR = 950*950;
  for(const o of Terrain3D.statics()){ const dx = o.x-hx, dz = o.y-hz, d2 = dx*dx+dz*dz; if(d2 > far2) continue; const tree = !o.id, h = tree?170*(o.s||1):o.ppu*3.4; if(!seen(o.x,o.y,tree?80:120,h)) continue;
    const id = tree ? 'tree_'+(o.kind==='dire'?'d':'r')+(o.v||0)%6 : o.id, m = S3.mesh(id,tree?'t0':o.skin); if(!m) continue; let fade = 1;
    const a = (dx*(e[0]-hx)+dz*(e[2]-hz))/L, b = Math.abs(dx*(e[2]-hz)-dz*(e[0]-hx))/L; if(a > 12 && a < L+60){ const ray = c.y+(e[1]-c.y)*a/L; if(h > ray-24){ const r = tree?88:o.ppu*1.7; fade = cl((b-r*.55)/(r*.75),0,1); fade = tree?fade*.97+.03:Math.max(.18,fade); } } const ce = Math.hypot(o.x-e[0],o.y-e[2]); if(tree && ce < 150) fade = Math.min(fade,cl((ce-60)/90,0,1)); if(fade < .04) continue;
    put({m,x:o.x,y:0,z:o.y+(tree?8:0),s:tree?(o.kind==='dire'?47:44)*(o.s||1):o.ppu,yaw:tree?(o.x*.37+o.y*.61)%TAU:0,fade,sh:d2 < shR}); if(++n > 520) break; }
  for(const q of PROPS){ const m = S3.mesh(q[0],q[1]); if(m) put({m,x:q[3],y:q[5],z:q[4],s:q[2],yaw:q[6],sh:q[5]<30}); }
}
const PUSH = new Float32Array(32);
function paint(dt){
  A.tick(); const t0 = performance.now(), c = place(dt), lv = perfLevel, far = SOFT?1250:[2500,2000,1500,1100][lv]||1500, w = 1.65/far*mix(.42,1,ss(0,.7,C.z)); groundFx(c); collect(c,dt,far*.98,w);
  let i = 0; PUSH.fill(0); for(const q of items){ if(!q.u || q.m || i >= 8) continue; const d = Math.hypot(q.x-c.x,q.z-c.z); if(d < 420 && q.y < 10){ PUSH[i*4] = q.x; PUSH[i*4+1] = q.z; PUSH[i*4+2] = q.u.radius*1.15; i++; } }
  if(!SOFT && FPSCAP.rawEma){ const e = FPSCAP.rawEma; if(e > 23) C.q = Math.max(.5,C.q-.006); else if(e < 17.5) C.q = Math.min(1,C.q+.002); }
  const k = Math.min(appliedRenderScale,2)*C.q, W = Math.max(64,Math.round(VW*k/2)*2), Hh = Math.max(64,Math.round(VH*k/2)*2);
  const img = S3.render({cam:c,vw:VW,W,H:Hh,ground:true,items,shadows:GFX.shadows&&lv<3,reach:Math.min(far,mix(1500,far,C.z)),grass:lv>2||C.z<.34?0:SOFT?320:[900,720,480,0][lv],gx:c.x-Math.sin(c.yaw)*260*C.z,gz:c.z-Math.cos(c.yaw)*260*C.z,push:PUSH,fx:fxC,fxr:FR,fog:[.115,.07,.115,w],eye:S3.eye(c),time:gameTime,detail:ss(0,.4,C.z)*.6+.4,rimK:1.1,exp:.98,glow:.8});
  C.ms = C.ms*.9+(performance.now()-t0)*.1; return img; }
/* ---------- поверх сцены: искры, снаряды, полоски здоровья, числа ---------- */
function at(sc,x,h,z,wy,min,max,pw){ const c = C.cam, p = S3.project(c,VW,VH,x,h,z,P0); if(p.d < c.dist*.16) return 0; let k = p.k; if(pw) k = Math.pow(k,pw); if(min) k = Math.max(min,k); if(max) k = Math.min(max,k); if(p.x < -300 || p.x > VW+300 || p.y < -300 || p.y > VH+300) return 0; AT.a = sc*k; AT.e = sc*p.x-sc*k*x; AT.f = sc*p.y-sc*k*wy; ctx.setTransform(AT.a,0,0,AT.a,AT.e,AT.f); return k; }
const AT = {a:1,e:0,f:0};
function particles(sc){
  const F = SpellFX, L = F.P; if(!L.length) return; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for(const add of [false,true]){ if(add) ctx.globalCompositeOperation = 'lighter'; for(const p of L){ if(!!p.dk === add) continue;
    if(p.fn === 'bolt' && p.pts){ const a = p.pts, n = a.length, sky = Math.abs(a[n-1]-a[1]) > 250 && Math.abs(a[n-2]-a[0]) < 130, o = []; let bad = false; for(let i=0;i<n;i+=2){ const q = sky ? S3.project(C.cam,VW,VH,a[i],a[n-1]-a[i+1],a[n-1],P0) : S3.project(C.cam,VW,VH,a[i],24,a[i+1]+12,P0); if(q.d < 30) bad = true; o.push(q.x,q.y); } if(bad) continue; const r = p.r0; p.pts = o; p.r0 = r*cl(P0.k,.5,2.6); ctx.setTransform(sc,0,0,sc,0,0); F.CT({a:sc,d:sc,e:0,f:0}); F.one(ctx,p); p.pts = a; p.r0 = r; continue; }
    if(!at(sc,p.x,p.z,p.y,p.y-p.z,0,3.2)) continue; F.CT({a:AT.a,d:AT.a,e:AT.e,f:AT.f}); F.one(ctx,p); } }
  ctx.restore(); }
function shots(sc){
  for(const p of projectiles){ if(!Number.isFinite(p.x)) continue; const c = C.cam, a = projectileHeading(p), s = S3.project(c,VW,VH,p.x,34,p.y,{}), s2 = S3.project(c,VW,VH,p.x+Math.cos(a)*12,34,p.y+Math.sin(a)*12,{}); if(s.d < c.dist*.2 || s.x < -200 || s.x > VW+200) continue; const sa = Math.atan2(s2.y-s.y,s2.x-s.x), k = Math.min(3,s.k); ctx.save(); ctx.setTransform(sc,0,0,sc,0,0); ctx.translate(s.x,s.y); ctx.scale(k,k); ctx.rotate(sa-a); ctx.translate(-p.x,-(p.y-12));
    try { if(p.assassinate || !SpellFX.projectile(p)){ ctx.globalCompositeOperation = 'lighter'; const r = Math.max(8,p.radius||6)*(p.assassinate?2.4:1.6), t = SpellFX.tint('glow',p.color && p.color[0]==='#'?p.color:'#ffd27a'); ctx.drawImage(t,p.x-r*2,p.y-12-r*2,r*4,r*4); if(p.assassinate){ ctx.translate(p.x,p.y-12); ctx.rotate(a); ctx.drawImage(SpellFX.tint('spark','#fff0a8'),-90,-9,110,18); } } } catch(e){} ctx.restore(); } }
const sf0 = drawStatusFx; drawStatusFx = function(){ if(C.ground) return; return sf0.apply(this,arguments); };
function bars(sc){
  const me = playerHero, L = []; for(const u of units){ if(u.dead || !World3D.shown(u) && !(u.ballState && u===me)) continue; const st = REC.get(u); if(!st || !st.top) continue; const p = S3.project(C.cam,VW,VH,u.x,st.top,u.y,{}); if(p.d < 60 || p.d > 1900 || p.x < -80 || p.x > VW+80 || p.y < -80 || p.y > VH+120) continue; if((u.type==='tower'||u.type==='ancient'||u.type==='barracks') && (!u.alive||u.hp<=0)) continue; L.push([u,st,p]); } L.sort((a,b) => b[2].d-a[2].d);
  for(const [u,st,p] of L){ const hero = u.type==='hero'||isIllusionClone(u), lift = unitLabelLift(u), k = cl(Math.pow(p.k,.45),.55,1.35); ctx.save(); ctx.globalAlpha = cl((1900-p.d)/500,0,1);
    if(u.stunTimer>0||u.silenceTimer>0||u.slowT>0){ const kk = Math.min(2.6,p.k); ctx.save(); ctx.setTransform(sc,0,0,sc,0,0); ctx.translate(p.x,p.y); ctx.scale(kk,kk); ctx.translate(-u.x,-(u.y-u.radius*2.2)); try { const x = cam.x, y = cam.y; cam.x = u.x; cam.y = u.y; try { sf0(u); } finally { cam.x = x; cam.y = y; } } catch(e){} ctx.restore(); }
    ctx.setTransform(sc,0,0,sc,0,0); ctx.translate(p.x,Math.max(hero?58:20,p.y-4)); ctx.scale(k,k); ctx.translate(-u.x,-(u.y-u.radius-lift-(hero?14:8))); drawHealthBar(u);
    if(hero){ const l = heroLikeSrc(u), al = u.team===0, y = u.y-u.radius-lift; drawLabel('Ур. '+l.level,u.x,y-38,'bold 12px Segoe UI, Arial',12,al?'#a8ffb0':'#ffb0a8',3); drawLabel((heroLikeDef(u)||{}).name||'',u.x,y-51,'bold 13px Georgia, serif',13,al?'#e6ffe9':'#ffe3df',3.5); } ctx.restore(); } }
function words(sc){
  ctx.save(); for(const t of texts){ const k = at(sc,t.x,70,t.y,t.y,.6,1.6,.4); if(!k) continue; ctx.globalAlpha = cl(1-t.t/t.life,0,1); drawLabel(t.str,t.x,t.y,'bold '+Math.round(t.size)+'px Segoe UI, Arial',Math.round(t.size),t.color,3); }
  for(const n of dmgNums){ const k = at(sc,n.x,66,n.y,n.y,.6,1.6,.4); if(!k) continue; const q = n.t/n.life, s = Math.round(n.size); ctx.textAlign = 'center'; ctx.globalAlpha = q<.55?1:cl(1-(q-.55)/.45,0,1); drawLabel(n.str,n.x,n.y,'bold '+s+'px Segoe UI, Arial',s,n.color,n.crit?4:3); } ctx.restore(); }
function full(dt,alpha){
  const img = paint(dt), sc = appliedRenderScale; if(!img) return false; ctx.save(); ctx.setTransform(sc,0,0,sc,0,0); ctx.globalAlpha = alpha; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; ctx.drawImage(img,0,0,VW,VH); ctx.restore(); if(img.close) img.close();
  if(alpha > .6){ for(const f of [particles,shots,bars,words]){ ctx.save(); try { f(sc); } catch(e){ if(!C['_'+f.name]){ C['_'+f.name] = 1; console.warn('3D: '+f.name,e); } } ctx.restore(); } } ctx.setTransform(sc,0,0,sc,0,0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; return true; }
/* ---------- кадр ---------- */
let DT = 0, warm = null, wt = 0;
C.frame = function(dt){
  DT = Math.min(.05,dt||0); if(lastMatch !== playerHero){ lastMatch = playerHero; C.reset(); warm = null; } if(!ok() || gameState !== 'playing'){ C.reset(); C.ui(); return false; }
  C.z += (C.want-C.z)*(1-Math.exp(-7*DT)); if(Math.abs(C.want-C.z) < .002) C.z = C.want; const act = C.z > .012; C.blend = cl(C.blend+(act?1:-1)*DT/.22,0,1); C.on = C.blend > .5; C.ui();
  if(!C.blend){ C.tx = 0; /* пока игрок смотрит сверху, понемногу готовим сетки, чтобы первое приближение не дёргалось */
    if(++wt%(SOFT?40:12) === 0){ if(!warm){ warm = []; for(let v=0;v<6;v++) warm.push(['tree_r'+v,'t0'],['tree_d'+v,'t0']); for(const k of ['t0','t1']) warm.push(['bld_tower',k],['bld_tower',k+'b'],['bld_rax',k],['bld_ancient',k]); for(const o of Terrain3D.statics()) if(o.id && !warm.some(q => q[0]===o.id&&q[1]===o.skin)) warm.push([o.id,o.skin]); } const q = warm.shift(); if(q) S3.warm(q[0],q[1]); } return false; }
  if(C.blend < 1) return false; const r = full(DT,1); if(r){ const w = C.pick(mouse.x,mouse.y); mouse.wx = w.x; mouse.wy = w.y; } else C.reset(); return r; };
C.over = function(){ if(C.blend > 0 && C.blend < 1 && gameState === 'playing' && ok()) full(DT,C.blend); };
C.reset = () => { C.z = C.want = C.blend = 0; C.on = false; C.face = false; C.orbY = C.orbP = 0; C.hold = undefined; C.yaw = 0; C.tx = 0; };
C.pick = function(sx,sy){ const c = C.cam; if(!c) return {x:cam.x,y:cam.y}; let best = null, bd = 1e9;
  for(const [u,h,r] of boxes){ if(u.team === 0 || u.dead) continue; const a = S3.project(c,VW,VH,u.x,0,u.y,P0), ax = a.x, ay = a.y, k = a.k, d = a.d; if(d < 20) continue; const b = S3.project(c,VW,VH,u.x,h,u.y,P0); if(sy > b.y-4 && sy < ay+r*k*.5 && Math.abs(sx-ax) < r*k && d < bd){ bd = d; best = u; } }
  if(best) return {x:best.x,y:best.y}; const w = S3.unproject(c,VW,VH,sx,sy); return {x:cl(w.x,10,WORLD-10),y:cl(w.y,10,WORLD-10)}; };
/* ---------- управление ---------- */
C.zoom = d => { if(!ok() || gameState !== 'playing') return; let v = cl(C.want+d,0,1); if(d < 0 && v < .07) v = 0; if(d > 0 && C.want === 0) v = Math.max(v,.14); C.want = v; if(!v) C.face = false; };
C.flip = () => { if(!ok() || gameState !== 'playing') return; C.face = !C.face; C.turn = 1.1; C.orbY = 0; C.orbP = 0; if(C.want < .55) C.want = .92; };
C.toggle = () => { if(C.want > 0){ C.want = 0; C.face = false; } else C.want = .82; };
canvas.addEventListener('wheel',e => { if(e.defaultPrevented || gameState !== 'playing' || (typeof settingsOpen !== 'undefined' && settingsOpen)) return; if(shopOpen){ const r = shopLayout().r; if(e.clientX >= r.x && e.clientX <= r.x+r.w && e.clientY >= r.y && e.clientY <= r.y+r.h) return; } e.preventDefault(); const d = e.deltaMode===1?e.deltaY*33:e.deltaY; C.zoom(-cl(d,-160,160)*.00125); },{passive:false});
window.addEventListener('keydown',e => { if(e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.code !== 'KeyY' || gameState !== 'playing' || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target||{}).tagName||'') || rebindSlot >= 0 || inventoryBinds.includes('y')) return; e.preventDefault(); C.flip(); });
/* средняя кнопка в 3D — осмотреться вокруг бойца */
canvas.addEventListener('mousemove',e => { if(!C.on || !cameraDrag.active) return; const r = canvas.getBoundingClientRect(), x = e.clientX-r.left, y = e.clientY-r.top; C.orbY = wrap(C.orbY-(x-cameraDrag.lastX)*.006); C.orbP = cl(C.orbP+(y-cameraDrag.lastY)*.004,-.6,.9); cameraDrag.lastX = x; cameraDrag.lastY = y; },true);
/* щипок двумя пальцами */
let pin = 0; const gap = t => Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
canvas.addEventListener('touchstart',e => { pin = e.touches.length === 2 ? gap(e.touches) : 0; },{passive:true}); canvas.addEventListener('touchmove',e => { if(!pin || e.touches.length !== 2 || joyBusy()) return; const g = gap(e.touches); C.zoom((g-pin)*.0028); pin = g; },{passive:true});
const joyBusy = () => { try { return !!(touchJoystick && touchJoystick.id !== null); } catch(e){ return false; } };
/* ---------- кнопки на экране ---------- */
const box = document.createElement('div'); box.id = 'cam3d-ui'; box.hidden = true; box.innerHTML = '<button type="button" data-a="z" title="Колёсико мыши"><b>3D</b><i>колёсико</i></button><button type="button" data-a="f" title="Клавиша Y"><b>Лицо</b><i>Y</i></button>'; document.body.appendChild(box);
const st = document.createElement('style'); st.textContent = '#cam3d-ui{position:fixed;left:10px;top:calc(50% - 116px);z-index:30;display:flex;flex-direction:column;gap:6px}#cam3d-ui[hidden]{display:none}#cam3d-ui button{all:unset;box-sizing:border-box;cursor:pointer;min-width:66px;min-height:40px;padding:5px 9px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(#2a2023,#140e11);border:1px solid #6d5636;color:#e8d6ac;clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px)}#cam3d-ui b{font:600 14px "DS Body","Segoe UI",Arial}#cam3d-ui i{font:500 10px "DS Body","Segoe UI",Arial;color:#a08d6b}#cam3d-ui button:hover{background:linear-gradient(#3b2b2c,#1d1315);color:#fff0c8}#cam3d-ui button:focus-visible{border-color:#ffe0a0}#cam3d-ui button.on{border-color:#e2b45c;color:#ffe6ae;background:linear-gradient(#54331f,#24140e)}'; document.head.appendChild(st);
const [bz,bf] = box.children; box.addEventListener('mousedown',e => e.preventDefault()); box.addEventListener('click',e => { const b = e.target.closest('button'); if(!b) return; b.dataset.a === 'z' ? C.toggle() : C.flip(); b.blur(); });
let uiKey = ''; C.ui = () => { const k = (gameState==='playing'&&ok()?1:0)+'|'+(C.want>0?1:0)+'|'+(C.face?1:0); if(k === uiKey) return; uiKey = k; box.hidden = k[0] !== '1'; bz.className = C.want>0?'on':''; bz.firstChild.textContent = C.want>0?'Сверху':'3D'; bf.className = C.face?'on':''; bf.firstChild.textContent = C.face?'Спина':'Лицо'; };
setInterval(() => { if(gameState !== 'playing'){ if(gameState === 'menu' && (C.on || C.want)) C.reset(); C.ui(); } },300);
})();
