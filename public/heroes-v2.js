/* =========================================================
   DotaSense 0.11.0 — новые модели бойцов.
   Настоящий скелет (обратная кинематика рук и ног), гладкие тела, ткань, броня, оружие в руке.
   Каждый боец = внешность (look) + стиль боя (style): удар, шаг и отдельное движение на каждый навык.
   Не трогаем: Шмедик, Шадоу, Сасыч, Вирсуди, Чип, Выселки, Джувсют.
   ========================================================= */
(function(){
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis, H = root.Hero3D;
if(!H || !H.kit) return;
const {sub,add,mul,dot,cross,len,norm,lerp,G,eyes,face3,ik2,xfGroup,mkRot,RK,rigResolve,limbPhase,floorFx,flick,E_io,E_out,E_in,bell,cl01,MODELS,ANIM,GA,fx} = H.kit;
const TAU = Math.PI*2, sin = Math.sin, cos = Math.cos, PI = Math.PI;
const CN = H.kit.CN = {}, SIDES = [-1,1];
const mixc = (a,b,k) => { const x = H.kit.rgb(a), y = H.kit.rgb(b); return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*k).toString(16).padStart(2,'0')).join(''); };

/* ---------- движения ---------- */
const A = {
  slash:[[.3,{hR:[.72,2.0,-.28],wR:[.25,.55,-.8],twist:.65,pitch:-.12,off:[0,.02,-.1],head:[0,-.4],hL:[-.5,1.35,.45]}],[.5,{hR:[-.12,1.05,.88],wR:[-.55,-.2,.8],twist:-.6,pitch:.34,off:[0,-.09,.24],fR:[.2,0,.52],head:[0,.35]},E_in],[.68,{hR:[-.34,.95,.62],wR:[-.92,-.25,.3],twist:-.7,pitch:.3,off:[0,-.08,.2],fR:[.2,0,.5]}]],
  back:[[.3,{hR:[-.4,1.5,.45],wR:[-.9,.3,-.2],twist:-.75,off:[0,-.04,-.05]}],[.5,{hR:[.82,1.35,.62],wR:[.7,.05,.7],twist:.6,pitch:.18,off:[0,-.05,.2],fL:[-.2,0,.45]},E_in],[.7,{hR:[.9,1.25,.2],wR:[.95,.1,0],twist:.75}]],
  over:[[.34,{hR:[.16,2.2,-.12],wR:[.05,.35,-.92],pitch:-.25,off:[0,.06,-.1],head:[-.2,0]}],[.52,{hR:[.08,.82,.95],wR:[0,-.22,.97],pitch:.62,off:[0,-.16,.26],fR:[.22,0,.5],head:[-.3,0]},E_in],[.74,{hR:[.1,.82,.9],wR:[0,-.18,.97],pitch:.55,off:[0,-.14,.22],fR:[.22,0,.5]}]],
  stab:[[.3,{hR:[.55,1.25,-.25],wR:[0,.05,1],twist:.55,off:[0,-.05,-.15]}],[.48,{hR:[.18,1.38,1.1],wR:[0,.02,1],twist:-.5,pitch:.28,off:[0,-.1,.34],fR:[.18,0,.62]},E_in],[.7,{hR:[.22,1.3,.9],wR:[0,.02,1],twist:-.3,pitch:.22,off:[0,-.08,.25],fR:[.18,0,.55]}]],
  dual:[[.24,{hR:[.78,1.9,-.2],wR:[.35,.6,-.7],twist:.6,hL:[-.5,1.2,.5],off:[0,0,-.06]}],[.4,{hR:[-.12,1.05,.88],wR:[-.75,-.15,.65],hL:[-.82,1.75,-.15],wL:[-.35,.6,-.7],twist:-.55,pitch:.28,off:[0,-.08,.2],fR:[.2,0,.45]},E_in],[.6,{hL:[.12,1.05,.88],wL:[.75,-.15,.65],hR:[.6,1.05,.05],wR:[.8,.1,-.3],twist:.5,pitch:.3,off:[0,-.08,.28],fL:[-.2,0,.5]},E_in],[.76,{hL:[.2,1,.6],wL:[.9,0,.3],twist:.4,pitch:.2}]],
  crossx:[[.32,{hR:[.85,1.95,-.2],wR:[.4,.7,-.5],hL:[-.85,1.95,-.2],wL:[-.4,.7,-.5],pitch:-.22,head:[-.15,0]}],[.5,{hR:[-.25,1.1,.85],wR:[-.8,-.1,.6],hL:[.25,1.22,.85],wL:[.8,-.1,.6],pitch:.42,off:[0,-.14,.3]},E_in],[.74,{hR:[-.2,1.1,.75],wR:[-.9,0,.4],hL:[.2,1.2,.75],wL:[.9,0,.4],pitch:.3,off:[0,-.1,.2]}]],
  shot:[[.3,{dR:[0,.04,.02],pitch:.05}],[.42,{dR:[0,.1,-.2],wR:[0,.24,.97],pitch:-.2,off:[0,0,-.1],head:[.08,0]},E_out],[.7,{dR:[0,.02,-.02]}]],
  burst:[[.2,{dR:[0,.05,0]}],[.3,{dR:[0,.07,-.12],wR:[0,.12,.99],pitch:-.08},E_out],[.4,{dR:[0,.04,0]}],[.5,{dR:[0,.08,-.13],wR:[0,.15,.98],pitch:-.1},E_out],[.6,{dR:[0,.04,0]}],[.7,{dR:[0,.07,-.12],wR:[0,.12,.99],pitch:-.08},E_out]],
  bigshot:[[.34,{dR:[0,.06,.04],off:[0,-.12,.02],pitch:.16}],[.48,{dR:[0,.2,-.34],wR:[0,.42,.9],pitch:-.4,off:[0,-.06,-.24],fR:[.24,0,-.35],head:[.2,0]},E_out],[.75,{dR:[0,.08,-.1],wR:[0,.12,.99],pitch:-.12}]],
  staff:[[.3,{hR:[.66,1.6,-.2],wR:[.1,.8,-.55],hL:[-.5,1.55,.35],twist:.45,pitch:-.1,off:[0,.02,-.08]}],[.5,{hR:[.28,1.5,.85],wR:[-.05,.45,.9],hL:[-.55,1.2,.1],twist:-.4,pitch:.24,off:[0,-.05,.18],fR:[.2,0,.38]},E_in],[.74,{hR:[.36,1.4,.7],wR:[0,.6,.8],twist:-.2,pitch:.14}]],
  hurl:[[.3,{hR:[.7,2.0,-.35],hL:[-.45,1.5,.6],twist:.55,pitch:-.18,off:[0,.02,-.1]}],[.5,{hR:[.2,1.5,1.0],hL:[-.5,1.1,.1],twist:-.45,pitch:.28,off:[0,-.05,.2],fR:[.2,0,.4]},E_in],[.74,{hR:[.25,1.25,.85],twist:-.25,pitch:.18}]],
  push:[[.32,{hR:[.4,1.45,.1],hL:[-.4,1.45,.1],pitch:-.15,off:[0,-.03,-.08]}],[.5,{hR:[.22,1.55,1.0],hL:[-.22,1.55,1.0],pitch:.22,off:[0,-.05,.16]},E_in],[.76,{hR:[.28,1.5,.85],hL:[-.28,1.5,.85],pitch:.12}]],
  punch:[[.3,{hR:[.62,1.5,-.35],hL:[-.3,1.55,.55],twist:.7,off:[0,-.05,-.1]}],[.48,{hR:[.08,1.5,1.05],hL:[-.5,1.3,.2],twist:-.65,pitch:.25,off:[0,-.08,.3],fR:[.2,0,.5]},E_in],[.72,{hR:[.15,1.4,.85],twist:-.4,pitch:.16,off:[0,-.05,.2]}]],
  raise:[[.36,{hR:[.5,2.45,.1],hL:[-.5,2.45,.1],wR:[0,1,.05],wL:[0,1,.05],pitch:-.22,off:[0,.1,0],head:[-.35,0]},E_out],[.56,{hR:[.4,1.15,.9],hL:[-.4,1.15,.9],wR:[0,.35,.9],wL:[0,.35,.9],pitch:.42,off:[0,-.14,.12]},E_in],[.8,{hR:[.42,1.2,.8],hL:[-.42,1.2,.8],pitch:.28,off:[0,-.1,.08]}]],
  point:[[.3,{hL:[-.65,1.6,.05],twist:-.4,hR:[.6,1.2,.1]}],[.5,{hL:[-.12,1.62,1.1],twist:.5,pitch:.12,off:[0,-.03,.15],fL:[-.2,0,.35]},E_in],[.8,{hL:[-.15,1.58,1.0],twist:.4,pitch:.1}]],
  roar:[[.35,{hR:[.4,1.2,.5],hL:[-.4,1.2,.5],pitch:.35,off:[0,-.14,0],head:[.2,0]}],[.52,{hR:[1.0,1.75,-.1],hL:[-1.0,1.75,-.1],wR:[.6,.8,0],wL:[-.6,.8,0],pitch:-.3,off:[0,.06,0],head:[-.4,0]},E_out],[.8,{hR:[.98,1.7,-.05],hL:[-.98,1.7,-.05],wR:[.6,.8,0],wL:[-.6,.8,0],pitch:-.26,head:[-.35,0]}]],
  slam:[[.32,{hR:[.55,2.4,-.1],hL:[-.55,2.4,-.1],wR:[0,.9,-.4],pitch:-.28,off:[0,.3,0],fR:[.22,.28,.05],fL:[-.22,.28,-.1]},E_out],[.5,{hR:[.35,.4,.8],hL:[-.35,.4,.8],wR:[0,-.6,.8],pitch:.85,off:[0,-.34,.1],fR:[.3,0,.35],fL:[-.3,0,-.3],head:[-.5,0]},E_in],[.78,{hR:[.35,.45,.78],hL:[-.35,.45,.78],wR:[0,-.5,.85],pitch:.78,off:[0,-.32,.1],fR:[.3,0,.35],fL:[-.3,0,-.3],head:[-.5,0]}]],
  spin:[[.15,{hR:[.95,1.4,.1],wR:[1,.1,.1],hL:[-.9,1.4,.1],wL:[-1,.1,.1],off:[0,-.1,0],yaw:-.5}],[.75,{hR:[1.0,1.45,0],wR:[1,.1,0],hL:[-.95,1.45,0],wL:[-1,.1,0],off:[0,-.06,0],yaw:TAU*1.5-.5},H.kit.E_lin],[1,{yaw:TAU*2}]],
  guard:[[.3,{hR:[.16,1.45,.72],hL:[-.16,1.4,.75],wR:[-.5,.85,.1],wL:[.5,.85,.1],pitch:.16,off:[0,-.12,0],head:[.1,0]},E_out],[.75,{hR:[.16,1.45,.72],hL:[-.16,1.4,.75],wR:[-.5,.85,.1],wL:[.5,.85,.1],pitch:.16,off:[0,-.12,0]}]],
  chant:[[.25,{hR:[.62,1.95,.35],hL:[-.62,1.95,.35],wR:[0,1,0],pitch:-.1,head:[-.2,0],off:[0,.08,0]},E_out],[.5,{hR:[.75,2.15,.3],hL:[-.75,2.15,.3],wR:[0,1,0],pitch:-.18,head:[-.3,0],off:[0,.16,0]}],[.8,{hR:[.7,2.1,.32],hL:[-.7,2.1,.32],wR:[0,1,0],pitch:-.14,head:[-.28,0],off:[0,.14,0]}]],
  dash:[[.25,{pitch:.5,off:[0,-.25,-.1],hR:[.6,1.0,-.4],wR:[.2,.1,-1],hL:[-.5,.9,.3],fR:[.2,0,-.4],fL:[-.2,0,.3]}],[.5,{pitch:.75,off:[0,-.12,.45],hR:[.2,1.2,1.15],wR:[0,0,1],hL:[-.7,1.1,-.35],fR:[.2,.12,.6],fL:[-.2,.1,-.6],head:[-.5,0]},E_in],[.78,{pitch:.4,off:[0,-.15,.25],hR:[.35,1.1,.85],wR:[0,.1,1],fR:[.2,0,.45],fL:[-.2,0,-.3]}]],
  toss:[[.35,{hL:[-.7,1.9,-.35],twist:-.5,pitch:-.1,hR:[.5,1.1,.35]}],[.52,{hL:[-.1,1.75,1.0],twist:.45,pitch:.25,off:[0,-.03,.12]},E_in],[.78,{hL:[-.2,1.3,.85],twist:.25,pitch:.15}]],
  aimup:[[.35,{hR:[.22,1.7,.2],wR:[0,.85,.5],pitch:-.25,head:[-.3,0]},E_out],[.5,{hR:[.22,1.55,.02],wR:[0,.92,.38],pitch:-.4,off:[0,-.08,-.1],head:[-.35,0]},E_out],[.78,{hR:[.22,1.62,.12],wR:[0,.85,.5],pitch:-.28,head:[-.3,0]}]],
  type:[[.2,{hL:[-.2,1.4,.5],hR:[.25,1.4,.5],head:[.25,0]}],[.5,{hL:[-.35,1.9,.6],hR:[.35,1.9,.6],pitch:-.1},E_out],[.75,{hL:[-.5,1.7,.7],hR:[.5,1.7,.7]}]],
};
const IDLE = {
  sword:{hR:[.6,1.0,.3],wR:[.22,.72,.62],hL:[-.5,1.1,.42],wL:[-.12,1,.02],fR:[.22,0,-.12],fL:[-.22,0,.14],twist:-.12},
  two:{hR:[.3,1.18,.42],wR:[.32,.9,-.28],fR:[.25,0,-.16],fL:[-.25,0,.16],twist:-.15,both:.34},
  polearm:{hR:[.56,1.2,.3],wR:[.06,1,.1],hL:[-.5,1.0,.22],fR:[.2,0,-.06],fL:[-.2,0,.1]},
  dual:{hR:[.62,.98,.3],wR:[.5,-.1,.85],hL:[-.62,.98,.3],wL:[-.5,-.1,.85],fR:[.25,0,-.16],fL:[-.25,0,.16],pitch:.1},
  gun:{hR:[.26,1.22,.22],wR:[-.06,.02,1],fR:[.22,0,-.16],fL:[-.22,0,.16],twist:-.28,fore:.46},
  hands:{hR:[.52,1.25,.5],hL:[-.52,1.25,.5],fR:[.18,0,-.06],fL:[-.18,0,.08]},
  brawl:{hR:[.5,1.2,.45],hL:[-.48,1.28,.52],fR:[.26,0,-.16],fL:[-.26,0,.16],pitch:.08,twist:-.15}
};
/* герой: стиль, удар, навыки (по слоту), цвет магии, дальний ли бой */
function poseOf(c,rp,t){
  const I = c.I, k = rp.kind, p = rp.p||0, br = sin(t*1.6), br2 = sin(t*1.6+1.1);
  const P = {off:[0,.012*br-.012,0],pitch:(I.pitch||0)+.012*br,twist:I.twist||0,roll:0,yaw:0,head:[0,.07*sin(t*.8)],hR:add(I.hR,[.01*br2,.016*br,0]),wR:I.wR||[0,0,1],hL:add(I.hL||[-.5,1.1,.3],[0,.016*br2,.008*br]),wL:I.wL||[0,0,1],fR:I.fR.slice(),fL:I.fL.slice(),tR:0,tL:0,fx:0,hit:0,rp,speed:0};
  if(k==='walk'){
    const ph = p*TAU, s = sin(ph), am = c.stride||.4, lf = .2;
    const a = limbPhase(ph,am,0,lf,0), b = limbPhase(ph+PI,am,0,lf,0);
    P.fL = [-.16*c.b,a[1],a[0]]; P.fR = [.16*c.b,b[1],b[0]];
    P.tL = a[0]<-am*.5?.5:(a[1]>.02?-.25:0); P.tR = b[0]<-am*.5?.5:(b[1]>.02?-.25:0);
    P.off = [.025*s,-.07+.045*cos(ph*2),.04]; P.pitch = (I.pitch||0)+.17; P.twist = (I.twist||0)*.5+.2*cos(ph); P.roll = -.04*s; P.head = [-.1,-.12*cos(ph)];
    const sw = c.gunlike?.05:.2; P.hR = add(I.hR,[0,.03*Math.abs(s),sw*cos(ph)]); P.hL = add(I.hL||[-.5,1.1,.3],[0,.03*Math.abs(s),-sw*cos(ph)]); P.speed = 1;
  } else if(k==='attack'||k==='cast'){
    const n = c.casts.length, key = k==='attack'?c.att:c.casts[(((rp.slot|0)%n)+n)%n], list = A[key]||A.slash;
    const ch = (nm,df) => { const ks = [[0,df]]; for(const [q,o,e] of list){ let v = o[nm]; if(nm==='hR'&&o.dR) v = add(I.hR,o.dR); if(v===undefined){ if(nm==='yaw') continue; v = df; } ks.push([q,v,e]); } if(ks[ks.length-1][0]<1) ks.push([1,nm==='yaw'&&key==='spin'?0:df]); return RK(p,ks); };
    P.hR = ch('hR',P.hR); P.hL = ch('hL',P.hL); P.wR = norm(ch('wR',P.wR)); P.wL = norm(ch('wL',P.wL)); P.pitch = ch('pitch',P.pitch); P.twist = ch('twist',P.twist); P.off = ch('off',P.off); P.fR = ch('fR',P.fR); P.fL = ch('fL',P.fL); P.head = ch('head',[0,0]);
    if(key==='spin') P.yaw = RK(p,[[0,0],[.15,-.5],[.8,TAU*2-.3,H.kit.E_lin],[1,TAU*2,E_out]]);
    P.hit = bell(p,.5,.1); P.fx = k==='cast'?.35+.65*bell(p,.5,.22):.25+.75*P.hit; P.speed = .5*bell(p,.45,.2);
  }
  return P;
}
/* ---------- тело ---------- */
const HIP = 1.0, SHY = 1.63;
function body(S,c,P,t,L){
  const b = c.b, w = c.w||1, R = mkRot(P.pitch,P.twist,P.roll), o = P.off, hip = [o[0],HIP*c.l+o[1],o[2]], up = (c.l-1)*HIP;
  const T = v => add(R([v[0],v[1]-HIP,v[2]]),hip);           /* точка корпуса из позы покоя → в мир */
  const B = {c,P,t,T,R,hip,up,S,
    torso(fn){ const m = S.faces.length; fn(); xfGroup(S,m,[0,HIP,0],R,sub(hip,[0,HIP,0])); },
    headG(fn,sc){ const m = S.faces.length; fn(); const hr = mkRot(P.head[0],P.head[1],0); const nk = T([0,1.8,c.hz||.02]); xfGroup(S,m,[0,1.8,0],v=>R(hr(v)),sub(nk,[0,1.8,0]),(sc||1)*(c.hs||.84)); }};
  /* руки */
  B.arm = {};
  for(const s of [1,-1]){
    const sh = T([s*.37*b*w,SHY+(c.shUp||0),0]); let hd = s>0?P.hR:P.hL; hd = [hd[0]*(1+(b-1)*.6),hd[1]+up+o[1]*.6,hd[2]+o[2]];
    if(s<0&&c.I.both){ const d = P.wR; hd = add(B.arm.R.hand,mul(d,-c.I.both)); }
    if(s<0&&c.I.fore){ hd = add(B.arm.R.hand,mul(P.wR,c.I.fore)); hd[1] -= .03; hd[0] -= .03; }
    const a = ik2(sh,hd,.37*(c.al||1),.37*(c.al||1),[s*.7,-.7,-.45]); B.arm[s>0?'R':'L'] = {sh,el:a.el,hand:a.hand,s,dir:norm(sub(a.hand,a.el))};
  }
  B.leg = {};
  for(const s of SIDES){ const f = s>0?P.fR:P.fL, hj = add(hip,[s*.14*b,-.04,0]), an = [f[0]*(1+(b-1)*.5)+o[0]*.2,f[1]+.12,f[2]+(c.fz||0)]; const k = ik2(hj,an,.49*c.l,.49*c.l,[s*.12,0,1]); B.leg[s>0?'R':'L'] = {hj,kn:k.el,an:k.hand,s,tilt:s>0?P.tR:P.tL}; }
  if(!L.noLegs) for(const q of ['R','L']) leg(S,c,B.leg[q],L);
  torso(S,c,B,L);
  for(const q of ['R','L']) arm(S,c,B.arm[q],L);
  return B;
}
function leg(S,c,g,L){
  const b = c.b*(L.legW||1), col = L.legs||'#333', bt = L.boots||'#1d1a1c', d = sub(g.kn,g.hj);
  S.loft([g.hj,lerp(g.hj,g.kn,.35),lerp(g.hj,g.kn,.75),g.kn],[.155*b,.15*b,.112*b,.1*b],col,{seg:12});
  S.loft([g.kn,lerp(g.kn,g.an,.3),lerp(g.kn,g.an,.72),g.an],[.1*b,.112*b,.078*b,.066*b],L.shin||col,{seg:12,shine:L.shinS});
  if(L.knee) S.ell(add(g.kn,[0,.01,.05*b]),[.1*b,.12*b,.085*b],L.knee,{rings:6,seg:10,shine:.6});
  if(L.greave){ const q=lerp(g.kn,g.an,.45); S.loft([lerp(g.kn,g.an,.12),q,lerp(g.kn,g.an,.95)].map(v=>add(v,[0,0,.018])),[.118*b,.128*b,.1*b],(u,v)=>u<.2||Math.abs(v-.25)<.05?(L.trim||'#c9a24b'):L.greave,{seg:14,shine:.62}); }
  const up = lerp(g.an,g.kn,.5), r = g.tilt, ft = (y,z) => add(g.an,[0,y*cos(r)-z*sin(r)-.0,z*cos(r)+y*sin(r)]);
  S.loft([ft(.02,-.09),ft(-.05,-.07),ft(-.055,.06),ft(-.07,.2),ft(-.085,.31)],[[.055*b,.045],[.085*b,.075],[.092*b,.085],[.088*b,.06],[.05*b,.032]],bt,{seg:10,x:[1,0,0],shine:.35});
  S.loft([g.an,lerp(g.an,up,.5),up],[.083*b,.095*b,.12*b],(u)=>u>.8?(L.trim||bt):bt,{seg:12,shine:.32});
  if(L.toe) S.ell(ft(-.07,.25),[.075*b,.05,.08],L.toe,{rings:5,seg:8,shine:.62});
}
function torso(S,c,B,L){
  const b = c.b, w = c.w||1, be = c.belly||0, col = L.cloth||'#444';
  if(!L.noTorso) B.torso(()=>{
    S.loft([[0,.9,0],[0,1.0,0],[0,1.16,.01+be*.08],[0,1.34,.015+be*.06],[0,1.52,.01],[0,1.66,-.01],[0,1.75,0]],
      [[.2*b,.16*b],[.25*b,.19*b],[(.23+be*.2)*b,(.17+be*.24)*b],[(.29+be*.12)*b*w,(.2+be*.16)*b],[.35*b*w,.225*b],[.3*b*w,.17*b],[.1*b,.1*b]],col,{seg:20,x:[1,0,0],shine:L.clothS});
    if(L.bare) for(const s of SIDES){ S.ell([s*.15*b*w,1.5,.17*b],[.15*b,.1*b,.07*b],col,{rings:7,seg:12}); for(let i=0;i<3;i++) S.ell([s*.06*b,1.3-i*.09,.185*b+be*.2],[.055*b,.04*b,.035*b],col,{rings:5,seg:8}); }
    S.loft([[0,1.7,0],[0,1.86,.02]],[.1*b,.088],L.skin||col,{seg:12});
  });
}
function arm(S,c,a,L){
  const b = c.b*(c.armW||1), up = L.arm||L.cloth||'#444', fo = L.forearm||L.arm||L.skin||up, gl = L.glove||L.skin||fo;
  S.loft([add(a.sh,[-a.s*.04,.03,0]),lerp(a.sh,a.el,.12),lerp(a.sh,a.el,.45),a.el],[.1*b,.125*b,.112*b,.082*b],up,{seg:12});
  S.loft([a.el,lerp(a.el,a.hand,.3),a.hand],[.082*b,.095*b,.058*b],fo,{seg:12});
  if(L.sleeve){ const q = lerp(a.el,a.hand,.95); S.loft([lerp(a.el,a.hand,-.1),lerp(a.el,a.hand,.5),add(q,[0,-.05,0])],[.1*b,.14*b,.21*b],(u)=>u>.82?(L.trim||'#d7b36a'):L.sleeve,{seg:14,open:true}); S.loft([lerp(a.el,a.hand,.5),add(q,[0,-.04,0])],[.1*b,.19*b],mixc(L.sleeve,'#000000',.55),{seg:12}); }
  if(L.bracer) S.loft([lerp(a.el,a.hand,.22),lerp(a.el,a.hand,.55),lerp(a.el,a.hand,.95)],[.112*b,.106*b,.083*b],(u)=>u<.18||u>.85?(L.trim||'#c9a24b'):L.bracer,{seg:14,shine:.6});
  const d = a.dir, hc = add(a.hand,mul(d,.05)); let n = cross(d,[0,1,0]); n = len(n)<.2?[a.s,0,0]:norm(n); const k = b*(L.handK||1);
  S.ell(hc,[.075*k,.07*k,.08*k],gl,{rings:7,seg:12});
  for(let i=0;i<4;i++){ const q = add(hc,add(mul([0,1,0],(.05-i*.034)*k),mul(d,.055*k))); S.ell(q,[.034*k,.024*k,.04*k],gl,{rings:4,seg:7}); }
}
/* ---------- голова ---------- */
function head(B,o){ const S = B.S; B.headG(()=>{
  const sk = o.skin||'#d8a07a', sd = mixc(sk,'#3a1a10',.3);
  if(!o.mask){
    S.ell([0,2.06,-.02],[.235,.25,.265],sk,{rings:10,seg:18});
    S.loft([[0,1.78,.07],[0,1.85,.065],[0,1.96,.04],[0,2.06,.03]],[[.09,.09],[.17,.17],[.215,.215],[.225,.23]],sk,{seg:16,x:[1,0,0]});
    S.ell([0,2.1,.2],[.185,.045,.055],sk,{rings:5,seg:12});
    for(const s of SIDES){ S.ell([s*.125,1.99,.17],[.07,.045,.05],sk,{rings:5,seg:8}); S.ell([s*.235,2.02,-.01],[.035,.065,.045],sd,{rings:5,seg:8}); if(o.elf) S.loft([[s*.22,2.03,-.02],[s*.36,2.1,-.08],[s*.52,2.22,-.16]],[.045,.04,.004],sk,{seg:8}); }
    S.loft([[0,2.09,.215],[0,2.02,.27],[0,1.965,.265]],[[.022,.02],[.034,.034],[.045,.03]],sk,{seg:8});
    S.ell([0,1.9,.205],[.065,.018,.03],o.lip||sd,{rings:4,seg:10});
    for(const s of SIDES){
      S.ell([s*.085,2.045,.205],[.047,.03,.03],o.glowEye?'#140a0a':'#efe9dd',{rings:5,seg:8,shine:.5});
      S.ell([s*.083,2.045,.229],[.022,.024,.012],o.eye||'#3b2a1a',{rings:4,seg:8,glow:o.glowEye});
      S.box([s*.088,2.092,.228],[.1,.026,.035],o.brow||sd,{rot:[0,s*.25,-s*(o.angry==null?.28:o.angry)]});
    }
  }
  if(o.beard){ const bl = o.beardL||.35; S.loft([[0,1.95,.13],[0,1.85,.17],[0,1.78-bl*.4,.19],[0,1.78-bl,.15+bl*.12]],[[.2,.1],[.19,.13],[.13,.1],[.01,.01]],o.beard,{seg:14,x:[1,0,0],wave:(u,w)=>.09*sin(w*7)*u}); S.loft([[-.15,1.915,.2],[0,1.945,.25],[.15,1.915,.2]],[.012,.04,.012],o.beard,{seg:8}); }
  if(o.hair) S.ell([0,2.11,-.05],[.262,.25,.275],o.hair,{rings:8,seg:16});
  if(o.more) o.more(S,B);
},o.sc); }
const strand = (S,a,b,c,r,col,o) => S.loft([a,lerp(lerp(a,b,.5),lerp(b,c,.5),.5),c],[r,r*.8,.003],col,Object.assign({seg:6},o||{}));
function spikes(S,n,f,col,o){ for(let i=0;i<n;i++){ const [a,b,r] = f(i,n); S.cone(a,b,r,col,Object.assign({seg:6,shine:.4},o||{})); } }
const horn = (S,s,pts,r,col,o) => S.loft(pts.map(p=>[p[0]*s,p[1],p[2]]),pts.map((_,i)=>r*(1-i/(pts.length-1))+.004),col,Object.assign({seg:9,shine:.45},o||{}));
/* ---------- одежда ---------- */
function robe(B,o){                  /* мантия от пояса до пола: складки, кайма, тянется за шагом */
  const S = B.S, P = B.P, t = B.t, h = B.hip, b = B.c.b, lag = -.13*P.speed, mid = lerp(B.leg.R.an,B.leg.L.an,.5), w = o.w||.48;
  const pts = [], rs = []; for(let i=0;i<=6;i++){ const u = i/6, y = h[1]+.1-(h[1]+.1-(o.y||.04))*u; pts.push([h[0]+(mid[0]-h[0])*u+.02*u*sin(t*1.6),y,h[2]+(mid[2]*.5+lag-h[2])*u*u]); const r = (.25+(w-.25)*Math.pow(u,.75))*b; const sp = Math.abs(B.leg.R.an[2]-B.leg.L.an[2])*.22*u; rs.push([r,r*.86+sp]); }
  const tr = o.trim||'#d7b36a';
  S.loft(pts,rs,(u,v)=>{ if(u>.9) return tr; const f = Math.abs(v-.25); if(o.panel&&f<.065) return f>.05?tr:o.panel; if(o.slit&&f<.04) return mixc(o.col,'#000000',.7); return o.two&&(Math.floor(v*12)%2)?o.two:o.col; },{seg:o.seg||30,x:[1,0,0],open:true,wave:(u,a)=>u*.075*sin(a*8+t*1.6+P.speed*u*3)});
}
function cape(B,o){
  const S = B.S, P = B.P, t = B.t, b = B.c.b, T = B.T, w = o.w||.42, ln = o.len||1.45, f = P.speed, tr = o.trim;
  const L0 = T([-w*b*.8,1.68,-.14*b]), R0 = T([w*b*.8,1.68,-.14*b]);
  S.sheet(10,9,(u,v)=>{ const x = u*2-1, top = lerp(L0,R0,u); const sp = 1+v*(o.flare||.55), back = -.16-.2*v-(.55*f+.04)*v*v-.1*(1-x*x)*v; const y = top[1]-v*(ln-.28*f*v);
    return [top[0]+x*w*b*.8*(sp-1)+.035*v*sin(t*1.6+v*4+x*2), Math.max(.03,y), top[2]+back+.05*v*sin(x*8+t*3.2*(0)+v*3)+.05*v*sin(t*1.6+v*5)]; },
    (u,v)=>tr&&(v>.94||u<.05||u>.95)?tr:(o.sig&&Math.hypot((u-.5)*1.2,v-.45)<.14?o.sig:(v>.6&&o.low?o.low:o.col)));
}
function skirt(B,o){                 /* набедренные пластины/полы */
  const S = B.S, b = B.c.b, n = o.n||7, h = B.hip, tr = o.trim||'#c9a24b', P = B.P;
  for(let i=0;i<n;i++){ const a = i/n*TAU+PI/2, ca = cos(a), sa = sin(a); if(o.front&&sa<-.2) continue; const lz = (ca>0?B.leg.R.kn[2]:B.leg.L.kn[2])-h[2], ln = (o.len||.42)*(1+.1*(i%2));
    const top = add(h,[ca*.25*b,.02,sa*.2*b]), out = .09+.35*Math.max(0,lz*sa), bot = add(top,[ca*out,-ln,sa*out+lz*.45]), tx = [-sa,0,ca], hw = (o.w||.14)*b;
    S.sheet(2,3,(u,v)=>add(lerp(top,bot,v),add(mul(tx,(u-.5)*2*hw*(1-(v>.8?.45:0)*(o.pt?1:0)+.1*v)),[ca*.02,0,sa*.02])),(u,v)=>v>.66?tr:o.col,{shine:o.shine}); }
}
function belt(B,col,tr,o){ B.torso(()=>{ const S = B.S, b = B.c.b, be = B.c.belly||0, y = 1.0; S.loft([[0,y-.06,0],[0,y,0],[0,y+.06,0]],[[.262*b,.2*b],[.272*b,.208*b],[.262*b,.2*b]].map(r=>[r[0]+be*.06,r[1]+be*.08]),col,{seg:20,x:[1,0,0],shine:.4}); const z = .21*b+be*.08; S.ell([0,y,z],[.085,.075,.035],tr,{rings:6,seg:10,shine:.75}); if(o&&o.gem) S.ell([0,y,z+.025],[.045,.045,.025],o.gem,{glow:1,rings:5,seg:8}); if(o&&o.pouch) for(const s of SIDES) S.loft([[s*.25*b,y-.15,.08],[s*.25*b,y+.02,.08]],[[.07,.05],[.06,.045]],o.pouch,{seg:8}); }); }
function plate(B,col,tr,o){ o = o||{}; B.torso(()=>{ const S = B.S, b = B.c.b, w = B.c.w||1, be = B.c.belly||0;       /* кираса */
  S.loft([[0,1.1,.01],[0,1.22,.015+be*.06],[0,1.4,.02+be*.05],[0,1.55,.012],[0,1.69,-.01]],[[.25*b+be*.16,.195*b+be*.2],[.265*b+be*.16,.2*b+be*.22],[.335*b*w,.245*b+be*.1],[.375*b*w,.25*b],[.25*b*w,.17*b]],(u,v)=>{ const f=Math.abs(v-.25); if(u>.86||u<.1||f<.022) return tr; return (o.two&&f<.12&&u<.5)?o.two:col; },{seg:26,x:[1,0,0],shine:.62});
  if(o.gem){ S.ell([0,1.5,.255*b],[.075,.09,.05],tr,{rings:6,seg:10,shine:.7}); S.ell([0,1.5,.285*b],[.045,.06,.035],o.gem,{glow:1,rings:6,seg:8}); }
  if(o.collar) S.loft([[0,1.66,-.02],[0,1.78,-.03],[0,1.9,-.05]],[[.17*b,.15*b],[.19*b,.17*b],[.25*b,.22*b]],(u)=>u>.7?tr:o.collar,{seg:18,x:[1,0,0],shine:.5,open:true});
}); }
function pads(B,col,tr,o){ o = o||{}; const S = B.S, b = B.c.b, k = o.k||1;                                              /* наплечники следуют за плечом */
  for(const q of ['R','L']){ if(o.only&&o.only!==q) continue; const a = B.arm[q], s = a.s, m = S.faces.length, ad = norm(sub(a.el,a.sh)), lift = cl01((ad[1]+.6)*.8);
    for(let i=0;i<(o.n||3);i++){ const r = (.2-.022*i)*b*k; S.ell([s*(.02+i*.055)*b*k,.045-i*.085*k,0],[r,.11*b*k,r*1.02],i===0?(o.top||col):col,{rings:7,seg:14,shine:o.sh==null?.6:o.sh,rot:[0,0,-s*(.35+i*.2)]}); S.ring([s*(.03+i*.06)*b*k,-.005-i*.085*k,0],r*.96,.018,tr,{n:14}); }
    if(o.spike) for(let i=0;i<o.spike;i++){ const z = (i-(o.spike-1)/2)*.11*k; S.cone([s*.05*k,.1*k,z],[s*(.2+.05*i%2)*k,(.34+.05*((i+1)%2))*k,z*1.5],.04*k,o.spikeC||'#d9cfb4',{seg:7,shine:.4}); }
    if(o.glow) S.ell([s*.12*b*k,.07*k,.12*k],[.04,.04,.04],o.glow,{glow:1,rings:5,seg:8});
    if(o.draw) o.draw(S,s,k);
    xfGroup(S,m,[0,0,0],mkRot(0,0,s*lift*.7),a.sh); } }
