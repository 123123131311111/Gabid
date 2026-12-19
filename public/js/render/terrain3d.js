/* =========================================================
   DotaSense 0.11.0 — земля, река, базы и деревья.
   Земля считается шейдером один раз кусками 512×512 (рельеф, свет, дорожный камень, трещины лавы) и хранится картинками:
   в кадре остаётся 6–15 drawImage вместо полной перерисовки рельефа. Деревья и строения — 3D-снимки, сортируются по глубине с бойцами.
   ========================================================= */
(function(){
'use strict';
const T3 = window.Terrain3D = {ok:false, treesChanged(){ this._trees = null; }, get on(){ return this.ok && !!(window.GLModels && GLModels.ok); }};
if(!window.GLModels || !window.MAP_LAYOUT) return;
const M = MAP_LAYOUT, CH = 512, W = M.WORLD, gl = GLModels.gl, SOFT = GLModels.soft, TAU = Math.PI*2;
const VS = `#version 300 es
precision highp float; out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec2 org; uniform float ext; uniform vec4 seg[26]; uniform int nSeg; uniform vec4 trl[26]; uniform int nTrl; uniform vec3 cmp[6]; uniform int nCmp; uniform vec3 pads[8]; uniform int nPad; uniform sampler2D forest;
const float W=6500.;
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x+p.y*.37); }
vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.; a*=.5; } return s/.94; }
/* ячейки: x — до границы, y — случайное число камня, zw — вектор от центра */
vec4 cell(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=9.,d2=9.; float id=0.; vec2 v=vec2(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y), r=g+.12+.76*h2(i+g)-f; float d=dot(r,r); if(d<d1){ d2=d1; d1=d; id=h1(i+g+11.); v=r; } else if(d<d2) d2=d; } return vec4(sqrt(d2)-sqrt(d1),id,v); }
float sd(vec2 p, vec4 s){ vec2 a=p-s.xy, b=s.zw-s.xy; return length(a-b*clamp(dot(a,b)/dot(b,b),0.,1.)); }
float wL,wT,wC,wR,wB,wP,dk,fo,rv,dB; vec2 bq;
vec3 thr; /* координаты относительно трона */
void mat(vec2 p, out float H, out vec3 C, out float spec, out vec3 glow){
  glow=vec3(0.); spec=.04;
  float big=fbm(p*.0045), med=fbm(p*.021+3.), fin=fbm(p*.085), ver=n2(p*.42);
  /* трава: пучки и стебли */
  vec2 q=p+vec2(n2(p*.03),n2(p*.03+9.))*26.; float bl=n2(vec2(q.x*.36+q.y*.05,q.y*.085)), b2=n2(vec2(q.x*.23-q.y*.09,q.y*.10+4.)); float gs=bl*.6+b2*.4;
  float Hg=med*9.+gs*5.5+ver*1.2; 
  vec3 gl1=mix(vec3(.030,.062,.026),vec3(.085,.165,.045),gs*.75+fin*.25); gl1=mix(gl1,vec3(.15,.185,.06),smoothstep(.55,.9,big)*.45*gs); gl1=mix(gl1,vec3(.035,.085,.062),smoothstep(.5,.15,big)*.6);
  vec3 gd=mix(vec3(.034,.026,.030),vec3(.120,.092,.088),gs*.65+fin*.3); gd=mix(gd,vec3(.16,.048,.036),smoothstep(.56,.86,big)*.5*gs); gd=mix(gd,vec3(.055,.048,.078),smoothstep(.45,.1,big)*.6);
  vec3 Cg=mix(gl1,gd,dk);
  /* лесная подстилка */
  vec3 lf=mix(vec3(.052,.042,.022),vec3(.052,.030,.028),dk)*(.6+.9*fin)+vec3(.03,.022,.008)*step(.78,ver)*(1.-dk); Cg=mix(Cg,lf,fo*.72*smoothstep(.2,.65,med+fo*.3)); Hg+=fo*8.*med;
  /* голая земля */
  vec4 pb=cell(p*.075); float peb=smoothstep(.06,.3,pb.x)*step(.62,pb.y);
  vec3 sl=mix(vec3(.135,.096,.058),vec3(.072,.056,.058),dk)*(.55+.8*med+.35*(ver-.5)); sl=mix(sl,mix(vec3(.25,.235,.20),vec3(.15,.135,.14),dk)*(.6+.6*pb.y),peb*.8); float Hs=med*7.+peb*4.+fin*3.;
  /* дорога: утопленный камень */
  vec4 st=cell(p*.0335+vec2(n2(p*.02),n2(p*.02+5.))*.4); float edge=smoothstep(.03,.15,st.x), pres=smoothstep(.34,.46,st.y+wL*.30-.12+(med-.5)*.5);
  float sH=edge*pres*(8.+4.*st.y)+fin*2.6*edge+ver*.9; vec3 sc=mix(vec3(.185,.170,.145),vec3(.118,.108,.122),dk)*(.62+.55*st.y+.32*(fin-.5)+.2*(ver-.5)); sc=mix(sc,mix(vec3(.075,.12,.05),vec3(.10,.03,.02),dk),smoothstep(.58,.8,med)*.45);
  vec3 Cr=mix(sl*.8,sc,edge*pres); float Hr=mix(Hs*.7,sH,pres);
  float crack=(1.-smoothstep(.0,.055,st.x))*dk; glow+=vec3(1.,.22,.03)*crack*smoothstep(.52,.85,fbm(p*.008+21.))*wL*1.5;
  H=Hg; C=Cg; H=mix(H,Hs,max(wT,wC)); C=mix(C,sl,max(wT,wC)); H=mix(H-0.,Hr-5.,wL); C=mix(C,Cr,wL); spec=mix(spec,.16,wL*edge*pres);
  /* тлеющие трещины в землях Тьмы */
  vec4 lc=cell(p*.0062+vec2(fbm(p*.01),fbm(p*.01+8.))*.8); float lv=(1.-smoothstep(.004,.026+.02*med,lc.x))*dk*smoothstep(.58,.8,fbm(p*.0021+4.))*(1.-wR)*(1.-wB); glow+=vec3(1.,.20,.03)*lv*1.5; H-=lv*9.; C*=1.-lv*.7;
  /* русло */
  vec4 rk=cell(p*.058); float re=smoothstep(.02,.3,rk.x); vec3 rc=mix(vec3(.040,.066,.062),vec3(.056,.048,.062),dk)*(.55+.6*rk.y)*(.72+.28*re)+med*.03; float Hb=re*6.+fin*3.; H=mix(H,Hb,wR); C=mix(C,rc,wR); spec=mix(spec,.35,wR*.8);
  /* площадка базы */
  if(wB>0.){ vec2 u=bq; float rT=length(u-813.), aT=atan(u.y-813.,u.x-813.); vec2 tq; float ring=0.;
    if(rT<560.){ float k=floor(rT/70.); float nn=max(8.,floor((k+1.)*6.)); tq=vec2((aT/6.2831853+.5)*nn+mod(k,2.)*.5,rT/70.); ring=1.; } else { tq=u/vec2(74.); tq.x+=mod(floor(tq.y),2.)*.5; }
    vec2 ti=floor(tq), tf=fract(tq); float id=h1(ti+37.*ring); vec2 e2=min(tf,1.-tf); float sc2=ring>0.?min(e2.x*6.2831*max(rT,70.)/max(8.,floor((floor(rT/70.)+1.)*6.)),e2.y*70.):min(e2.x,e2.y)*74.; float te=smoothstep(1.2,5.5,sc2);
    vec3 a=mix(vec3(.205,.200,.175),vec3(.088,.074,.086),dk)*(.72+.42*id+.34*(fin-.5)+.16*(ver-.5)); a=mix(a,mix(vec3(.075,.125,.045),vec3(.16,.035,.02),dk),smoothstep(.60,.82,med)*.55); vec3 g=mix(vec3(.05,.062,.03),vec3(.02,.012,.014),dk); C=mix(C,mix(g,a,te),wB); H=mix(H,te*6.+id*2.4+fin*2.2,wB); spec=mix(spec,.22*te,wB);
    vec3 ac=mix(vec3(.25,.80,1.),vec3(1.,.26,.04),dk); float gr=0.; for(int i=0;i<3;i++){ float r0=i==0?250.:i==1?330.:508.; gr+=1.-smoothstep(1.5,5.,abs(rT-r0)); }
    if(rT>256.&&rT<324.){ float s=aT/6.2831853*18.; vec2 c=vec2(fract(s)-.5,(rT-290.)/34.); float id3=h1(vec2(floor(s),5.)); float ru=min(abs(c.x+c.y*(id3-.5)*.5),min(length(vec2(c.x*2.6,c.y-.3))*.5,abs(c.y+.4*(id3*2.-1.))+max(0.,abs(c.x)-.22))); gr+=(1.-smoothstep(.02,.055,ru))*step(abs(c.y),.72)*step(abs(c.x),.34); }
    float star=0.; if(rT<250.&&rT>90.){ float s=abs(fract(aT/6.2831853*6.+.5)-.5)*2.; star=1.-smoothstep(2.,6.,abs(rT-(120.+110.*s*s))); } gr+=star;
    float lm=1.-smoothstep(2.,9.,abs(dB+26.)); gr+=lm*.9; float rm=max(abs(u.x-340.),abs(u.y-340.)); gr+=(1.-smoothstep(2.,6.,abs(rm-288.)))*.8; glow+=ac*gr*(dk>.5?.95:.62)*wB; H-=min(gr,1.)*5.*wB; }
  if(wP>0.){ vec4 a=cell(p*.03); float e=smoothstep(.02,.1,a.x); C=mix(C,mix(vec3(.21,.20,.17),vec3(.085,.072,.084),dk)*(.6+.6*a.y+.3*(fin-.5))*(.45+.55*e),wP); H=mix(H,e*7.+fin*2.,wP); }
}
void main(){
  vec2 p=org+vec2(uv.x,1.-uv.y)*ext; float n=fbm(p*.011)-.5, nb=fbm(p*.045+2.)-.5;
  dk=smoothstep(-130.,130.,p.x-p.y+n*300.); rv=abs(p.x-p.y)*.70711+n*86.+nb*26.; wR=1.-smoothstep(232.,292.,rv);
  float d=1e5; for(int i=0;i<nSeg;i++) d=min(d,sd(p,seg[i])); wL=1.-smoothstep(66.,112.,d+n*46.+nb*26.); float dl=d;
  d=1e5; for(int i=0;i<nTrl;i++) d=min(d,sd(p,trl[i])); wT=(1.-smoothstep(26.,82.,d+n*60.+nb*40.))*.85*(1.-wR);
  d=1e5; for(int i=0;i<nCmp;i++) d=min(d,length(p-cmp[i].xy)-cmp[i].z); wC=(1.-smoothstep(-70.,24.,d+n*80.+nb*30.));
  d=1e5; for(int i=0;i<nPad;i++) d=min(d,length(p-pads[i].xy)-pads[i].z); wP=1.-smoothstep(-12.,6.,d+nb*16.);
  fo=texture(forest,p/W).r;
  bq=p.y>p.x?vec2(p.x,W-p.y):vec2(p.y,W-p.x); vec2 m=max(bq-780.,vec2(0.)); dB=length(m)-520.+min(max(bq.x-780.,bq.y-780.),0.)*step(max(bq.x,bq.y),780.); wB=1.-smoothstep(-3.,3.,dB+nb*5.); wR*=1.-wB; wL*=1.-wB*.0; wL=mix(wL,0.,wB*step(dl,1e4));
  float H,Hx,Hy,s,s2; vec3 C,c2,g,g2; mat(p,H,C,s,g); float e=1.15; mat(p+vec2(e,0.),Hx,c2,s2,g2); mat(p+vec2(0.,e),Hy,c2,s2,g2);
  /* крупный рельеф: берег, край базы, холмы леса */
  float eB=smoothstep(-2.,14.,-dB), big0=n2(p*.004)*26.; 
  vec2 grad=vec2(Hx-H,Hy-H)/e; vec2 rd=vec2(sign(p.x-p.y),-sign(p.x-p.y))*.70711; grad+=rd*1.15*smoothstep(0.,1.,wR*(1.-wR)*4.)*(1.-wB); 
  float sB=(1.-smoothstep(0.,15.,abs(dB)))*step(1.,max(bq.x,bq.y)/780.); vec2 gB=normalize(m+vec2(.001)); if(p.y>p.x) gB=vec2(gB.x,-gB.y); else gB=vec2(-gB.y,gB.x); grad-=gB*1.6*sB;
  vec3 N=normalize(vec3(-grad*.62,1.)), L=normalize(vec3(-.60,.36,.72));
  float df=max(0.,dot(N,L)), ao=.62+.38*clamp(H/11.+.25,0.,1.); ao*=1.-.36*fo; ao*=1.-.35*(1.-smoothstep(0.,46.,dB))*step(0.,dB);
  vec3 sun=mix(vec3(1.95,1.72,1.36),vec3(1.62,1.16,1.02),dk), sky=mix(vec3(.34,.46,.60),vec3(.42,.32,.48),dk);
  vec3 c=C*(sky*(.65+.35*N.z)*ao+sun*df*mix(ao,1.,.4)); vec3 Hf=normalize(L+vec3(0.,0.,1.)); c+=s*pow(max(0.,dot(N,Hf)),26.)*sun*.6;
  /* отсвет тлеющих трещин и рун */
  c+=g*1.1;
  float cl=n2(p*.0016+3.); c*=.74+.46*cl; 
  c*=mix(.60,.80,dk)*(1.-.28*fo); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.1)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c+=(h1(p*3.7)-.5)*.012; o=vec4(c,1.);
}`;
let PR = null, VAO = null, fTex = null;
function build(){
  const p = gl.createProgram(); for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){ const h = gl.createShader(t); gl.shaderSource(h,s); gl.compileShader(h); if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p,h); }
  gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){ const a = gl.getActiveUniform(p,i); u[a.name.replace('[0]','')] = gl.getUniformLocation(p,a.name); } PR = {p,u}; VAO = gl.createVertexArray();
}
try { build(); T3.ok = true; } catch(err){ console.warn('рельеф на видеокарте недоступен:', err.message); return; }
const mk = (w,h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const hash = (a,b,c) => { let h = (a*374761393+b*668265263+(c||0)*1274126177)|0; h = Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
function forestTex(){
  const N = 256, a = new Float32Array(N*N), k = N/W; for(const t of M.makeTrees()){ const cx = t.x*k, cy = t.y*k; for(let y=-6;y<=6;y++) for(let x=-6;x<=6;x++){ const X = Math.round(cx+x), Y = Math.round(cy+y); if(X<0||Y<0||X>=N||Y>=N) continue; const d = Math.hypot(X-cx,Y-cy); a[Y*N+X] += Math.max(0,1-d/5.5)*.62; } }
  const b = new Uint8Array(N*N); for(let i=0;i<b.length;i++) b[i] = Math.min(255,a[i]*200); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,N,N,0,gl.RED,gl.UNSIGNED_BYTE,b); for(const [q,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,q,v); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); return t;
}
/* ---------- снимки 3D-моделей мира ---------- */
const SPR = new Map();
function sprite(id,skin,ppu,t){
  const k = Math.min(2,window.devicePixelRatio||1)*(SOFT?1:1.25), key = id+'|'+skin+'|'+ppu+'|'+(t||0); let s = SPR.get(key); if(s) return s;
  const R = /ancient/.test(id)?2.9:/rax/.test(id)?2.6:/wall/.test(id)?4.9:/tower/.test(id)?2.7:2.2, Ht = /ancient/.test(id)?5:/wall|fount|turret|totem/.test(id)?3.2:/rock/.test(id)?1.8:4.3, w = Math.ceil(R*2*ppu), down = Math.ceil(ppu*(/ancient|rax|wall|fount/.test(id)?1.7:.9)), h = Math.ceil(Ht*ppu*.98)+down, ax = w*(/tree/.test(id)?.42:.46), ay = h-down, cp = Math.cos(.5), dd0 = 22+1.3*Math.sin(.5);
  const f = ppu*9.62*k, img = GLModels.render({id,skinId:skin,color2:String(skin)[1]==='1'?'#ff6a3a':'#8fd8ff'},{W:Math.ceil(w*k),H:Math.ceil(h*k),yaw:0,pitch:.5,t:t||.2,f,cx:ax*k,cy:ay*k-1.3*cp*f/9.62,shadow:.5,det:1.2,exp:/tree|rock/.test(id)?.50:.56,rimK:/tree|rock/.test(id)?.12:.7,glow:.95});
  const c = mk(Math.ceil(w*k),Math.ceil(h*k)), g = c.getContext('2d'); g.drawImage(img,0,0,c.width,c.height,0,0,c.width,c.height); if(img.close) img.close(); s = {c,w,h,ax,ay}; SPR.set(key,s); return s;
}
const put = (g,s,x,y,k,fl) => { k = k||1; if(fl){ g.save(); g.translate(x,y); g.scale(-1,1); g.drawImage(s.c,-s.ax*k,-s.ay*k,s.w*k,s.h*k); g.restore(); } else g.drawImage(s.c,x-s.ax*k,y-s.ay*k,s.w*k,s.h*k); };
T3.sprite = sprite; T3.put = put;
/* ---------- мелочь на земле: трава, цветы, грибы, кости ---------- */
let TUFT = null;
function tufts(){
  if(TUFT) return TUFT; TUFT = {g:[],d:[],x:[]}; const K = 2;
  for(let v=0;v<8;v++) for(const side of ['g','d']){ const c = mk(64*K,48*K), g = c.getContext('2d'); g.scale(K,K); g.lineCap = 'round'; const n = side==='g'?15:9; for(let i=0;i<n;i++){ const r = q => hash(v*13+i,q,side==='g'?1:2), x = 32+(r(1)-.5)*24, y = 44-(r(2))*6, hh = 9+r(3)*(side==='g'?17:13), b = (r(4)-.5)*16, l = side==='g'?`hsl(${86+r(5)*34},${38+r(6)*18}%,${13+r(7)*19}%)`:`hsl(${r(5)>.7?8:345+r(5)*20},${12+r(6)*(r(5)>.7?42:12)}%,${11+r(7)*15}%)`; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x+1.5,y+1); g.quadraticCurveTo(x+b*.3+2,y-hh*.6,x+b+2,y-hh+1); g.stroke(); g.strokeStyle = l; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x+b*.3,y-hh*.6,x+b,y-hh); g.stroke(); } TUFT[side].push(c); }
  return TUFT;
}
const nearLane = (x,y) => { let d = 1e9; for(const l of M.lanes) d = Math.min(d,M.line(x,y,l)); return d; };
function decorate(g,ox,oy){
  const T = tufts(), S = 46, x0 = Math.floor((ox-70)/S), x1 = Math.ceil((ox+CH+70)/S), y0 = Math.floor((oy-40)/S), y1 = Math.ceil((oy+CH+70)/S);
  for(let j=y0;j<=y1;j++) for(let i=x0;i<=x1;i++){
    const r = hash(i,j,1), x = (i+hash(i,j,2))*S, y = (j+hash(i,j,3))*S; if(x<0||y<0||x>W||y>W) continue; const dr = Math.abs(x-y)*.7071, dk = x>y; const bq = y>x?[x,W-y]:[y,W-x]; if(bq[0]<1330&&bq[1]<1330) continue;
    const dl = nearLane(x,y);
    if(dr < 262){ if(r<.10&&dl>130){ put(g,sprite('rock'+(dk?3+(r*70|0)%3:(r*70|0)%3),'t0',30),x,y,.6+hash(i,j,4)*.55); } else if(r<.17&&dr>196) g.drawImage(T.d[(r*400|0)%8],x-20,y-30,40,30); continue; }
    if(dl < 92) continue;
    if(r < (dk?.46:.74)){ const v = T[dk?'d':'g'][(hash(i,j,5)*8)|0], k = .7+hash(i,j,6)*.55; g.globalAlpha = .92; g.drawImage(v,x-32*k,y-44*k,64*k,48*k); g.globalAlpha = 1; }
    else if(r > .972) put(g,sprite('rock'+(dk?3+(hash(i,j,7)*3|0):(hash(i,j,7)*3|0)),'t0',30),x,y,.55+hash(i,j,8)*.6);
    else if(r > .925){ const v = dk?(hash(i,j,9)<.5?3:(hash(i,j,9)<.8?4:5)):(hash(i,j,9)<.75?(hash(i,j,9)*2.6|0)%2:2); if(hash(i,j,10)<.55){ put(g,sprite(v<2?'doo_flower':v===2?'doo_mush':v===3?'doo_skull':'doo_bones',v===1?'t1':'t0',24),x,y,.75+hash(i,j,11)*.4,hash(i,j,12)<.5); } }
  }
  /* камни вдоль дороги и берега */
}
/* ---------- куски земли ---------- */
const CK = new Map(); let bakeMs = 0, padsArr = null;
const RES = SOFT ? .75 : Math.max(1,Math.min(1.5,window.devicePixelRatio||1));
function bake(cx,cy){
  const t0 = performance.now(), ox = cx*CH, oy = cy*CH, px = Math.round(CH*RES)+2, cvs = gl.canvas; if(!fTex) fTex = forestTex();
  const near = (a,b,m) => Math.max(a.x,b.x)>ox-m&&Math.min(a.x,b.x)<ox+CH+m&&Math.max(a.y,b.y)>oy-m&&Math.min(a.y,b.y)<oy+CH+m, pack = (ls,m,n) => { const o = []; for(const l of ls) for(let i=1;i<l.length;i++) if(near(l[i-1],l[i],m)&&o.length<n*4) o.push(l[i-1].x,l[i-1].y,l[i].x,l[i].y); return o; };
  const a = pack(M.lanes,220,26), b = pack(M.trails,180,26), c = []; for(const q of M.camps) if(q.x>ox-320&&q.x<ox+CH+320&&q.y>oy-320&&q.y<oy+CH+320&&c.length<18) c.push(q.x,q.y,175);
  if(M.lair.x>ox-500&&M.lair.x<ox+CH+500&&M.lair.y>oy-500&&M.lair.y<oy+CH+500&&c.length<18) c.push(M.lair.x,M.lair.y,300);
  const d = []; for(const q of M.towers.map(t=>[t.x,t.y,t.tier>1?96:86]).concat(M.barracks.flat().map(t=>[t.x,t.y,112]),M.runes.map(t=>[t.x,t.y,74]),[[M.lair.x,M.lair.y,170]])) if(q[0]>ox-240&&q[0]<ox+CH+240&&q[1]>oy-240&&q[1]<oy+CH+240&&d.length<24) d.push(...q);
  cvs.width = px; cvs.height = px; gl.bindVertexArray(VAO); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,px,px); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.useProgram(PR.p); const U = PR.u, m = 1/RES;
  gl.uniform2f(U.org,ox-m,oy-m); gl.uniform1f(U.ext,CH+2*m); const pad = (v,n) => { const f = new Float32Array(n); f.set(v); return f; };
  gl.uniform4fv(U.seg,pad(a,104)); gl.uniform1i(U.nSeg,a.length/4); gl.uniform4fv(U.trl,pad(b,104)); gl.uniform1i(U.nTrl,b.length/4); gl.uniform3fv(U.cmp,pad(c,18)); gl.uniform1i(U.nCmp,c.length/3); gl.uniform3fv(U.pads,pad(d,24)); gl.uniform1i(U.nPad,d.length/3);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,fTex); gl.uniform1i(U.forest,0); gl.drawArrays(gl.TRIANGLES,0,3); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  const k = mk(px,px), g = k.getContext('2d',{alpha:false}); const img = cvs.transferToImageBitmap ? cvs.transferToImageBitmap() : cvs; g.drawImage(img,0,0); if(img.close) img.close();
  g.setTransform(RES,0,0,RES,(-ox+m)*RES,(-oy+m)*RES); g.imageSmoothingQuality = 'high'; decorate(g,ox,oy); g.setTransform(1,0,0,1,0,0);
  const e = {c:k, m, used:0}; CK.set(cx*64+cy,e); bakeMs = performance.now()-t0; return e;
}
let tick = 0, bg = null;
/* для 3D-камеры: готовые куски земли и проверка «здесь растёт трава» */
T3.chunk = (cx,cy) => { const e = CK.get(cx*64+cy); if(e) e.used = tick; return e||null; }; T3.bake = bake; T3.CH = CH; T3.hash = hash; T3.RES = RES;
T3.grassy = (x,y) => { if(x<20||y<20||x>W-20||y>W-20) return false; const b = y>x?[x,W-y]:[y,W-x]; if(b[0]<1330&&b[1]<1330) return false; if(Math.abs(x-y)*.7071<275) return false; return nearLane(x,y)>98; };
T3.stats = () => ({chunks:CK.size, bakeMs, sprites:SPR.size});
T3.statics = () => statics(); T3.draw = function(ctx){ if(window.Cam3D && Cam3D.ground) return drawGlows(ctx);                     /* вызывается в мировых координатах */
  tick++; const x0 = Math.max(0,Math.floor((cam.x-VW/2-30)/CH)), x1 = Math.min(Math.floor((W-1)/CH),Math.floor((cam.x+VW/2+30)/CH)), y0 = Math.max(0,Math.floor((cam.y-VH/2-30)/CH)), y1 = Math.min(Math.floor((W-1)/CH),Math.floor((cam.y+VH/2+30)/CH));
  ctx.fillStyle = '#07090a'; ctx.fillRect(cam.x-VW/2-60,cam.y-VH/2-60,VW+120,VH+120);
  let made = 0; for(let cy=y0;cy<=y1;cy++) for(let cx=x0;cx<=x1;cx++){ let e = CK.get(cx*64+cy); if(!e){ if(made && performance.now()-T3._t > 26){ ctx.fillStyle = cx>cy?'#171214':'#141c12'; ctx.fillRect(cx*CH,cy*CH,CH,CH); continue; } if(!made) T3._t = performance.now(); made++; e = bake(cx,cy); } e.used = tick; ctx.drawImage(e.c,1,1,e.c.width-2,e.c.height-2,cx*CH,cy*CH,CH+.6,CH+.6); }
  /* остальное печём заранее, по одному куску, когда кадр свободен */
  if(!made && (tick%(SOFT?14:4))===0){ if(!bg){ bg = []; const n = Math.ceil(W/CH); for(let i=0;i<n*n;i++) bg.push([i%n,(i/n)|0]); const h = [cam.x/CH,cam.y/CH]; bg.sort((a,b) => Math.hypot(a[0]-h[0],a[1]-h[1])-Math.hypot(b[0]-h[0],b[1]-h[1])); } while(bg.length){ const [a,b] = bg.shift(); if(!CK.has(a*64+b)){ bake(a,b).used = tick; break; } } }
  if(CK.size > (SOFT?80:190)){ let o = null, k0; for(const [k,e] of CK) if(!o||e.used<o.used){ o = e; k0 = k; } CK.delete(k0); }
  drawWater(ctx);
  /* вечная ночь: земля холоднее и темнее, поэтому магия, лава и кристаллы светятся ярче */
  ctx.fillStyle = 'rgba(8,6,26,.26)'; ctx.fillRect(cam.x-VW/2-60,cam.y-VH/2-60,VW+120,VH+120);
  drawGlows(ctx);
};
/* ---------- вода ---------- */
let WP = null;
function waterPat(ctx){ if(WP) return WP; WP = [0,1].map(v => { const N = 256, c = mk(N,N), g = c.getContext('2d'), im = g.createImageData(N,N), P = []; for(let i=0;i<(v?26:38);i++) P.push([hash(i,v,1)*N,hash(i,v,2)*N]); for(let y=0;y<N;y++) for(let x=0;x<N;x++){ let a = 1e9, b = 1e9; for(const q of P){ let dx = Math.abs(q[0]-x), dy = Math.abs(q[1]-y); if(dx>N/2) dx = N-dx; if(dy>N/2) dy = N-dy; const d = dx*dx+dy*dy; if(d<a){ b = a; a = d; } else if(d<b) b = d; } const e = Math.sqrt(b)-Math.sqrt(a), l = Math.pow(Math.max(0,1-e/(v?13:9)),2.4), i = (y*N+x)*4; im.data[i] = 120; im.data[i+1] = 215; im.data[i+2] = 225; im.data[i+3] = l*(v?120:170); } g.putImageData(im,0,0); return ctx.createPattern(c,'repeat'); }); return WP; }
function drawWater(ctx){
  /* видимый отрезок реки (диагональ) */
  const vx0 = cam.x-VW/2-80, vx1 = cam.x+VW/2+80, vy0 = cam.y-VH/2-80, vy1 = cam.y+VH/2+80, a = Math.max(30,Math.max(vx0,vy0)-330), b = Math.min(W-30,Math.min(vx1,vy1)+330); if(a >= b) return;
  const t = gameTime; ctx.save(); ctx.lineCap = 'butt'; const ln = w => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a,a); ctx.lineTo(b,b); ctx.stroke(); };
  ctx.strokeStyle = 'rgba(16,58,66,.34)'; ln(452); ctx.strokeStyle = 'rgba(8,38,52,.40)'; ln(370); ctx.strokeStyle = 'rgba(4,22,36,.45)'; ln(230);
  if(perfLevel < 3){ const P = waterPat(ctx); ctx.globalCompositeOperation = 'lighter'; const m = new DOMMatrix(); m.translateSelf((t*22)%256,(t*22)%256+Math.sin(t*.5)*6); P[0].setTransform(m); ctx.globalAlpha = .20; ctx.strokeStyle = P[0]; ln(430); if(perfLevel < 2){ const q = new DOMMatrix(); q.rotateSelf(33); q.scaleSelf(1.7,1.7); q.translateSelf((t*15)%256,(-t*6)%256); P[1].setTransform(q); ctx.globalAlpha = .17; ctx.strokeStyle = P[1]; ln(410); } }
  ctx.restore();
}
/* ---------- мягкий свет: лагеря, лава, фонтаны ---------- */
const GS = {}; function glowS(c){ if(GS[c]) return GS[c]; const k = mk(128,128), g = k.getContext('2d'), r = g.createRadialGradient(64,64,0,64,64,64); r.addColorStop(0,`rgba(${c},.9)`); r.addColorStop(.35,`rgba(${c},.32)`); r.addColorStop(1,`rgba(${c},0)`); g.fillStyle = r; g.fillRect(0,0,128,128); return GS[c] = k; }
const vis = (x,y,m) => x>cam.x-VW/2-m&&x<cam.x+VW/2+m&&y>cam.y-VH/2-m&&y<cam.y+VH/2+m;
const light = (ctx,x,y,r,c,a) => { if(!vis(x,y,r)) return; ctx.globalAlpha = Math.min(1,a); ctx.drawImage(glowS(c),x-r,y-r*.8,r*2,r*1.6); }; T3.light = light; T3.vis = vis;
function drawGlows(ctx){ if(perfLevel >= 3) return; const t = gameTime; ctx.save(); ctx.globalCompositeOperation = 'lighter'; for(const c of M.camps) light(ctx,c.x,c.y-50,190,c.x>c.y?'255,90,30':'255,170,70',.30+.06*Math.sin(t*7+c.x)); for(const k of [0,1]){ const f = baseUV(k,340,340); light(ctx,f.x,f.y,360,k?'255,80,24':'90,210,255',.34+.07*Math.sin(t*2)); const b = baseUV(k,813,813); light(ctx,b.x,b.y-60,430,k?'255,70,20':'90,205,255',.38+.08*Math.sin(t*1.6)); } for(const r of M.runes) light(ctx,r.x,r.y,150,'120,220,255',.22+.08*Math.sin(t*3)); light(ctx,M.lair.x,M.lair.y,420,'255,84,24',.30+.05*Math.sin(t*5)); ctx.restore(); }
/* ---------- неподвижные предметы + деревья в общей сортировке по глубине ---------- */
let PROPS = null, STAT = null, SI = 0;
function props(){ if(PROPS) return PROPS; PROPS = []; const add = (x,y,id,skin,ppu,o) => PROPS.push(Object.assign({x,y,id,skin,ppu},o||{}));
  for(const k of [0,1]){ const s = 't'+k, f = baseUV(k,340,340); add(f.x,f.y,'bld_fountain',s,64); for(const [u,v] of [[95,95],[95,585],[585,95],[640,375],[375,640]]){ const p = baseUV(k,u,v); add(p.x,p.y,'bld_turret',s,40,{turret:k}); }
    for(const w of (typeof baseWallRects==='function'?baseWallRects():[])){ if((w.x<W/2)===(k===0)) { const v = w.h>w.w; add(w.x+w.w/2,w.y+(v?w.h/2:w.h),'bld_wall',s+(v?'v':''),40,{v}); } }
    for(const [u,v] of [[1270,813],[813,1270],[1140,1140],[560,1260],[1260,560]]){ const p = baseUV(k,u,v); for(const d of [-1,1]) if(u!==1140) add(p.x+(v>u?d*105:0),p.y+(u>v?d*105:0),'bld_turret',s,30); } }
  for(const c of M.camps){ add(c.x-96,c.y-96,'bld_totem','t0',44); add(c.x+120,c.y-60,'rock'+(c.x>c.y?4:1),'t0',42); add(c.x-135,c.y+40,'rock'+(c.x>c.y?5:2),'t0',36); }
  for(let i=0;i<14;i++){ const a = i/14*TAU+.1; if(Math.abs(Math.sin(a-.785))<.28) continue; add(M.lair.x+Math.cos(a)*285,M.lair.y+Math.sin(a)*245,'rock'+(3+i%3),'t0',54+(i%3)*12); } return PROPS; }
