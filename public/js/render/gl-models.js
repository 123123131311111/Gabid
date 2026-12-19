/* =========================================================
   DotaSense 0.11.0 — модели на видеокарте (WebGL2).
   Сетки считает mesh-worker.js, здесь они плавно «перетекают» из кадра в кадр прямо в шейдере:
   поэтому анимации идут с полной частотой экрана, а поворот бойца не «щёлкает» по 16 углам.
   Все видимые юниты рисуются одним проходом в общий атлас, игра берёт из него картинки.
   Если WebGL2 нет — остаётся прежний программный рендер из hero3d.js.
   ========================================================= */
(function(){
'use strict';
if(!window.Hero3D || !Hero3D.buildMesh) return;
const H = Hero3D, VER = (document.currentScript && /\?.*/.exec(document.currentScript.src) || [''])[0];
const LIVE_DT = 1/15, D = 9, TAU = Math.PI*2;
const qs = (() => { try { return new URLSearchParams(location.search); } catch(e){ return new URLSearchParams(''); } })();
let cv, gl, offs = false, SOFT = false, maxTex = 4096;
function boot(){
  if(qs.get('gl') === '0') return false;
  const opt = {alpha:true, premultipliedAlpha:true, antialias:false, depth:false, stencil:false, preserveDrawingBuffer:false, powerPreference:'high-performance'};
  try { if(typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.transferToImageBitmap){ cv = new OffscreenCanvas(64,64); gl = cv.getContext('webgl2',opt); offs = !!gl; } } catch(e){ gl = null; }
  if(!gl){ cv = document.createElement('canvas'); cv.width = cv.height = 64; opt.preserveDrawingBuffer = true; gl = cv.getContext('webgl2',opt); offs = false; }
  if(!gl) return false;
  const ex = gl.getExtension('WEBGL_debug_renderer_info');
  const name = ex ? String(gl.getParameter(ex.UNMASKED_RENDERER_WEBGL)) : '';
  SOFT = /swiftshader|llvmpipe|basic render|software/i.test(name);
  maxTex = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  return true;
}
if(!boot()) return;

/* ---------- шейдеры ---------- */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 p0; layout(location=1) in vec3 n0;
layout(location=2) in vec3 p1; layout(location=3) in vec3 n1;
layout(location=4) in vec3 p2; layout(location=5) in vec3 n2;
layout(location=6) in vec4 col;
uniform vec3 k; uniform vec4 rot; uniform vec4 cam; uniform vec4 vp; uniform float shadow; uniform float bob;
out vec3 vN; out vec4 vC; out vec3 vM; out vec3 vW;
void main(){
  vec3 a=p0/4096., b=p1/4096., c=p2/4096.;
  float kk=k.x; if(distance(a,b)>.75) kk=step(.5,kk);       /* частица «перепрыгнула» — не тянем её через экран */
  vec3 p=mix(a,b,kk); vec3 n=mix(n0,n1,kk);
  if(k.y>0.){ float f=k.y; if(distance(p,c)>2.4) f=step(.5,f); p=mix(p,c,f); n=mix(n,n2,f); }
  vM=p; p.y+=bob;
  vec3 q=vec3(p.x*rot.x-p.z*rot.y, p.y, p.x*rot.y+p.z*rot.x);
  vec3 m=vec3(n.x*rot.x-n.z*rot.y, n.y, n.x*rot.y+n.z*rot.x);
  if(shadow>0.){ float h=max(q.y,0.); q=vec3(q.x+h*.62, .01, q.z-h*.34); }
  vW=q;
  float py=q.y-1.3;
  vec3 e=vec3(q.x, py*rot.z-q.z*rot.w, py*rot.w+q.z*rot.z);
  vN=vec3(m.x, m.y*rot.z-m.z*rot.w, m.y*rot.w+m.z*rot.z);
  float dd=${D.toFixed(1)}-e.z;
  vec2 s=vec2(cam.x+e.x*cam.z/dd, cam.y-e.y*cam.z/dd);
  vC=col;
  gl_Position=vec4((s.x/vp.x*2.-1.)*dd, (1.-s.y/vp.y*2.)*dd, (dd-9.)*.09*dd, dd);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec4 vC; in vec3 vM; in vec3 vW;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oG;
uniform float shadow, time, detail, flash; uniform vec3 rimC; uniform vec3 look;
float h3(vec3 p){ p=fract(p*.3183099+vec3(.1,.2,.3)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  if(shadow>0.){ oC=vec4(0.,0.,.02,shadow*(1.-smoothstep(1.2,3.4,length(vW.xz))*.6)); oG=vec4(0.); return; }
  vec3 base=vC.rgb;
  if(vC.a>.99){
    float fl=.9+.1*sin(time*9.+vM.x*9.+vM.y*7.);
    float hot=dot(base,vec3(.3,.5,.2));
    vec3 g=base*1.0+.02+.16*hot*hot; oC=vec4(g*fl,1.); oG=vec4(base*fl*look.y,1.); return;
  }
  float sh=vC.a/.784; vec3 N=normalize(vN); if(N.z<0.) N=-N;
  float a=vn(vM*5.), b=vn(vM*17.);
  if(detail>0.){
    float e=.035; float b1=vn((vM+vec3(e,0,0))*17.), b2=vn((vM+vec3(0,e,0))*17.);
    N=normalize(N+vec3(b-b1,b-b2,0.)*mix(.26,.07,sh)*detail);
  }
  float metal=smoothstep(.36,.62,sh);
  vec3 alb=pow(base,vec3(2.1));
  alb*=mix(.74+.36*a+.22*b, .80+.22*a+.12*b, metal);
  if(detail>.3){
    /* ткань — переплетение нитей, кожа — поры, металл — царапины и потёртые светлые грани */
    float wv=sin(vM.x*210.+vM.z*90.)*sin(vM.y*210.); float cloth=(1.-metal)*smoothstep(.0,.25,.32-sh);
    alb*=1.+wv*.10*cloth;
    float scr=smoothstep(.80,.97,vn(vec3(vM.x*9.+vM.y*34.,vM.y*7.-vM.z*30.,vM.z*11.)))*metal;
    alb=mix(alb,alb*1.9+.05,scr*.55); float grime=smoothstep(.35,.8,vn(vM*3.1+7.))*smoothstep(1.5,.1,vM.y);
    alb*=1.-.34*grime; alb*=.9+.2*smoothstep(.2,2.3,vM.y);
  }
  vec3 L=normalize(vec3(-.5,.68,.56)), F=normalize(vec3(.82,.1,.42)), R=normalize(vec3(.25,.45,-.95));
  float key=max(0.,(dot(N,L)+.16)/1.16), fil=max(0.,dot(N,F)), rim=pow(max(0.,dot(N,R)),1.2);
  float fr=pow(1.-max(0.,N.z),3.); float curv=clamp(length(fwidth(N))*1.4,0.,1.);
  float ao=mix(.5,1.,smoothstep(-.1,1.25,vM.y))*mix(.72,1.,smoothstep(-.9,.35,N.y));
  vec3 amb=mix(vec3(.10,.085,.11),vec3(.26,.31,.40),N.y*.5+.5);
  vec3 c=alb*(1.-metal*.35)*(amb*ao*1.25+key*vec3(1.58,1.36,1.14)*mix(ao,1.,.5)+fil*vec3(.16,.24,.42));
  vec3 Hv=normalize(L+vec3(0,0,1)); float ndh=max(0.,dot(N,Hv));
  float sp=pow(ndh,mix(14.,64.,metal))*mix(.10,1.25,metal)*(sh+.15);
  c+=sp*mix(vec3(1.,.95,.86),alb*2.6+.12,metal)*(.75+.5*b);
  float sky=smoothstep(-.15,.55,N.y+.25*(a-.5)), hor=exp(-pow((N.y-.02)*7.,2.));
  c+=metal*alb*(sky*vec3(.52,.62,.8)+.1)*1.1; c-=metal*hor*alb*.35;
  c+=metal*curv*alb*.9*detail;
  c+=(rim*.82+fr*.40)*mix(vec3(.42,.5,.66),rimC,.62)*(.35+.65*ao)*look.x;
  c=c*look.z; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c=pow(clamp(c,0.,1.),vec3(1./2.15));
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16);
  c=mix(c,vec3(1.,.93,.85),flash);
  oC=vec4(clamp(c,0.,1.),1.); oG=vec4(0.,0.,0.,1.);
}`;
const VQ = `#version 300 es
precision highp float; out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FB = `#version 300 es
precision mediump float; in vec2 uv; out vec4 o; uniform sampler2D tx; uniform vec2 dir; uniform vec2 lim;
void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-4;i<=4;i++){ float g=exp(-float(i*i)/7.); vec2 q=uv+dir*float(i); s+=texture(tx,min(q,lim))*g; w+=g; } o=s/w; }`;
const FC = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D tc, tg, tg2; uniform vec2 px; uniform float ol; uniform float gk;
void main(){
  vec4 c=texture(tc,uv); vec3 g=texture(tg,uv).rgb*.85+texture(tg2,uv).rgb*1.15; 
  if(ol>0.){ float m=max(max(texture(tc,uv+vec2(px.x,0)).a,texture(tc,uv-vec2(px.x,0)).a),max(texture(tc,uv+vec2(0,px.y)).a,texture(tc,uv-vec2(0,px.y)).a));
    float e=smoothstep(.55,1.,m)*(1.-c.a); c=vec4(c.rgb,max(c.a,e*ol)); }
  vec3 gw=g*gk; o=vec4(min(c.rgb+gw*(1.-c.rgb*.55),vec3(1.)), max(c.a, max(gw.r,max(gw.g,gw.b))*.25));
}`;
function prog(v,f){
  const p = gl.createProgram();
  for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){ const h = gl.createShader(t); gl.shaderSource(h,s); gl.compileShader(h);
    if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p,h); }
  gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(let i=0;i<n;i++){ const a = gl.getActiveUniform(p,i); u[a.name] = gl.getUniformLocation(p,a.name); }
  return {p,u};
}
let PM, PB, PC, lost = false, MS = 4;
function initGL(){
  PM = prog(VS,FS); PB = prog(VQ,FB); PC = prog(VQ,FC);
  MS = SOFT ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES)|0);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
}
try { initGL(); } catch(err){ console.warn('GL модели недоступны:', err.message); return; }

/* ---------- кадровые буферы ---------- */
function tex(w,h){ const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
  for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,a,b); return t; }
function fbTex(t){ const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return f; }
function rb(fmt,w,h,at){ const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,r); if(MS) gl.renderbufferStorageMultisample(gl.RENDERBUFFER,MS,fmt,w,h); else gl.renderbufferStorage(gl.RENDERBUFFER,fmt,w,h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,at,gl.RENDERBUFFER,r); return r; }
function target(w,h){
  const T = {w,h}; T.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,T.fb);
  T.r = [rb(gl.RGBA8,w,h,gl.COLOR_ATTACHMENT0), rb(gl.RGBA8,w,h,gl.COLOR_ATTACHMENT1), rb(gl.DEPTH_COMPONENT24,w,h,gl.DEPTH_ATTACHMENT)];
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  T.tc = tex(w,h); T.fc = fbTex(T.tc); T.tg = tex(w,h); T.fg = fbTex(T.tg);
  const a = Math.max(1,w>>2), b = Math.max(1,h>>2), c = Math.max(1,w>>4), d = Math.max(1,h>>4);
  T.b = [[a,b],[a,b],[c,d],[c,d]].map(([x,y]) => { const t = tex(x,y); return {w:x,h:y,t,f:fbTex(t)}; });
  return T;
}
function freeTarget(T){ gl.deleteFramebuffer(T.fb); T.r.forEach(r=>gl.deleteRenderbuffer(r)); [T.tc,T.tg].forEach(t=>gl.deleteTexture(t)); [T.fc,T.fg].forEach(f=>gl.deleteFramebuffer(f)); T.b.forEach(b=>{gl.deleteTexture(b.t);gl.deleteFramebuffer(b.f);}); }
function quad(P,fb,w,h){ gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.viewport(0,0,w,h); gl.useProgram(P.p); }
function finish(T,w,h,outline,glowK){           /* антиалиасинг → свечение → итог на холст w×h */
  gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disableVertexAttribArray(0);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.fb);
  const y0 = T.h-h;
  for(const [at,f] of [[gl.COLOR_ATTACHMENT0,T.fc],[gl.COLOR_ATTACHMENT1,T.fg]]){ gl.readBuffer(at); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,f); gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST); }
  for(let i=0;i<8;i++) gl.disableVertexAttribArray(i);
  gl.activeTexture(gl.TEXTURE0);
  const pass = (src,sw,sh,dst,dx,dy) => { const x = Math.ceil(w*dst.w/T.w), y = Math.ceil(h*dst.h/T.h);
    quad(PB,dst.f,dst.w,dst.h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0,0,Math.min(dst.w,x+2),Math.min(dst.h,y+2)); gl.bindTexture(gl.TEXTURE_2D,src); gl.uniform1i(PB.u.tx,0); gl.uniform2f(PB.u.dir,dx/sw,dy/sh); gl.uniform2f(PB.u.lim,1,1); gl.drawArrays(gl.TRIANGLES,0,3); gl.disable(gl.SCISSOR_TEST); };
  const [b0,b1,b2,b3] = T.b;
  pass(T.tg,b0.w,b0.h,b1,.8,0); pass(b1.t,b0.w,b0.h,b0,0,.8); pass(b0.t,b2.w,b2.h,b3,.8,0); pass(b3.t,b2.w,b2.h,b2,0,.8);
  if(cv.width !== w || cv.height !== h){ cv.width = w; cv.height = h; }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,T.w,T.h); gl.useProgram(PC.p);
  gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
  [T.tc,b0.t,b2.t].forEach((t,i) => { gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,t); });
  gl.uniform1i(PC.u.tc,0); gl.uniform1i(PC.u.tg,1); gl.uniform1i(PC.u.tg2,2); gl.uniform2f(PC.u.px,1/T.w,1/T.h); gl.uniform1f(PC.u.ol,outline); gl.uniform1f(PC.u.gk,glowK);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST);
}
function snapshot(){ return offs ? cv.transferToImageBitmap() : cv; }

/* ---------- сетки ---------- */
const buf = (t,d) => { const b = gl.createBuffer(); gl.bindBuffer(t,b); gl.bufferData(t,d,gl.STATIC_DRAW); return b; };
function upload(m,ref){
  const f = {nV:m.nV, vb:buf(gl.ARRAY_BUFFER,m.pos), prefix:m.prefix};
  if(m.same && ref){ f.tp = ref.tp; }
  else { f.tp = {cb:buf(gl.ARRAY_BUFFER,m.col), ib:buf(gl.ELEMENT_ARRAY_BUFFER,m.idx), n:m.idx.length, ty:m.idx.BYTES_PER_ELEMENT===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT, by:m.idx.BYTES_PER_ELEMENT}; }
  return f;
}
function dropFrame(f,keep){ if(!f) return; gl.deleteBuffer(f.vb); if(f.tp !== keep && !f.tp.dead){ f.tp.dead = true; gl.deleteBuffer(f.tp.cb); gl.deleteBuffer(f.tp.ib); } }
const bindDyn = (loc,f) => { gl.bindBuffer(gl.ARRAY_BUFFER,f.vb); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,3,gl.SHORT,false,12,0); gl.enableVertexAttribArray(loc+1); gl.vertexAttribPointer(loc+1,3,gl.BYTE,true,12,8); };
/* общий префикс индексов, в пределах которого кадры можно смешивать */
const common = (a,b,ref) => a.tp===b.tp ? a.tp.n : Math.min(a===ref||a.tp===ref.tp?ref.tp.n:a.prefix, b===ref||b.tp===ref.tp?ref.tp.n:b.prefix);
let CU = null;                     /* программа, которой сейчас рисуем (null — обычная) */
function drawMorph(a,b,c,k,kf,ref){
  const U = CU || PM.u;
  if(c){ const n0 = common(b,c,ref), n1 = common(a,c,ref); if(Math.min(n0,n1) < 60) c = null; }
  if(!c) kf = 0;
  let n = common(a,b,ref); if(c) n = Math.min(n,common(a,c,ref),common(b,c,ref));
  bindDyn(0,a); bindDyn(2,b); bindDyn(4,c||a);
  const part = (f,from,cnt) => { gl.bindBuffer(gl.ARRAY_BUFFER,f.tp.cb); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6,4,gl.UNSIGNED_BYTE,true,0,0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,f.tp.ib); gl.drawElements(gl.TRIANGLES,cnt,f.tp.ty,from*f.tp.by); };
  if(n > 0){ gl.uniform3f(U.k,k,kf,0); part(k<.5?a:b,0,n); }
  const f = k<.5?a:b; if(f.tp.n > n){ bindDyn(0,f); bindDyn(2,f); bindDyn(4,f); gl.uniform3f(U.k,0,0,0); part(f,n,f.tp.n-n); }
}

/* ---------- поток и набор клипов ---------- */
let wk = null, wkBad = false;
const SETS = new Map(), LIVES = new Map();
const hex = c => { const v = H.kit.rgb(c||'#ffffff'); return [v[0]/255,v[1]/255,v[2]/255]; };
function worker(){
  if(wk || wkBad) return wk;
  try {
    wk = new Worker('./js/render/mesh-worker.js' + VER);
    wk.onmessage = onMsg; wk.onerror = e => { console.warn('mesh-worker:', e.message); wkBad = true; wk = null; };
  } catch(e){ wkBad = true; wk = null; }
  return wk;
}
function onMsg(e){
  const d = e.data; if(lost) return;
  if(d.t === 'bad'){ console.warn('модель', d.key, d.msg); if(d.live){ const L = LIVES.get(d.key); if(L) L.bad = true; } return; }
  if(d.t === 'frame'){
    const s = SETS.get(d.key); if(!s) return;
    const f = upload(d.m,s.ref); if(!s.ref) s.ref = f; if(d.m.ext) s.ext = d.m.ext;
    const c = s.clips[d.c] || (s.clips[d.c] = {n:d.n, f:[]}); c.f[d.i] = f; c.got = (c.got||0)+1;
  } else if(d.t === 'live'){
    const L = LIVES.get(d.key); if(!L || d.gen !== L.gen) return;
    const f = upload(d.m,L.ref); if(!L.ref) L.ref = f; if(d.m.ext) L.ext = d.m.ext;
    L.f.push({at:d.at, f}); L.f.sort((a,b) => a.at-b.at); L.wait--;
    while(L.f.length > 7){ const o = L.f.shift(); if(o.f !== L.ref) dropFrame(o.f,L.ref.tp); }
  }
}
const IDLE_T = TAU/1.6, N_IDLE = 16, N_WALK = 12, N_ATK = 16, N_CAST = 12;
function castCount(id){ if(H.kit.CN && H.kit.CN[id]) return H.kit.CN[id]; const g = H.kit.GA[id]; return g && g.casts ? g.casts.length : (H.hasAnim(id) ? 4 : 0); }
function clipSet(def,lod){                /* lod 'idle' — только дыхание (для меню) */
  const key = def.id+'|'+(def.skinId||'')+(lod?'|'+lod:'');
  let s = SETS.get(key); if(s){ s.used = frameNo; return s; }
  if(!worker()) return null;
  const NI = lod === 'idle' ? 8 : N_IDLE; s = {key, clips:{}, ref:null, ext:null, used:frameNo, rim:hex(def.color2||def.color)}; SETS.set(key,s);
  const fr = [{c:'idle',i:0,n:NI,t:.2,pose:{kind:'idle'}}], an = H.hasAnim(def.id), P = !!H.kit.ANIM[def.id];
  const still = def.id.indexOf('mon_')===0 && !P;
  if(!still) for(let i=1;i<NI;i++) fr.push({c:'idle',i,n:NI,t:.2+i/NI*IDLE_T,pose:{kind:'idle'}}); else fr[0].n = 1;
  if(an && lod !== 'idle'){
    for(let i=0;i<N_WALK;i++) fr.push({c:'walk',i,n:N_WALK,t:.2+i/N_WALK*.9,pose:{kind:'walk',p:i/N_WALK}});
    for(let i=0;i<=N_ATK;i++) fr.push({c:'attack',i,n:N_ATK+1,t:.2+i/N_ATK*.9,pose:{kind:'attack',p:i/N_ATK}});
    for(let c=0;c<castCount(def.id);c++) for(let i=0;i<=N_CAST;i++) fr.push({c:'cast'+c,i,n:N_CAST+1,t:.2+i/N_CAST*.9,pose:{kind:'cast',slot:c,p:i/N_CAST}});
  }
  const d2 = {id:def.id, skinId:def.skinId, color:def.color, color2:def.color2};
  wk.postMessage({t:'clips', key, def:d2, det: SOFT ? .4 : .62, frames:fr});
  if(SETS.size > (s.key.endsWith('|idle')?74:40)){ let old = null; for(const q of SETS.values()) if(q !== s && (!old || q.used < old.used)) old = q; if(old && frameNo-old.used > 600){ freeSet(old); SETS.delete(old.key); } }
  return s;
}
function freeSet(s){ const keep = s.ref && s.ref.tp; for(const c of Object.values(s.clips)) c.f.forEach(f => dropFrame(f,keep)); if(keep && !keep.dead){ keep.dead = true; gl.deleteBuffer(keep.cb); gl.deleteBuffer(keep.ib); } }

/* ---------- атлас поля боя ---------- */
let frameNo = 0, AT = null, REQ = [], bmp = null, lastMs = 0, scaleNow = 1;
let Q = window.__glq || (SOFT ? .7 : 1);
const ST = new WeakMap();
const PITCH = H._pitch, CP = Math.cos(PITCH), SP = Math.sin(PITCH);
function metaOf(s,radius){
  const k = 'm'+radius; if(s[k]) return s[k];
  const e = s.ext; if(!e) return null;
  const maxY = Math.min(e.y,3.6), maxR = Math.min(e.r,1.8), ppu = Math.min(radius*3.5/maxY, radius*2.3/maxR);
  const aR = Math.min(e.r,2.2)+.55, aY = maxY+.95, dd0 = D+1.3*SP;
  const W = Math.ceil(2*aR*ppu*1.2+14+ppu*.8), down = aR*ppu*SP*1.15+10, Hc = Math.ceil(aY*ppu*CP*1.12+aR*ppu*.35+down+6);
  return s[k] = {ppu, W, H:Hc, ax:Math.round(W/2-ppu*.35), ay:Math.round(Hc-down), dd0};
}
const pick = (c,x,loop) => { const n = c.n; x = loop ? ((x%n)+n)%n : Math.max(0,Math.min(n-1,x)); const i = Math.floor(x), j = loop ? (i+1)%n : Math.min(n-1,i+1);
  let a = c.f[i], b = c.f[j]; if(!a || !b){ let best = null; for(let d=0; d<n && !best; d++) best = c.f[((i-d)%n+n)%n] || c.f[(i+d)%n]; a = a||best; b = b||best; } return a && b ? {a,b,k:x-i} : null; };
function frameOf(s,anim,time){
  let name = 'idle', x = 0, loop = true, c;
  if(anim){
    name = anim.kind === 'cast' ? 'cast'+(anim.slot|0) : anim.kind;
    c = s.clips[name]; if(anim.kind === 'cast' && !c){ const n = castCount(s.key.split('|')[0]); if(n){ name = 'cast'+((anim.slot|0)%n); c = s.clips[name]; } }
    if(c && c.got){ loop = anim.kind === 'walk'; x = loop ? anim.p*c.n : anim.p*(c.n-1); const r = pick(c,x,loop); if(r){ r.name = name; return r; } }
    name = 'idle';
  }
  c = s.clips.idle; if(!c) return null; x = (time%IDLE_T)/IDLE_T*c.n; const r = pick(c,c.n>1?x:0,c.n>1); if(r) r.name = name; return r;
}
/* начало кадра: игра перечисляет видимых юнитов через request(), затем commit() рисует всех разом */
function begin(scale){ frameNo++; REQ.length = 0; scaleNow = scale; }
function request(owner,def,radius,facing,time,anim,flash){
  if(lost) return null;
  const s = clipSet(def); if(!s || !s.ref) return null;
  radius = Math.round(radius||24); const m = metaOf(s,radius); if(!m) return null;
  let st = ST.get(owner); const now = time;
  if(!st || st.key !== s.key){ ST.set(owner, st = {key:s.key, yaw:facing, t:now, name:'', fade:0, from:null, spr:{}, seed:Math.random()*9}); }
  const dt = Math.max(0,Math.min(.1,now-st.t)); st.t = now;
  let df = facing-st.yaw; df = Math.atan2(Math.sin(df),Math.cos(df)); st.yaw += df*(1-Math.exp(-16*dt));
  const fr = frameOf(s,anim,time+st.seed); if(!fr) return null;
  if(fr.name !== st.name){ if(st.last){ st.from = st.last; st.fade = 1; } st.name = fr.name; }
  st.last = fr.k<.5?fr.a:fr.b; if(st.fade > 0) st.fade = Math.max(0,st.fade-dt/(fr.name.startsWith('cast')||fr.name==='attack'?.09:.16));
  const q = st.spr; q.m = m; q.s = s; q.fr = fr; q.from = st.fade>0?st.from:null; q.kf = st.fade; q.yaw = st.yaw-Math.PI/2; q.flash = flash||0; q.time = time;
  q.ax = m.ax; q.ay = m.ay; q.w = m.W; q.h = m.H; q.gl = true; q.fn = frameNo; REQ.push(q); return q;
}
function setModel(fr,ref,from,kf,yaw,pitch,cx,cy,f,vw,vh,shadow,bob){
  const U = PM.u; gl.uniform4f(U.rot,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch)); gl.uniform4f(U.cam,cx,cy,f,0); gl.uniform4f(U.vp,vw,vh,0,0); gl.uniform1f(U.bob,bob||0);
  if(shadow > 0){ gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.uniform1f(U.shadow,shadow); drawMorph(fr.a,fr.b,from,fr.k,kf,ref); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); }
  gl.uniform1f(U.shadow,0); drawMorph(fr.a,fr.b,from,fr.k,kf,ref);
}
function commit(shadows){
  if(lost || !REQ.length) return;
  const t0 = performance.now();
  /* раскладка: полками, от высоких к низким */
  if(window.__glq) Q = window.__glq; else if(lastMs > 13) Q = Math.max(.5,Q-.02); else if(lastMs < 5) Q = Math.min(1,Q+.004);      /* видеокарта не успевает — модели чуть мельче, кадр важнее */
  let sc = Math.max(.45,Math.min(2,Math.max(.75,scaleNow*(SOFT?1:1.15)))*Q);
  const list = REQ.slice().sort((a,b) => b.m.H-a.m.H);
  let AW = 0, AH = 0;
  for(let tries=0; tries<6; tries++){
    AW = Math.min(maxTex,SOFT?1536:2560); let x = 0, y = 0, rh = 0, ok = true;
    for(const q of list){ const w = Math.ceil(q.m.W*sc)+12, h = Math.ceil(q.m.H*sc)+12; if(x+w > AW){ x = 0; y += rh; rh = 0; } q.cx = x; q.cy = y; q.cw = w; q.ch = h; x += w; rh = Math.max(rh,h); if(y+rh > Math.min(maxTex,3072)){ ok = false; break; } }
    AH = y+rh; if(ok) break; sc *= .8;
  }
  const needH = Math.ceil(AH/256)*256;
  if(!AT || AT.w !== AW || AT.h < needH || AT.ms !== MS){ if(AT) freeTarget(AT); AT = target(AW,Math.min(maxTex,needH+256)); AT.ms = MS; }
  gl.bindFramebuffer(gl.FRAMEBUFFER,AT.fb); gl.disable(gl.SCISSOR_TEST); gl.viewport(0,0,AT.w,AT.h);
  gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); gl.clearBufferfv(gl.DEPTH,0,[1]);
  gl.useProgram(PM.p); gl.enable(gl.SCISSOR_TEST); const U = PM.u;
  gl.uniform1f(U.detail,SOFT?0:.85); gl.uniform3f(U.look,1.1,1,.98);
  for(const q of list){
    const m = q.m, vy = AH-q.cy-q.ch; gl.viewport(q.cx,vy,q.cw,q.ch); gl.scissor(q.cx,vy,q.cw,q.ch);
    const f = m.ppu*m.dd0*sc, cx = m.ax*sc+6, cy = m.ay*sc+6-1.3*CP*f/m.dd0;
    gl.uniform3fv(U.rimC,q.s.rim); gl.uniform1f(U.time,q.time%1000); gl.uniform1f(U.flash,q.flash);
    setModel(q.fr,q.s.ref,q.from,q.kf,q.yaw,PITCH,cx,cy,f,q.cw,q.ch,shadows?.42:0,0);
    q.sx = q.cx+6; q.sy = q.cy+6; q.sw = m.W*sc; q.sh = m.H*sc;
  }
  finish(AT,AW,AH,.6,.8);
  if(bmp && bmp.close) bmp.close(); bmp = snapshot();
  for(const q of list) q.canvas = bmp;
  lastMs = lastMs*.9+(performance.now()-t0)*.1;
}
/* ---------- портреты, просмотр бойца, меню ---------- */
let PT = [];
function ptarget(w,h){ w = Math.ceil(w/64)*64; h = Math.ceil(h/64)*64; let t = PT.find(q => q.w === w && q.h === h); if(!t){ t = target(w,h); PT.unshift(t); if(PT.length > 4) freeTarget(PT.pop()); } return t; }
function paint(fr,ref,o){
  const W = o.W|0, Hh = o.H|0, T = ptarget(W,Hh);
  gl.bindFramebuffer(gl.FRAMEBUFFER,T.fb); gl.disable(gl.SCISSOR_TEST); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); gl.clearBufferfv(gl.DEPTH,0,[1]);
  gl.viewport(0,0,W,Hh); gl.useProgram(PM.p); const U = PM.u;
  gl.uniform1f(U.detail,1); gl.uniform3f(U.look,o.rimK||1.35,1,o.exp||.80); gl.uniform3fv(U.rimC,o.rim||[1,1,1]); gl.uniform1f(U.time,(o.t||0)%1000); gl.uniform1f(U.flash,0);
  setModel(fr,ref,null,0,o.yaw,o.pitch,o.cx,o.cy,o.f,W,Hh,o.shadow||0,Math.sin((o.t||0)*1.6)*.02);
  finish(T,W,Hh,0,o.glow||.7);
  return snapshot();
}
const ONE = new Map();
function oneShot(def,t,pose,ped,det){
  const key = def.id+'|'+(def.skinId||'')+'|'+t.toFixed(2)+'|'+(pose&&pose.kind)+(pose&&pose.slot||'')+(pose&&pose.p!=null?pose.p.toFixed(2):'')+ped;
  let r = ONE.get(key); if(r) return r;
  const m = H.buildMesh(def,t,pose,{det:det||1,pedestal:ped}); r = upload(m,null); ONE.set(key,r); r.ext = m.ext;
  if(ONE.size > 12){ const k = ONE.keys().next().value; dropFrame(ONE.get(k),null); ONE.delete(k); } return r;
}
const poseKey = p => p ? p.kind+(p.slot==null?'':p.slot) : '';
/* живой показ: поток присылает 15 поз в секунду, между ними — плавный морфинг */
function live(def,t,pose,ped){
  if(!worker()) return null;
  const key = 'L|'+def.id+'|'+(def.skinId||'')+'|'+(ped?1:0); let L = LIVES.get(key);
  if(L && (Math.abs(t-L.t) > .8 || L.def2 !== (def.color2||''))){ L.reset = Math.abs(t-L.t) > .8; L.def2 = def.color2||''; if(L.reset){ L.f.forEach(q => { if(q.f !== L.ref) dropFrame(q.f,L.ref&&L.ref.tp); }); L.f = []; L.gen++; L.wait = 0; L.next = 0; L.ref = null; } }
  if(!L){ L = {f:[], gen:1, wait:0, next:0, ref:null, reset:true, def2:def.color2||'', rim:null}; LIVES.set(key,L); if(LIVES.size > 4){ const k = LIVES.keys().next().value; LIVES.delete(k); } }
  if(L.bad) return null;
  L.t = t; L.rim = hex(def.color2);
  if(!L.next) L.next = Math.floor(t/LIVE_DT);
  if(L.next*LIVE_DT < t-.1) L.next = Math.floor(t/LIVE_DT);
  while(L.wait < 3 && L.next*LIVE_DT < t+LIVE_DT*2.5){
    let ps = pose; if(pose && pose.p != null && pose.kind !== 'show') ps = Object.assign({},pose);
    wk.postMessage({t:'stream', key, gen:L.gen, reset:L.reset, def:{id:def.id,skinId:def.skinId,color:def.color,color2:def.color2}, at:L.next*LIVE_DT, pose:ps, ped, det:SOFT?.6:1}); L.reset = false; L.wait++; L.next++;
  }
  const x = t-LIVE_DT*1.2; let a = null, b = null; for(const q of L.f){ if(q.at <= x) a = q; else { b = q; break; } }
  a = a||b; b = b||a; if(!a) return null;
  return {a:a.f, b:b.f, k:a===b?0:Math.max(0,Math.min(1,(x-a.at)/(b.at-a.at))), ref:L.ref};
}
const LAST = new Map(), softDraw = H.draw;
function draw(ctx,def,x,y,w,h,o){
  if(lost || !H.has(def.id)) return softDraw.call(H,ctx,def,x,y,w,h,o);
  try {
    const t = o.t||0, zoom = o.zoom||1, yaw = o.yaw||0, pitch = o.pitch==null?.2:o.pitch, ped = !o.noPedestal, pose = o.pose||{kind:'show'};
    const ss = Math.min(2,Math.max(1,(o.ss||1.25)*Math.min(1.5,window.devicePixelRatio||1)));
    const W = Math.max(8,Math.round(w*ss)), Hh = Math.max(8,Math.round(h*ss)), f = Math.min(h*.86/3.5,w*.86/3.5)*D*zoom*ss;
    const lk = def.id+'|'+(def.skinId||''), l = LAST.get(lk), now = performance.now(); LAST.set(lk,{t,now});
    let fr = null, ref = null;
    if(l && now-l.now < 400 && t !== l.t){ const r = live(def,t,pose,ped); if(r){ fr = r; ref = r.ref; } }
    if(!fr){ const r = oneShot(def,(l&&t!==l.t)?(l.t0=l.t0||.3):t,(l&&t!==l.t)?{kind:'idle'}:pose,ped); fr = {a:r,b:r,k:0}; ref = r; }
    const img = paint(fr,ref,{W,H:Hh,yaw,pitch,f,cx:W/2+(o.dx||0)*W,cy:Hh*(o.cy==null?.6:o.cy),t,rim:hex(def.color2),shadow:ped?.4:0});
    ctx.save(); const ac = H.kit.rgb(def.color2||'#ffffff'), unit = f/ss/D;
    const bg = ctx.createRadialGradient(x+w/2,y+h*.6-unit*.4,4,x+w/2,y+h*.6-unit*.4,unit*2.4); bg.addColorStop(0,'rgba('+ac+',.2)'); bg.addColorStop(1,'rgba('+ac+',0)');
    ctx.fillStyle = bg; ctx.fillRect(x,y,w,h); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img,0,0,W,Hh,x,y,w,h); ctx.restore(); if(img.close) img.close();
  } catch(err){ console.warn('GL portrait',err); softDraw.call(H,ctx,def,x,y,w,h,o); }
}
/* произвольный кадр (демон меню, заставка команды, спрайты мира) → {img,W,H} */
function render(def,o){
  const pose = o.pose||{kind:'idle'}; let fr, ref;
  if(o.live){ fr = live(def,o.t||0,pose,!!o.pedestal); if(!fr) return null; ref = fr.ref; }
  else { const r = oneShot(def,o.t||0,pose,!!o.pedestal,o.det); fr = {a:r,b:r,k:0}; ref = r; }
  return paint(fr,ref,Object.assign({rim:hex(def.color2)},o));
}
const STAND = new Map();
function stand(def,size,yaw){
  size = Math.round(size||480); yaw = Math.round((yaw||0)*100)/100; const k = def.id+'|'+(def.skinId||'')+'|'+size+'|'+yaw; let s = STAND.get(k); if(s) return s;
  const img = render(def,{W:size,H:size,yaw,pitch:.1,t:.3,f:.2*size*9,cx:size/2,cy:size*.62}); const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').drawImage(img,0,0,size,size,0,0,size,size); if(img.close) img.close();
  s = {canvas:c,w:size,h:size,ax:size/2,ay:size*.88}; STAND.set(k,s); if(STAND.size > 20) STAND.delete(STAND.keys().next().value); return s;
}
const softStand = H.stand, softWarm = H.prewarm;
H.draw = draw;
H.stand = (d,s,y) => { if(lost || !H.has(d.id)) return softStand(d,s,y); try { return stand(d,s,y); } catch(e){ return softStand(d,s,y); } };
H.prewarm = list => { if(lost) return softWarm(list); for(const [def] of list) if(def && H.has(def.id)) clipSet(def); };
cv.addEventListener && cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; SETS.clear(); LIVES.clear(); ONE.clear(); AT = null; PT = []; bmp = null; console.warn('GL: контекст потерян'); });
cv.addEventListener && cv.addEventListener('webglcontextrestored', () => { try { initGL(); lost = false; } catch(e){} });
const API = {VS,FS,prog,target,freeTarget,finish,snapshot,upload,drawMorph,clipSet,frameOf,hex,tex,fbTex,SETS,ST,use:u => { CU = u; },tick:() => { frameNo++; },get lost(){ return lost; },get MS(){ return MS; }};
window.GLModels = {_:API, get ok(){ return !lost; }, get soft(){ return SOFT; }, begin, request, commit, render, gl, get frame(){ return frameNo; }, get ms(){ return lastMs; }, sets:SETS, warm:clipSet,
  ready:def => { const s = SETS.get(def.id+'|'+(def.skinId||'')); return !!(s && s.ref && s.ext); }};
})();