function hood(S,col,tr,o){ o = o||{}; S.sheet(14,8,(u,v)=>{ const a = -2.35+u*4.7, r = .3+.02*sin(v*PI), top = 2.36+(o.pt||0)*(1-Math.abs(a)/2.35); const y = v<.5?top-(1-cos(v*PI))*.16:2.2-(v-.5)*.95, rr = v<.5?r*sin(v*PI*.999+.02):r*(1+(v-.5)*.35); return [sin(a)*rr*(o.w||1),y,-cos(a)*rr*1.05-.02+(Math.abs(a)>2?.06:0)]; },(u,v)=>u<.07||u>.93?(tr||col):col); S.ell([0,2.08,-.03],[.25,.26,.25],o.dark||'#0a0709',{rings:8,seg:14}); }
/* ---------- оружие: рисуется вдоль +Y от рукояти, затем вкладывается в кисть ---------- */
function weapon(B,side,fn,o){ const S = B.S, a = B.arm[side], d = side==='R'?B.P.wR:B.P.wL, m = S.faces.length; fn(S); const y = norm(d); let x = cross(y,[0,1,.0001]); if(len(x)<.05) x = [1,0,0]; x = norm(x); let z = norm(cross(x,y)); if(o&&o.up){ } const R = v => add(add(mul(x,v[0]),mul(y,v[1])),mul(z,v[2])); xfGroup(S,m,[0,0,0],R,add(a.hand,mul(a.dir,.06))); return p => add(R(p),add(a.hand,mul(a.dir,.06))); }
function blade(S,L,w,col,edge,o){ o = o||{}; const c = o.curve||0, y0 = o.y0||.1, n = 8, at = u => [0,y0+L*u,c*u*u], hw = u => u>.86?w*(1-(u-.86)/.14):w*(1-.18*u)*(o.bulge?1+o.bulge*sin(u*PI):1), th = .022;
  for(const s of SIDES){ S.sheet(2,n,(u,v)=>{ const p = at(v), q = (u-.5)*2*hw(v); return [s*th*(1-Math.abs(u-.5)*2)*(v>.97?0:1),p[1],p[2]+q]; },(u,v)=>Math.abs(u-.5)<.01?col:(o.runes&&Math.floor(v*8)%2===0&&u<.5?o.runes:edge),{shine:.85,glow:o.glow}); }
  if(o.core) S.loft([.04,.3,.55,.78].map(at),[[th*1.25,w*.15],[th*1.35,w*.17],[th*1.2,w*.13],[.003,.003]],o.core,{glow:1,seg:6,x:[1,0,0]});
  S.loft([[0,-.16,0],[0,.06,0]],[.026,.03],o.grip||'#2a1a14',{seg:8}); S.ell([0,-.19,0],[.042,.042,.042],o.pom||col,{rings:5,seg:8,shine:.8});
  if(!o.noGuard) S.loft([[0,.08,-w*(o.gw||2.3)],[0,.06,0],[0,.08,w*(o.gw||2.3)]],[.014,.04,.014],o.guard||'#c9a24b',{seg:8,shine:.8}); }