function statics(){ if(STAT && T3._trees === trees && T3._n === trees.length) return STAT; T3._trees = trees; T3._n = trees.length; STAT = props().concat(trees).sort((a,b) => a.y-b.y); return STAT; }
T3.begin = function(){ if(window.Cam3D && Cam3D.ground) return; const s = statics(), y = cam.y-VH/2-60; let lo = 0, hi = s.length; while(lo<hi){ const m = (lo+hi)>>1; if(s[m].y<y) lo = m+1; else hi = m; } SI = lo; };
T3.until = function(y){ if(window.Cam3D && Cam3D.ground) return;
  const s = STAT, yMax = Math.min(y,cam.y+VH/2+200), t = gameTime;
  while(SI < s.length && s[SI].y < yMax){ const o = s[SI++]; if(!vis(o.x,o.y,190)) continue;
    if(o.id){ const q = sprite(o.id,o.skin,o.ppu); put(ctx,q,o.x,o.y,1); if(o.turret!==undefined && roomFlash[o.turret]>0){ ctx.save(); ctx.globalCompositeOperation = 'lighter'; light(ctx,o.x,o.y-62,70,o.turret?'255,110,40':'150,255,230',1); ctx.restore(); } continue; }
    const d = o.kind==='dire', q = sprite('tree_'+(d?'d':'r')+(o.v||0)%6,'t0',d?47:44); let a = 1;
    for(const h of heroes){ if(h.dead) continue; const dy = o.y-h.y, dx = h.x-o.x; if(dy>0&&dy<150&&dx>-62&&dx<62){ if(h.team===0||isVisibleToPlayer(h)) a = .42; break; } }
    o._a = o._a===undefined?a:o._a+(a-o._a)*.18; const k = o.s||1, sw = perfLevel<2?Math.sin(t*1.1+o.x*.01+o.y*.013)*(d?.008:.016):0;
    ctx.save(); ctx.globalAlpha = o._a; ctx.translate(o.x,o.y+8); if(sw) ctx.transform(1,0,sw,1,0,0); ctx.drawImage(q.c,-q.ax*k,-q.ay*k,q.w*k,q.h*k); ctx.restore(); }
};
/* строения: 3D-снимок + живое свечение кристалла/лавы */
T3.structure = function(u){ if(window.Cam3D && Cam3D.ground) return true;
  const light0 = (u.team===0) !== structuresSwapped, sk = 't'+(light0?0:1), t = gameTime, c = light0?'110,220,255':'255,96,30'; let id, ppu, gy, gr;
  if(u.type==='barracks'){ id = 'bld_rax'; ppu = 44; gy = 26; gr = 90; } else if(u.isBase){ id = 'bld_ancient'; ppu = 56; gy = 112; gr = 190; } else { id = 'bld_tower'; ppu = u.tier>1?42:38; gy = u.tier>1?132:118; gr = 78; }
  const s = sprite(id,sk+(u.tier>1?'b':''),ppu); ctx.globalAlpha = 1; put(ctx,s,0,u.radius*.55,1); const hp = u.maxHp>0?u.hp/u.maxHp:1; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const fl = u.towerHitT>0?.6:0; ctx.globalAlpha = Math.min(1,(.42+.16*Math.sin(t*2.6+u.x))*(0.5+.5*hp)+fl); ctx.drawImage(glowS(c),-gr,-gy-gr*.9,gr*2,gr*2); if(u.towerHitT>0){ ctx.globalAlpha = .4*u.towerHitT/.16; ctx.drawImage(glowS('255,240,210'),-60,-90,120,120); } ctx.restore();
  if(hp<.66&&perfLevel<3){ const n = hp<.33?5:2; ctx.save(); for(let i=0;i<n;i++){ const p = (t*.6+i/n)%1; ctx.globalAlpha = .5*(1-p); ctx.fillStyle = '#1c1816'; ctx.beginPath(); ctx.arc(Math.sin(i*2.3)*u.radius*.7+Math.sin(t+i)*4,-u.radius*1.4-p*70,6+p*16,0,7); ctx.fill(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .8*(1-p); ctx.drawImage(glowS('255,120,30'),Math.sin(i*2.3)*u.radius*.7-12,-u.radius*1.2-12-p*18,24,24); ctx.globalCompositeOperation = 'source-over'; } ctx.restore(); }
  return true;
};
/* руна: каменная площадка + вращающаяся 3D-фигура; вард: 3D-тотем */
T3.runePad = (g,x,y) => window.Cam3D&&Cam3D.ground ? Cam3D.prop('rune_pad','t0',38,x,y+6,0) : put(g,sprite('rune_pad','t0',38),x,y+6,1);
T3.rune = (g,type,x,y,t,k) => { const f = Math.floor(t*9)%12; if(window.Cam3D&&Cam3D.ground){ light(g,x,y,90,type==='haste'?'255,214,80':type==='regen'?'90,255,160':'255,80,56',.6); return Cam3D.prop('rune_'+type,'f0',30*k,x,y,34+Math.sin(t*2.2)*4,t*2); } light(g,x,y-34,78,type==='haste'?'255,214,80':type==='regen'?'90,255,160':'255,80,56',.55*(g.globalAlpha)); g.globalAlpha = 1; put(g,sprite('rune_'+type,'f'+f,30),x,y+Math.sin(t*2.2)*4-4,k); };
T3.ward = (g,x,y,k) => window.Cam3D&&Cam3D.ground ? Cam3D.prop('bld_ward','t0',30*k,x,y+6,0) : put(g,sprite('bld_ward','t0',30),x,y+6,k);
T3.warm = () => { sprite('rune_pad','t0',38); sprite('bld_ward','t0',30); for(const q of ['doubleDamage','haste','regen']) for(let i=0;i<12;i++) sprite('rune_'+q,'f'+i,30); for(let v=0;v<6;v++){ sprite('tree_r'+v,'t0',44); sprite('tree_d'+v,'t0',47); } for(const k of ['t0','t1']){ sprite('bld_tower',k,38); sprite('bld_tower',k+'b',42); sprite('bld_rax',k,44); sprite('bld_ancient',k,56); } for(const p of props()) sprite(p.id,p.skin,p.ppu); };
})();
