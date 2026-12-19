/* DotaSense 0.14.0 — НАСТОЯЩАЯ 3D-СЦЕНА.
   Те же сетки бойцов, деревьев и башен, но с честной перспективной камерой: землю, воду, траву, тени и небо рисует видеокарта.
   Координаты: X — вправо по карте, Z — вниз по карте (юг), Y — высота; 1 единица = 1 пиксель обычного вида. */
(function(){
'use strict';
if(!window.GLModels || !GLModels._) return;
const A = GLModels._, gl = GLModels.gl, SOFT = GLModels.soft, H = window.Hero3D, TAU = Math.PI*2;
const CAM = `uniform vec4 cr; uniform vec4 cp; uniform vec2 vp;
vec4 proj(vec3 w, out vec3 e){ vec3 v=vec3(w.x*cr.x-w.z*cr.y, w.y, w.x*cr.y+w.z*cr.x); e=vec3(v.x, v.y*cr.z-v.z*cr.w, v.y*cr.w+v.z*cr.z); float dd=cp.x-e.z; float n=6., f=7000.;
  return vec4(e.x*cp.y*2./vp.x+cp.z*dd, e.y*cp.y*2./vp.y+cp.w*dd, ((f+n)*dd-2.*f*n)/(f-n), dd); }`;
const VS = A.VS.replace('uniform vec4 rot; uniform vec4 cam; uniform vec4 vp;','uniform vec4 rot; uniform vec4 pos;\n'+CAM).replace('out vec3 vW;','out vec3 vW; out float vD;').replace(/vM=p; p\.y\+=bob;[\s\S]*$/,`vM=p; p.y+=bob;
  vec3 q=vec3(p.x*rot.x-p.z*rot.y, p.y, p.x*rot.y+p.z*rot.x); vec3 m=vec3(n.x*rot.x-n.z*rot.y, n.y, n.x*rot.y+n.z*rot.x); vW=q;
  vec3 w=q*pos.w+pos.xyz; if(shadow>0.){ float h=max(w.y-rot.z,0.); w=vec3(w.x+h*.62, rot.z, w.z-h*.34); }
  vec3 e; gl_Position=proj(w,e); vD=gl_Position.w; vC=col;
  vec3 bv=vec3(m.x*cr.x-m.z*cr.y, m.y, m.x*cr.y+m.z*cr.x); vN=vec3(bv.x, bv.y*cr.z-bv.z*cr.w, bv.y*cr.w+bv.z*cr.z); }`);
const FS = A.FS.replace('uniform vec3 look;','uniform vec3 look; uniform vec4 fog; uniform float fade; uniform vec3 tintC; in float vD;\nfloat fogK(){ return (1.-exp(-pow(vD*fog.w,2.2)))*.97; }')
  .replace('void main(){','void main(){\n  if(fade<.99){ float d=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(d>fade) discard; }')
  .replace('oC=vec4(g*fl,1.); oG=vec4(base*fl*look.y,1.);','float fg=fogK(); oC=vec4(mix(g*fl*tintC,fog.rgb,fg),1.); oG=vec4(base*fl*look.y*(1.-fg)*tintC,1.);')
  .replace('oC=vec4(clamp(c,0.,1.),1.);','c*=tintC; oC=vec4(mix(clamp(c,0.,1.),fog.rgb,fogK()),1.);');
const VG = `#version 300 es
precision highp float; ${CAM} uniform vec4 q; uniform vec3 tgt; out vec2 uv; out vec2 wp; out float vD; out vec3 vE;
void main(){ vec2 c=vec2(gl_VertexID&1, (gl_VertexID>>1)&1); uv=c; wp=q.xy+c*q.z; vec3 e; gl_Position=proj(vec3(wp.x,0.,wp.y)-tgt,e); vD=gl_Position.w; vE=e; }`;
const FG = `#version 300 es
precision highp float; in vec2 uv; in vec2 wp; in float vD; layout(location=0) out vec4 oC; layout(location=1) out vec4 oG;
uniform sampler2D tx, fx, sh; uniform vec4 fxr; uniform vec2 vp; uniform vec4 fog; uniform float time, near, has, night, gain; uniform vec2 edge; uniform vec4 cr; uniform vec3 eye;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x+p.y*.37); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=wp; float out1=step(0.,p.x)*step(0.,p.y)*step(p.x,6500.)*step(p.y,6500.); vec3 dk0=mix(vec3(.055,.07,.05),vec3(.06,.045,.05),step(p.y,p.x));
  vec3 c=mix(dk0,texture(tx,edge.x+uv*edge.y).rgb,has);
  /* вблизи добавляем мелкий рельеф: зерно, комочки, травинки */
  float dn=exp(-vD*.0028)*near; float a=n2(p*.9), b=n2(p*.36+7.), g=n2(vec2(p.x*1.9,p.y*.5)); float l=dot(c,vec3(.3,.6,.1));
  float gx=n2((p+vec2(.9,0.))*.55)-n2(p*.55), gy=n2((p+vec2(0.,.9))*.55)-n2(p*.55);
  c*=1.+dn*((a-.5)*.42+(b-.5)*.38+(g-.5)*.24*step(c.r,c.g)-(gx*-.6+gy*.36)*1.1);
  c=c*(1.-night)+vec3(.03,.024,.10)*night; c*=gain;
  /* река: волны, блики луны, пена у берега */
  float r=abs(p.x-p.y)*.70711+(n2(p*.011)-.5)*70.; float w=1.-smoothstep(196.,238.,r); vec3 gw=vec3(0.);
  if(w>0.){ vec2 f=p*.035+vec2(time*.35,time*.35); float e=.12; float s0=n2(f)+.5*n2(f*2.3-time*.6)+.25*n2(p*.17+time*.9); float sx=n2(f+vec2(e,0.))+.5*n2((f+vec2(e,0.))*2.3-time*.6)+.25*n2((p+vec2(3.4,0.))*.17+time*.9), sy=n2(f+vec2(0.,e))+.5*n2((f+vec2(0.,e))*2.3-time*.6)+.25*n2((p+vec2(0.,3.4))*.17+time*.9);
    vec3 N=normalize(vec3(s0-sx,.42,s0-sy)), V=normalize(eye-vec3(p.x,0.,p.y)), Hh=normalize(V+normalize(vec3(.25,.5,-.83))); float fr=pow(1.-max(0.,dot(N,V)),4.); float sp=pow(max(0.,dot(N,Hh)),90.);
    vec3 wc=mix(c*vec3(.42,.72,.78),vec3(.02,.075,.10),smoothstep(230.,90.,r)*.75); wc=mix(wc,vec3(.20,.17,.30),fr*.8)+sp*vec3(1.,.72,.52)*1.3; float foam=smoothstep(.52,.9,n2(p*.09+time*.5)*smoothstep(150.,226.,r)*1.25); wc+=foam*.16; c=mix(c,wc,w); gw=sp*vec3(1.,.6,.4)*.7*w; }
  float S=texture(sh,gl_FragCoord.xy/vp).a; c*=1.-S*.85;
  vec2 fu=(p-fxr.xy)/fxr.z; vec3 gg=gw; vec2 fe=min(fu,1.-fu); float fm=smoothstep(0.,.07,min(fe.x,fe.y)); vec4 q=mix(vec4(.008,.011,.022,.52),texture(fx,clamp(fu,0.,1.)),fm); if(fxr.w>0.){ c=q.rgb+c*(1.-q.a); gg+=max(q.rgb-.5,0.)*.75*q.a; }
  c*=mix(.35,1.,out1); float k=(1.-exp(-pow(vD*fog.w,2.2)))*.97; oC=vec4(mix(min(c,1.),fog.rgb,k),1.); oG=vec4(gg*(1.-k),1.);
}`;
const VQ = `#version 300 es
precision highp float; out vec2 s; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); s=p; gl_Position=vec4(p,.99999,1.); }`;
const FSK = `#version 300 es
precision highp float; in vec2 s; layout(location=0) out vec4 oC; layout(location=1) out vec4 oG; uniform vec4 cr, cp; uniform vec2 vp; uniform vec4 fog; uniform float time; uniform vec4 moon;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x+p.y*.37); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
void main(){ vec3 e=normalize(vec3((s.x-cp.z)*vp.x*.5/cp.y,(s.y-cp.w)*vp.y*.5/cp.y,-1.)); vec3 v=vec3(e.x,e.y*cr.z+e.z*cr.w,-e.y*cr.w+e.z*cr.z); vec3 d=vec3(v.x*cr.x+v.z*cr.y,v.y,-v.x*cr.y+v.z*cr.x);
  float u=max(0.,d.y), an=atan(d.x,-d.z); vec3 c=mix(fog.rgb*1.5,vec3(.07,.045,.14),smoothstep(0.,.5,u)); c+=vec3(.62,.16,.13)*exp(-u*6.)*(.62+.38*cos(an));
  float m=acos(clamp(dot(d,normalize(moon.xyz)),-1.,1.))/moon.w; float disk=smoothstep(.128,.122,m); vec2 mp=vec2(an*9.,d.y*13.); c=mix(c,vec3(1.,.45,.28)*(.72+.4*n2(mp*1.6)),disk*smoothstep(0.,.03,u)); vec3 gl=vec3(.9,.24,.12)*(disk*.5+exp(-m*7.)*.32)*smoothstep(-.02,.05,u);
  float cl=n2(vec2(an*3.+time*.012,u*9.))*.6+n2(vec2(an*8.+time*.02,u*21.))*.4; c=mix(c,vec3(.24,.09,.13)+gl*.35,smoothstep(.42,.8,cl)*smoothstep(.02,.14,u)*(1.-smoothstep(.25,.6,u))*.85);
  /* силуэты дальних гор */
  float h=.035+.05*n2(vec2(an*5.,1.))+.022*n2(vec2(an*17.,4.)); c=mix(c,fog.rgb*1.05,smoothstep(h+.004,h,d.y)); gl*=1.-smoothstep(h+.004,h,d.y);
  float st=step(.9975,h1(floor(vec2(an*260.,d.y*260.))))*smoothstep(.2,.5,u)*(.6+.4*sin(time*2.+an*90.)); oC=vec4(c+gl*.5+st*.7,1.); oG=vec4(gl*.55,1.); }`;
const VB = `#version 300 es
precision highp float; ${CAM} layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec3 tgt; uniform float time; uniform vec4 push[8]; out vec3 vC; out float vD; out float vH;
void main(){ int i=gl_VertexID; int bl=i/5, v=i%5; float an=b.x+float(bl)*1.7; vec2 d=vec2(cos(an),sin(an)); float h=float(v/2)*.5; float s=(v==4)?0.:(v%2==0?-1.:1.); h=v==4?1.:h; float ht=a.w*(.7+.3*fract(b.x*3.7+float(bl)*.37));
  vec3 p=vec3(a.x,0.,a.z)+vec3(d.x*float(bl)*1.6,0.,d.y*float(bl)*1.6); vec2 side=vec2(-d.y,d.x); float bend=h*h*(.42+.22*sin(time*1.7+a.x*.021+a.z*.017)); p.xz+=side*s*1.15*(1.-h*.55)+d*bend*ht+vec2(.55,.2)*h*h*ht*.2*sin(time*1.1+a.x*.008); p.y+=h*ht;
  for(int k=0;k<8;k++){ vec2 r=p.xz-push[k].xy; float l=length(r); float q=push[k].z>0.?(1.-smoothstep(0.,push[k].z,l)):0.; p.xz+=normalize(r+.001)*q*ht*.8*h; p.y*=1.-.62*q; }
  vec3 e; gl_Position=proj(p-tgt,e); vD=gl_Position.w; vC=b.yzw*(.34+.95*h); vH=h; }`;
const FB = `#version 300 es
precision mediump float; in vec3 vC; in float vD; in float vH; layout(location=0) out vec4 oC; layout(location=1) out vec4 oG; uniform vec4 fog; void main(){ float k=(1.-exp(-pow(vD*fog.w,2.2)))*.97; oC=vec4(mix(vC,fog.rgb,k),1.); oG=vec4(0.,0.,0.,1.); }`;
let PM, PG, PS, PB, VAO, GVA, GBI, GBV, dead = false;
function init(){ PM = A.prog(VS,FS); PG = A.prog(VG,FG); PS = A.prog(VQ,FSK); PB = A.prog(VB,FB); VAO = gl.createVertexArray(); GVA = gl.createVertexArray(); GBV = gl.createBuffer(); GBI = gl.createBuffer();
  gl.bindVertexArray(GVA); gl.bindBuffer(gl.ARRAY_BUFFER,GBV); for(const l of [0,1]){ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,l*16); gl.vertexAttribDivisor(l,1); } const ix = []; for(let b=0;b<4;b++){ const o = b*5; ix.push(o,o+1,o+2,o+1,o+3,o+2,o+2,o+3,o+4); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,GBI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW); gl.bindVertexArray(null); }
try { init(); } catch(err){ console.warn('3D-сцена недоступна:',err.message); return; }
/* ---------- неподвижные сетки (деревья, башни, камни) ---------- */
const STAT = new Map(); let built = 0;
function mesh(id,skin){ const k = id+'|'+skin; let m = STAT.get(k); if(m) return m; if(built >= 2) return null; built++; const d = {id,skinId:skin,color:'#ffffff',color2:String(skin)[1]==='1'?'#ff6a3a':'#8fd8ff'}; try { const r = H.buildMesh(d,.2,{kind:'idle'},{det:SOFT?.6:1.15}); m = A.upload(r,null); m.ext = r.ext; } catch(e){ console.warn('сетка',k,e); m = {bad:true}; } m.rim = A.hex(d.color2); STAT.set(k,m); return m; }
/* ---------- земля ---------- */
const CT = new Map(); let ctTick = 0, EMPTY = null;
const mtex = f => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; };
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
function ground(tx,tz,reach){                  /* готовим куски вокруг камеры; тяжёлое — по одному за кадр */
  const T3 = window.Terrain3D, C = T3.CH, n = Math.ceil(6500/C), L = []; ctTick++; let made = 0; for(let y=Math.max(0,Math.floor((tz-reach)/C));y<=Math.min(n-1,Math.floor((tz+reach)/C));y++) for(let x=Math.max(0,Math.floor((tx-reach)/C));x<=Math.min(n-1,Math.floor((tx+reach)/C));x++) L.push([x,y,Math.hypot((x+.5)*C-tx,(y+.5)*C-tz)]); L.sort((a,b) => a[2]-b[2]);
  for(const q of L){ const k = q[0]*64+q[1]; let t = CT.get(k); if(!t){ let e = T3.chunk(q[0],q[1]); if(!e && (made < 1 || q[2] < 700) && made < 4){ e = T3.bake(q[0],q[1]); made++; } if(e && made < 5){ made++; t = {t:mtex(gl.LINEAR_MIPMAP_LINEAR)}; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,e.c); gl.generateMipmap(gl.TEXTURE_2D); if(aniso) gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8); const P = e.c.width; t.a = 1/P; t.b = (P-2)/P; CT.set(k,t); if(CT.size > 60){ let o = null, ok; for(const [i,v] of CT) if(v.u < ctTick && (!o||v.u < o.u)){ o = v; ok = i; } if(o){ gl.deleteTexture(o.t); CT.delete(ok); } } } } if(t) t.u = ctTick; q[3] = t; }
  return L; }