function staff(S,L,col,tr,top){ S.loft([[0,-L*.48,0],[0,0,0],[0,L*.52,0]],[.03,.034,.03],col,{seg:8,shine:.3}); for(const y of [-.12,.12,L*.4]) S.tube([0,y,0],[0,y+.05,0],.046,.046,tr,{seg:10,shine:.8}); S.cone([0,-L*.48,0],[0,-L*.48-.1,0],.035,tr,{seg:7,shine:.7}); const m = S.faces.length; top(S); xfGroup(S,m,[0,0,0],v=>v,[0,L*.52,0]); }
function axeHead(S,y,w,h,col,edge,o){ o = o||{}; for(const s of (o.double?SIDES:[1])) for(const q of SIDES) S.sheet(5,5,(u,v)=>{ const z = .03+w*Math.pow(u,.9), f = (h*.18+(h*.5-h*.18)*u*u+(u*u)*.05), yy = (v-.5)*2*f; return [q*.035*(1-u),y+yy+(.5-Math.abs(v-.5))*0-.04*u*s*0,s*(z+.05*u*cos((v-.5)*PI))]; },(u,v)=>u>.75?edge:col,{shine:.8}); S.tube([0,y-.12,0],[0,y+.12,0],.06,.06,col,{seg:10,shine:.7}); }
function hammer(S,y,w,r,col,tr,o){ o = o||{}; const m = S.faces.length; S.loft([[0,0,-w],[0,0,-w*.8],[0,0,-w*.45],[0,0,w*.45],[0,0,w*.8],[0,0,w]],[r*.9,r*1.1,r*.8,r*.8,r*1.1,r*.9],(u)=>u<.18||u>.82?tr:col,{seg:8,shine:.65}); if(o.glow) for(const s of SIDES) S.ell([0,0,s*w],[r*.5,r*.5,.04],o.glow,{glow:1,rings:5,seg:10}); if(o.glow) S.box([0,0,0],[r*1.75,r*.3,w*.7],o.glow,{glow:1}); xfGroup(S,m,[0,0,0],v=>v,[0,y,0]); }
function shield(S,w,h,col,tr,o){ o = o||{}; S.sheet(8,9,(u,v)=>{ const x = (u-.5)*2, y = (v-.5)*2, k = o.round?Math.sqrt(Math.max(0,1-y*y)):(y>.1?1-Math.pow(Math.max(0,(y-.1)/.9),1.7):1); return [x*w*k,-y*h,.12*(1-x*x)*(1-y*y*.6)]; },(u,v)=>u<.1||u>.9||v<.09||v>.91||(o.cross&&Math.abs(u-.5)<.08)?tr:(o.two&&(u>.5)!==(v>.5)?o.two:col),{shine:.6}); S.ell([0,0,.13],[.07,.09,.04],tr,{rings:6,seg:10,shine:.8}); if(o.gem) S.ell([0,0,.165],[.04,.05,.03],o.gem,{glow:1,rings:5,seg:8}); }
function gun(S,o){ const c = o.col||'#3a3d44', tr = o.trim||'#c9a24b', wd = o.wood||'#5a3520', L = o.L||1.0, r = o.r||.045;            /* ствол вдоль +Y */
  S.loft([[0,.1,.02],[0,L*.5,.02],[0,L,.02]],[r*1.25,r,r*.95],c,{seg:12,shine:.75}); S.tube([0,L-.02,.02],[0,L+.05,.02],r*1.5,r*1.5,tr,{seg:12,shine:.8}); S.tube([0,L+.051,.02],[0,L+.056,.02],r*.9,r*.9,'#050505',{seg:10});
  if(o.barrels) for(let i=1;i<o.barrels;i++){ S.loft([[i*.07-.035,.1,.02],[i*.07-.035,L,.02]],[r,r*.95],c,{seg:10,shine:.75}); }
  S.obox([0,-.1,0],[0,.32,0],r*2.6,r*3.6,mixc(c,'#000000',.2),{shine:.6}); S.loft([[0,.18,-.05],[0,L*.62,-.035]],[[.05,.045],[.04,.035]],wd,{seg:10,shine:.35});
  S.loft([[0,-.1,-.01],[0,-.28,-.05],[0,-.5,-.1]],[[.04,.05],[.035,.065],[.045,.1]],wd,{seg:10,shine:.35}); S.loft([[0,-.02,-.04],[0,-.08,-.17]],[.03,.028],wd,{seg:8});
  for(const y of [.1,L*.36,L*.7]) S.tube([0,y,.02],[0,y+.035,.02],r*1.5,r*1.5,tr,{seg:12,shine:.8});
  if(o.scope){ S.tube([0,.0,.14],[0,.36,.14],.035,.042,'#24262c',{seg:10,shine:.7}); S.ell([0,.365,.14],[.034,.01,.034],o.scope,{glow:1,rings:4,seg:8}); for(const y of [.08,.28]) S.box([0,y,.09],[.025,.03,.09],tr); }
  if(o.mag) S.obox([0,.16,-.05],[0,.1,-.26],.05,.09,mixc(c,'#000000',.3),{shine:.5}); }
/* ---------- магия и блеск ---------- */
function flame(S,c,r,h,t,cols,n){ n = n||5; for(let i=0;i<n;i++){ const a = i/n*TAU+t*2.2, q = .6+.4*sin(t*9+i*2.1), b = add(c,[cos(a)*r*.5,0,sin(a)*r*.5]); S.loft([b,add(b,[cos(a+1)*r*.35,h*.45*q,sin(a+1)*r*.35]),add(c,[sin(t*7+i)*r*.4,h*q,cos(t*6+i)*r*.4])],[r*.5,r*.38,.004],cols[i%cols.length],{glow:1,seg:6}); } }
function orb(S,c,r,t,c1,c2,sp){ S.ell(c,[r*.62,r*.62,r*.62],c2,{glow:1,rings:6,seg:10}); for(let i=0;i<(sp||5);i++){ const a = t*3+i*TAU/(sp||5), b = t*2+i*1.7; const p = add(c,[cos(a)*r*1.25*cos(b*.6),sin(b)*r,sin(a)*r*1.25]); S.ell(p,[r*.2,r*.2,r*.2],c1,{glow:1,rings:4,seg:6}); } S.ring(c,r*1.25,r*.07,c1,{glow:1,n:14,axis:'z',phase:t}); }
function crystal(S,b,tp,r,col,o){ const m = lerp(b,tp,.6); S.loft([b,m,tp],[r*.7,r,.003],col,Object.assign({seg:6,shine:.9},o||{})); }
function motes(S,t,R,n,col,r,hg){ for(let i=0;i<n;i++){ const ph = ((t*.2546+i/n)%1+1)%1, a = i*2.4+ph*2; G(S,[cos(a)*R*(1-.3*ph),.15+ph*(hg||2.2),sin(a)*R*(1-.3*ph)],r*sin(ph*PI)+.004,col); } }
function strikeFx(B,c,t){                  /* вспышка удара и след навыка */
  const S = B.S, P = B.P, rp = P.rp, k = rp.kind, p = rp.p||0; if(k!=='attack'&&k!=='cast') return; const [c1,c2] = c.col;
  const hs = c.rangedGun?[]:(c.fxL?[B.arm.L]:(k==='cast'?[B.arm.R,B.arm.L]:[B.arm.R]));
  if(k==='cast') for(const a of hs){ const q = add(a.hand,mul(a.dir,.08)); G(S,q,.05+.1*P.fx,c1); G(S,q,.03+.055*P.fx,c2); for(let i=0;i<5;i++){ const u = ((p*3+i/5)%1), an = i*1.9+p*9; G(S,add(q,[cos(an)*(.3-.26*u),sin(an*1.3)*(.3-.26*u),sin(an)*(.3-.26*u)]),.03*P.fx,c1); } }
  if(k==='attack'&&c.ranged&&!c.rangedGun){ const q = add(B.arm.R.hand,mul(B.arm.R.dir,.1)); G(S,q,.04+.12*P.hit,c1); }
  if(k==='cast'&&p>.5){ const u = (p-.5)/.4; if(u<1) floorFx(S,()=>{ S.ring([0,.02,0],.3+1.05*E_out(u),.07*(1-u)+.012,c1,{glow:1,n:34}); S.ring([0,.02,0],.15+.75*E_out(u),.04*(1-u)+.01,c2,{glow:1,n:28}); for(let i=0;i<8;i++){ const a = i/8*TAU+.2, r = .25+1.0*E_out(u); S.cone([cos(a)*r,0,sin(a)*r],[cos(a)*(r+.06),.4*(1-u)+.02,sin(a)*(r+.06)],.05*(1-u)+.008,c1,{glow:1,seg:5}); } }); }
}
function muzzle(B,tip,c){ const P = B.P, S = B.S; if(P.rp.kind==='idle'||P.rp.kind==='walk') return; const k = B.c.att==='burst'&&P.rp.kind==='attack'?Math.max(bell(P.rp.p,.3,.04),bell(P.rp.p,.5,.04),bell(P.rp.p,.7,.04)):bell(P.rp.p,.44,.06); if(k<.05) return; const d = P.wR; G(S,tip,.07+.1*k,c[1]); for(let i=0;i<7;i++){ const a = i/7*TAU, v = add(mul(d,.5),[cos(a)*.22,sin(a)*.22,0]); S.cone(tip,add(tip,mul(v,.9*k)),.05*k+.01,i%2?c[0]:c[1],{glow:1,seg:5}); } S.cone(tip,add(tip,mul(d,.85*k)),.09*k+.01,c[0],{glow:1,seg:6}); }