/* ---------- трава ---------- */
const GC = new Map(); let GN = 0, gKey = '';
function grassCell(i,j){ const k = i*512+j; let c = GC.get(k); if(c) return c; if(GC.size > 900) GC.clear(); const T3 = window.Terrain3D, h = T3.hash, S = 96, N = 7; c = []; for(let a=0;a<N*N;a++){ const u = i*N+a%N, v = j*N+(a/N|0), x = (u+.15+.7*h(u,v,21))*S/N, z = (v+.15+.7*h(u,v,22))*S/N, r = h(u,v,23); if(r > (x>z?.5:.86)) continue; if(!T3.grassy(x,z)) continue; const dk = x>z, t = h(u,v,24), col = dk?[.115+.07*t,.062+.03*t,.066+.03*t]:[.085+.075*t,.165+.10*t,.045+.03*t]; c.push(x,0,z,(dk?8:10)+13*h(u,v,25)*(r<.08?1.7:1),h(u,v,26)*6.28,col[0],col[1],col[2]); } GC.set(k,c); return c; }
function grass(tx,tz,R){ const S = 96, i0 = Math.floor(tx/S), j0 = Math.floor(tz/S), n = Math.ceil(R/S), key = i0+','+j0+','+n; if(key !== gKey){ gKey = key; const a = []; for(let j=-n;j<=n;j++) for(let i=-n;i<=n;i++) if(i*i+j*j <= n*n && i0+i>=0 && j0+j>=0){ const c = grassCell(i0+i,j0+j); for(let q=0;q<c.length;q++) a.push(c[q]); } GN = a.length/8; gl.bindBuffer(gl.ARRAY_BUFFER,GBV); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW); } return GN; }
/* ---------- буферы кадра ---------- */
let T = null, SH = null, FXT = null;
function frames(w,h){ if(!T || T.w !== w || T.h !== h){ if(T){ A.freeTarget(T); gl.deleteTexture(SH.t); gl.deleteFramebuffer(SH.f); } T = A.target(w,h); const a = Math.max(1,w>>1), b = Math.max(1,h>>1), t = A.tex(a,b); SH = {w:a,h:b,t,f:A.fbTex(t)}; } }
const setCam = (U,c,w,h) => { gl.uniform4f(U.cr,Math.cos(c.yaw),Math.sin(c.yaw),Math.cos(c.pitch),Math.sin(c.pitch)); gl.uniform4f(U.cp,c.dist,c.f,c.ox||0,c.oy||0); gl.uniform2f(U.vp,w,h); };
/* items: {fr,ref,from,kf | m, x,y,z, s(масштаб), yaw, rim, flash, fade, tint, sh, time} */
function render(o){
  if(A.lost || dead) return null; const c = o.cam, w = o.W, h = o.H; frames(w,h); const fog = o.fog||[.05,.035,.065,.00042], K = w/o.vw; const cam = {yaw:c.yaw,pitch:c.pitch,dist:c.dist,f:c.f*K,ox:c.ox,oy:c.oy};
  let L = null, gn = 0; if(o.ground){ L = ground(c.x,c.z,o.reach); if(o.grass) gn = grass(o.gx,o.gz,o.grass); if(!FXT) FXT = mtex(gl.LINEAR); if(o.fx){ gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,FXT); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,o.fx); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false); } } built = 0;
  gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); const U = PM.u; A.use(U);
  const list = o.items, mor = [], sta = new Map(); for(const q of list){ if(q.m){ if(q.m.bad) continue; let a = sta.get(q.m); if(!a) sta.set(q.m,a = []); a.push(q); } else mor.push(q); }
  const bindS = f => { gl.bindBuffer(gl.ARRAY_BUFFER,f.vb); for(const l of [0,2,4]){ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,3,gl.SHORT,false,12,0); gl.enableVertexAttribArray(l+1); gl.vertexAttribPointer(l+1,3,gl.BYTE,true,12,8); } gl.bindBuffer(gl.ARRAY_BUFFER,f.tp.cb); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6,4,gl.UNSIGNED_BYTE,true,0,0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,f.tp.ib); gl.uniform3f(U.k,0,0,0); };
  const ty = c.y||0, one = q => { gl.uniform4f(U.rot,Math.cos(q.yaw),Math.sin(q.yaw),.5-ty,0); gl.uniform4f(U.pos,q.x-c.x,(q.y||0)-ty,q.z-c.z,q.s); gl.uniform1f(U.bob,0); };
  const pass = sh => { gl.uniform1f(U.shadow,sh?.5:0); for(const q of mor){ if(sh?q.sh===false:q.sh===2) continue; one(q); if(!sh){ gl.uniform3fv(U.rimC,q.rim); gl.uniform1f(U.flash,q.flash||0); gl.uniform1f(U.fade,q.fade==null?1:q.fade); const t = q.tint||1; gl.uniform3f(U.tintC,t[0]||t,t[1]||t,t[2]||t); } else gl.uniform1f(U.fade,1); A.drawMorph(q.fr.a,q.fr.b,q.from||null,q.fr.k,q.kf||0,q.ref); }
    gl.uniform1f(U.flash,0); for(const [m,a] of sta){ let b = false; for(const q of a){ if(sh&&q.sh===false) continue; if(!b){ bindS(m); gl.uniform3fv(U.rimC,m.rim); b = true; } one(q); gl.uniform1f(U.fade,sh?1:q.fade==null?1:q.fade); const t = q.tint||1; gl.uniform3f(U.tintC,t[0]||t,t[1]||t,t[2]||t); gl.drawElements(gl.TRIANGLES,m.tp.n,m.tp.ty,0); } } };
  /* тени: отдельная картинка, чтобы накладывались ровно */
  gl.bindFramebuffer(gl.FRAMEBUFFER,SH.f); gl.viewport(0,0,SH.w,SH.h); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
  if(o.shadows){ gl.useProgram(PM.p); setCam(U,cam,w,h); gl.disable(gl.DEPTH_TEST); gl.uniform4fv(U.fog,fog); pass(true); gl.enable(gl.DEPTH_TEST); }
  for(let i=0;i<7;i++) gl.disableVertexAttribArray(i);
  gl.bindFramebuffer(gl.FRAMEBUFFER,T.fb); gl.viewport(0,0,w,h); gl.clearBufferfv(gl.COLOR,0,o.ground?[0,0,0,1]:[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); gl.clearBufferfv(gl.DEPTH,0,[1]);
  if(o.ground){
    const S = PS.u, G = PG.u; gl.bindVertexArray(VAO); gl.depthMask(false); gl.useProgram(PS.p); setCam(S,cam,w,h); gl.uniform4fv(S.fog,fog); gl.uniform1f(S.time,o.time%1000); gl.uniform4fv(S.moon,o.moon||[.34,.30,-.9,1]); gl.drawArrays(gl.TRIANGLES,0,3); gl.depthMask(true);
    gl.useProgram(PG.p); setCam(G,cam,w,h); gl.uniform3f(G.tgt,c.x,ty,c.z); gl.uniform4fv(G.fog,fog); gl.uniform1f(G.time,o.time%1000); gl.uniform1f(G.near,o.detail==null?1:o.detail); gl.uniform1f(G.night,.24); gl.uniform1f(G.gain,1.5*(o.dim||1)); gl.uniform4f(G.fxr,o.fxr[0],o.fxr[1],o.fxr[2],o.fx?1:0); gl.uniform3f(G.eye,o.eye[0],o.eye[1],o.eye[2]); gl.uniform1i(G.tx,0); gl.uniform1i(G.fx,1); gl.uniform1i(G.sh,2); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,FXT); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,SH.t); gl.activeTexture(gl.TEXTURE0);
    const C = window.Terrain3D.CH; for(const q of L){ const t = q[3]; gl.uniform1f(G.has,t?1:0); gl.bindTexture(gl.TEXTURE_2D,t?t.t:SH.t); gl.uniform2f(G.edge,t?t.a:0,t?t.b:1); gl.uniform4f(G.q,q[0]*C,q[1]*C,C,0); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
    if(gn){ const B = PB.u; gl.bindVertexArray(GVA); gl.useProgram(PB.p); setCam(B,cam,w,h); gl.uniform3f(B.tgt,c.x,ty,c.z); gl.uniform1f(B.time,o.time%1000); gl.uniform4fv(B.fog,fog); gl.uniform4fv(B.push||B['push[0]'],o.push); gl.drawElementsInstanced(gl.TRIANGLES,36,gl.UNSIGNED_SHORT,0,gn); }
    gl.bindVertexArray(null);
  }
  gl.useProgram(PM.p); setCam(U,cam,w,h); gl.uniform4fv(U.fog,fog); gl.uniform1f(U.time,o.time%1000); gl.uniform1f(U.detail,SOFT?.2:.85); gl.uniform3f(U.look,o.rimK||1.15,1,o.exp||.94); pass(false);
  A.use(null); A.finish(T,w,h,0,o.glow||.8); return A.snapshot();
}
/* много маленьких портретов за один проход: cells = [{x,y,w,h,cam,q}] */
let AT = null; function cells(o){
  if(A.lost || dead) return null; const w = o.W, h = o.H; if(!AT || AT.w < w || AT.h < h || AT.w > w+400){ if(AT) A.freeTarget(AT); AT = A.target(w,h); } gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER,AT.fb); gl.disable(gl.SCISSOR_TEST); gl.viewport(0,0,AT.w,AT.h); gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]); gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]); gl.clearBufferfv(gl.DEPTH,0,[1]);
  const U = PM.u; A.use(U); gl.useProgram(PM.p); gl.enable(gl.SCISSOR_TEST); gl.uniform4f(U.fog,0,0,0,0); gl.uniform1f(U.time,o.time%1000); gl.uniform1f(U.detail,SOFT?.2:.85); gl.uniform3f(U.look,o.rimK||1.5,1,o.exp||.96); gl.uniform1f(U.shadow,0); gl.uniform1f(U.bob,0); gl.uniform1f(U.flash,0); gl.uniform1f(U.fade,1);
  for(const c of o.cells){ const q = c.q, y = h-c.y-c.h; gl.viewport(c.x,y,c.w,c.h); gl.scissor(c.x,y,c.w,c.h); setCam(U,c.cam,c.w,c.h); gl.uniform4f(U.rot,Math.cos(q.yaw),Math.sin(q.yaw),0,0); gl.uniform4f(U.pos,0,-c.cam.y,0,1); gl.uniform3fv(U.rimC,q.rim); const t = q.tint||1; gl.uniform3f(U.tintC,t,t,t); A.drawMorph(q.fr.a,q.fr.b,null,q.fr.k,0,q.ref); }
  gl.disable(gl.SCISSOR_TEST); A.use(null); A.finish(AT,w,h,0,.7); return A.snapshot(); }