/* ---------- регистрация ---------- */
const REG = {};
function hero(id,cfg,look){
  REG[id] = {cfg,look};
  const st = IDLE[cfg.style], c = Object.assign({b:1,l:1,att:'slash',casts:['raise','point','roar','slam'],col:['#ffffff','#ffffff']},cfg); c.I = Object.assign({},st,cfg.idle||{}); c.gunlike = !!st.fore; if(c.gunlike) c.rangedGun = true;
  CN[id] = c.casts.length; if(!ANIM[id]) ANIM[id] = []; ANIM[id] = [{kind:'attack',p:.3},{kind:'attack',p:.5},{kind:'walk',p:.25},{kind:'walk',p:.75},{kind:'cast',slot:0,p:.5}];
  MODELS[id] = (S,d,t,pose) => {
    t = t||0; const rp = rigResolve(pose,t,id,c.casts.length), P = poseOf(c,rp,t), k0 = S.sc, m0 = S.faces.length; S.sc = k0*(c.scale||1);
    try { look(S,c,P,t,d||{},L => body(S,c,P,t,L)); strikeFx(S._B||{S,P,arm:{R:{hand:[0,0,0],dir:[0,0,1]},L:{hand:[0,0,0],dir:[0,0,1]}}},c,t); } finally { S.sc = k0; }
    if(P.yaw){ const R = mkRot(0,P.yaw,0); xfGroup(S,m0,[0,0,0],R); }
    const sk = d&&d.skinId?String(d.skinId).split('+')[0]:'', X = root.__SKX; if(X&&X[sk]) X[sk](S,t);
  };
}
const use = (S,B) => (S._B = B);
H.kit.v2 = {REG,hero,use,A,IDLE,body,head,robe,cape,skirt,belt,plate,pads,hood,weapon,blade,staff,axeHead,hammer,shield,gun,flame,orb,crystal,motes,muzzle,strand,spikes,horn,mixc};
})();