/* ---------- проекция точек на экран и обратно ---------- */
function project(c,vw,vh,x,y,z,out){ const X = x-c.x, Y = y-(c.y||0), Z = z-c.z, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), p = Math.cos(c.pitch), s = Math.sin(c.pitch), vz = X*sy+Z*cy, ex = X*cy-Z*sy, ey = Y*p-vz*s, dd = c.dist-(Y*s+vz*p); out = out||{}; out.d = dd; out.k = dd > 1?c.f/dd:0; out.x = vw/2*(1+(c.ox||0))+ex*out.k; out.y = vh/2*(1-(c.oy||0))-ey*out.k; return out; }
function unproject(c,vw,vh,sx,sy){ const a = (sx-vw/2*(1+(c.ox||0)))/c.f, b = -(sy-vh/2*(1-(c.oy||0)))/c.f, p = Math.cos(c.pitch), s = Math.sin(c.pitch), q = s-b*p; let t = q > .02?(c.dist*s+(c.y||0))/q:1e9; t = Math.min(t,c.dist+1600); const ey = b*t, ez = c.dist-t, vz = -ey*s+ez*p, vx = a*t, cy = Math.cos(c.yaw), sy2 = Math.sin(c.yaw); return {x:c.x+vx*cy+vz*sy2,y:c.z-vx*sy2+vz*cy}; }
function eye(c){ const p = Math.cos(c.pitch), s = Math.sin(c.pitch), vz = c.dist*p; return [c.x+vz*Math.sin(c.yaw),(c.y||0)+c.dist*s,c.z+vz*Math.cos(c.yaw)]; }
const cv = gl.canvas; if(cv && cv.addEventListener){ cv.addEventListener('webglcontextlost',() => { dead = true; STAT.clear(); CT.clear(); T = SH = FXT = null; gKey = ''; }); cv.addEventListener('webglcontextrestored',() => setTimeout(() => { try { init(); dead = false; } catch(e){} },30)); }
window.Scene3D = {cells,warm:(a,b) => { built = 0; return mesh(a,b); },render,project,unproject,eye,mesh,stats:() => ({mesh:STAT.size,chunks:CT.size,grass:GN})};
})();
