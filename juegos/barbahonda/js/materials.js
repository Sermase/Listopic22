// Luz, piedra y sombreado. Toda la mina se ilumina con un mapa de luz propio (muchas luces de color sin coste)
import * as THREE from './lib/three.module.min.js';
import { N, W, clamp, pnoise, pfbm, lin, hex, RNG } from './util.js';

export const LN = 256; // téxeles del mapa de luz
const zero = new THREE.Vector3();
export const U = {
  uLight: { value: null }, uDir: { value: null }, uTime: { value: 0 }, uWalk: { value: 0 }, uAmbLo: { value: new THREE.Color(.05, .06, .09) }, uAmbHi: { value: new THREE.Color(.16, .2, .27) },
  uSunCol: { value: new THREE.Color(1, .9, .75) }, uSunDir: { value: new THREE.Vector3(.35, .6, .7).normalize() }, uFogCol: { value: new THREE.Color(.01, .013, .02) }, uSkyFog: { value: new THREE.Color(.4, .5, .6) }, uFog: { value: new THREE.Vector2(.012, .0) },
  uTorch: { value: new THREE.Vector4(0, 0, 0, 0) }, uColA: { value: new THREE.Color('#8b1e2d') }, uColB: { value: new THREE.Color('#e8c468') }, uGain: { value: 1 }, uDirect: { value: 0 }, uCrest: { value: null }, uGreen: { value: 0 }, uOto: { value: 0 }, uFoco: { value: new THREE.Vector4(0, 0, 1, 1) }, uFocoK: { value: 0 }, uNoche: { value: 0 }, uHoja: { value: new THREE.Color(.1, .2, .04) }, uEL: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, -99, 0, 0)) },
};

export const GL_COMMON = /* glsl */`
uniform sampler2D uLight,uDir; uniform float uTime,uWalk,uGain,uDirect; uniform vec3 uAmbLo,uAmbHi,uSunCol,uSunDir,uFogCol,uSkyFog; uniform vec2 uFog; uniform vec4 uTorch; uniform vec4 uEL[5]; uniform vec4 uFoco; uniform float uFocoK;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 outc(vec3 c){ if(uDirect<.5) return c; c=aces(c*.95); return pow(c,vec3(1./2.2)); }
float inside(vec2 uv){ vec2 s=step(vec2(0.),uv)*step(uv,vec2(1.)); return s.x*s.y; }
vec3 shade(vec3 P,vec3 Nn,vec3 V,vec3 alb,float metal,float rough,float ao,vec3 emi){
  vec2 uv=(P.xz+Nn.xz*.55)/${W}.; float ins=inside(uv); float ext=smoothstep(${W}.-.4,${W}.+.6,P.z);
#ifdef EXT
  ext=1.; ins=0.;
#endif
  vec4 L=texture2D(uLight,uv)*ins; vec4 D=texture2D(uDir,uv); D=mix(vec4(.5,.5,.4,0.),D,ins);
  float flick=1.+.07*sin(uTime*7.3+P.x*.35+P.z*.27)+.05*sin(uTime*11.7+P.z*.6-P.x*.2);
  vec2 dx=D.xy*2.-1.; float conc=min(1.,length(dx)*1.7);
  float lh=1.2+D.z*10.; vec3 ld=normalize(vec3(dx.x*1.6,.28+(lh-P.y)*.16,dx.y*1.6)+1e-4);
  float nl=dot(Nn,ld); float wr=mix(.62,clamp(nl*.85+.22,0.,1.3)*1.15,conc);
  float hf=exp(-max(0.,abs(P.y-lh)-1.5)*.13); vec3 Lc=L.rgb*hf*flick*uGain; Lc=Lc*(1./(1.+.5*max(Lc.r,max(Lc.g,Lc.b))));
#ifdef DWARF
  Lc=mix(Lc,vec3(dot(Lc,vec3(.36,.5,.14))),.34);
#endif
  float aoL=mix(L.a,1.,clamp(P.y/2.6,0.,1.)); aoL=mix(1.,aoL,ins); float A=ao*aoL;
  vec3 irr=Lc*wr*mix(.35,1.,A);
  float sv=max(D.a*ins*(P.z<${W}.?1.:0.),ext); vec3 sun=uSunCol*sv*(max(0.,dot(Nn,uSunDir))*.95+.12);
  vec3 sky=uSkyFog*(.35+.35*Nn.y)*ext;
  vec3 amb=mix(uAmbLo,uAmbHi,Nn.y*.5+.5)*(1.-ext)*(.3+.7*A)+sky;
  vec3 tv=uTorch.xyz-P; float t2=dot(tv,tv); vec3 tl=tv/sqrt(t2+.001); vec3 tor=vec3(1.,.6,.28)*uTorch.w*(max(0.,dot(Nn,tl))*.8+.2)/(1.+t2*.16)*flick*min(1.,.5+t2*.07);
#ifdef DWARF
  tor=mix(tor,vec3(dot(tor,vec3(.36,.5,.14))),.34);
#endif
  if(ext>.3){ vec3 fa=vec3(0.); for(int i=0;i<5;i++){ vec4 q=uEL[i]; vec3 lv=q.xyz-P; float l2=dot(lv,lv); fa+=vec3(1.,.55,.22)*q.w*(max(0.,dot(Nn,lv*inversesqrt(l2+.01)))*.75+.25)*max(0.,1.-l2*.0065)/(1.+l2*.09); } tor+=fa*flick*ext; }
  float dif=1.-metal*.82; vec3 col=alb*dif*(irr+amb+sun+tor);
  vec3 F0=mix(vec3(.045),alb,metal); float g=1.-rough; float fr=pow(1.-max(0.,dot(Nn,V)),5.); vec3 F=F0+(1.-F0)*fr*g*.7; float pw=mix(6.,140.,g*g);
  col+=(Lc*pow(max(0.,dot(Nn,normalize(ld+V))),pw)*(1.+g*3.)*conc+sun*pow(max(0.,dot(Nn,normalize(uSunDir+V))),pw)*2.*g+tor*pow(max(0.,dot(Nn,normalize(tl+V))),pw)*2.*g)*F;
  vec3 R=reflect(-V,Nn); vec2 ru=(P.xz+R.xz*(1.2+2.6*g))/${W}.; vec3 Lr=texture2D(uLight,ru).rgb*inside(ru)*uGain*flick; Lr=Lr/(1.+.5*max(Lr.r,max(Lr.g,Lr.b)));
  float fw=mix(.4,.22+1.1*pow(max(0.,dot(R,ld)),3.),metal*conc); col+=(Lr*(.55+.45*R.y)*fw+amb*1.4+sun*.4)*F*(.16+g*1.05)*A;
  col+=emi;
  return col;
}
vec3 fogit(vec3 c,vec3 P,vec3 cam){ if(uFocoK>.01){ vec2 q=max(uFoco.xy-P.xz,P.xz-uFoco.zw); c*=1.-.66*uFocoK*smoothstep(.15,2.6,max(q.x,q.y)); } float d=length(P-cam); float ext=smoothstep(${W}.-2.,${W}.+6.,min(P.z,mix(P.z,cam.z,.35)));
#ifdef EXT
 ext=1.;
#endif
 float f=1.-exp(-d*uFog.x*mix(1.,.45,ext)); vec2 uv=P.xz/${W}.; vec3 gl=texture2D(uLight,uv).rgb*inside(uv)*.1*uGain; return mix(c,mix(uFogCol+gl*uWalk,uSkyFog,ext),f); }
`;

export function mk(vs, fs, o = {}) { const u = {}; for (const k in U) u[k] = U[k]; Object.assign(u, o.uniforms || {}); const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, ...o.params }); if (o.defines) m.defines = o.defines; return m; }

// --- Material de objetos: color por vértice, metal, brillo y tintes ---
const VS_PROP = /* glsl */`
attribute vec4 aMat; varying vec3 vP,vN,vC; varying vec4 vM; uniform vec3 uColA,uColB; uniform float uTime,uGreen; uniform vec3 uHoja;
#ifdef DWARF
varying vec3 vL;
#endif
#ifdef CLOTH
varying vec2 vUv2;
#endif
void main(){ vec3 p=position; mat4 im=mat4(1.);
#ifdef DWARF
 vL=position;
#endif
#ifdef USE_INSTANCING
 im=instanceMatrix;
#endif
 vec3 c=color; vec3 ic=vec3(1.);
#ifdef USE_INSTANCING_COLOR
 ic=instanceColor;
#endif
 if(aMat.w>7.5) c*=uHoja*(.86+.28*fract(im[3].x*.37+im[3].z*.71)); else if(aMat.w>6.5) c=mix(mix(vec3(.55,.61,.71),c,.12),c,smoothstep(.12,.5,uGreen+(fract(p.x*1.7+p.z*2.3)-.5)*.2)); else if(aMat.w>5.5) c=c; else if(aMat.w>4.5) c=mix(c,vec3(.045,.13,.04)*(.8+.5*fract(aMat.w*7.3+p.y*3.)),uGreen); else if(aMat.w>3.5) c=ic; else if(aMat.w>2.5) c*=ic; else if(aMat.w>1.5) c*=uColB; else if(aMat.w>.5) c*=uColA;
#ifdef CLOTH
 vUv2=uv; float s=(1.-uv.y); vec4 w0=im*vec4(0.,0.,0.,1.); p.z+=sin(uTime*1.7+w0.x*1.3+w0.z+uv.x*3.+uv.y*4.)*.07*s; p.x+=sin(uTime*1.1+w0.z*2.)*.03*s;
#endif
 vec4 wp=modelMatrix*im*vec4(p,1.); vP=wp.xyz; vN=normalize(mat3(modelMatrix)*mat3(im)*normal/ vec3(dot(im[0].xyz,im[0].xyz))); vC=c; vM=aMat; gl_Position=projectionMatrix*viewMatrix*wp; }`;
const FS_PROP = GL_COMMON + /* glsl */`
float hh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);} float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
varying vec3 vP,vN,vC; varying vec4 vM; uniform vec3 uColA; uniform float uNoche;
#ifdef DWARF
varying vec3 vL;
#endif
#ifdef CLOTH
varying vec2 vUv2; uniform sampler2D uCrest;
#endif
void main(){ vec3 Nn=normalize(vN); vec3 V=normalize(cameraPosition-vP); vec3 c=vC;
#ifdef DOUBLE_SIDED
 if(!gl_FrontFacing) Nn=-Nn;
#endif
#ifdef CLOTH
 vec4 t=texture2D(uCrest,vUv2); if(t.a<.5) discard; c=t.rgb;
#endif

#ifdef DWARF
 float dq=length(cameraPosition-vP), nr=clamp(1.-(dq-3.)/14.,0.,1.); float sk=0.;
 if(vM.x<.1&&vM.z<.3){
  if(vM.y>.83){ float g1=n3(vL*9.); float w=sin((vL.x+vL.z*.7)*230.)*sin(vL.y*250.); float f=n3(vec3(vL.x*7.,vL.y*3.,vL.z*7.)); c*=.8+.26*g1+.16*f+w*.1*nr; Nn=normalize(Nn+(vec3(f,n3(vL*22.),g1)-.5)*.22); }
  else if(vM.y>.705&&vM.w>2.5){ float h=n3(vec3(vL.x*46.,vL.y*7.,vL.z*46.)),h2=n3(vec3(vL.x*17.,vL.y*3.,vL.z*17.)); c*=.55+.55*h+.35*h2; Nn=normalize(Nn+vec3(h-.5,0.,h2-.5)*.5); }
  else if(vM.y>.57&&vM.y<.65&&vM.w>2.5){ sk=1.; c*=.94+.1*n3(vL*40.); }
  else if(vM.y>.66) { float g1=n3(vL*16.); c*=.72+.5*g1; }
 }
#else
 if(vM.y>.78&&vM.x<.1&&vM.z<.3){ float g1=n3(vP*2.3),g2=n3(vP*9.); c*=.74+.34*g1+.2*g2; Nn=normalize(Nn+(vec3(g2,n3(vP*9.+7.),n3(vP*9.+13.))-.5)*.28); }
#endif

 float e=vM.z; if(vM.w>5.5&&vM.w<6.5){ e*=uNoche; c=mix(vec3(.05,.07,.1),c,uNoche*.9+.1); } vec3 em=c*e*(e>1.?.62+.08*sin(uTime*9.+vP.x*3.):1.); vec3 col=shade(vP,Nn,V,c,vM.x,vM.y,1.,em);
#ifdef DWARF
 { float ri=pow(1.-max(0.,dot(Nn,V)),3.); vec2 lu=vP.xz/${W}.; vec3 la=min(texture2D(uLight,lu).rgb*inside(lu)*uGain,vec3(1.3))+uSkyFog*step(${W}.,vP.z)*.6; col+=(c*.8+.12)*la*ri*.42; col+=c*vec3(.34,.09,.04)*la*sk*.55; }
#endif

 gl_FragColor=vec4(outc(fogit(col,vP,cameraPosition)),1.); }`;
export const matProp = mk(VS_PROP, FS_PROP, { params: { vertexColors: true } });
export const matDwarf = mk(VS_PROP, FS_PROP, { params: { vertexColors: true }, defines: { DWARF: 1 } });
export const matDwarfD = mk(VS_PROP, FS_PROP, { params: { vertexColors: true, side: THREE.DoubleSide }, defines: { DWARF: 1 } });
export const matPropD = mk(VS_PROP, FS_PROP, { params: { vertexColors: true, side: THREE.DoubleSide } });
export const matCloth = mk(VS_PROP, FS_PROP, { params: { vertexColors: true }, defines: { CLOTH: 1 } });
export const matClothD = mk(VS_PROP, FS_PROP, { params: { vertexColors: true, side: THREE.DoubleSide }, defines: { CLOTH: 1 } });

// --- Material de muros y suelos con textura (albedo + normal + máscara) ---
const VS_TEX = /* glsl */`
attribute vec3 aTrim; attribute vec4 aTan; varying vec3 vP,vN,vC,vTr; varying vec4 vT; varying vec2 vU;
void main(){ vU=uv; vC=color; vTr=aTrim; vT=vec4(normalize(mat3(modelMatrix)*aTan.xyz),aTan.w); vec4 wp=modelMatrix*vec4(position,1.); vP=wp.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*wp; }`;
const FS_TEX = GL_COMMON + /* glsl */`
uniform sampler2D tA,tN,tM; uniform float uNS,uKing,uGreen; uniform vec3 uColA,uColB; varying vec3 vP,vN,vC,vTr; varying vec4 vT; varying vec2 vU;
void main(){ vec3 a=texture2D(tA,vU).rgb; a=pow(a,vec3(2.2)); vec3 m=texture2D(tM,vU).rgb; vec3 tn=texture2D(tN,vU).xyz*2.-1.; tn.xy*=uNS;
 vec3 Nn=normalize(vN); vec3 Tn=normalize(vT.xyz); vec3 B=cross(Nn,Tn)*vT.w; Nn=normalize(Tn*tn.x+B*tn.y+Nn*tn.z);
 vec3 c=a*vC; if(uKing>.5){ float sa=(a.r-a.b)/(a.r+a.b+.01); c=mix(c,uColA*(a.r*1.3+.05),smoothstep(.5,.8,sa)); c=mix(c,uColB*(a.b*1.3+.05),smoothstep(.5,.8,-sa)); }
 if(vP.z>${W}.-.5||vC.r>1.3){ float sn=smoothstep(1.15,1.55,vC.r)*uGreen*(1.-smoothstep(9.,26.,vP.y)); c=mix(c,a*vec3(.62,1.02,.3)*(.8+.5*a.g),sn); }
 float me=smoothstep(.35,.65,m.r); c=mix(c,vTr,me); float ro=mix(m.g,.3,me); vec3 V=normalize(cameraPosition-vP);
 vec3 emi=vTr*0.+mix(vec3(.25,.75,.95),vTr,.35)*m.b*(1.5+.5*sin(uTime*1.3+vP.x*.6+vP.y+vP.z*.6));
 vec3 col=shade(vP,Nn,V,c,me*.95,ro,.55+.45*clamp(a.g*2.5,0.,1.),emi); gl_FragColor=vec4(outc(fogit(col,vP,cameraPosition)),1.); }`;
export function texMat(t, ns = 1, king = 0, defines) { return mk(VS_TEX, FS_TEX, { uniforms: { tA: { value: t.a }, tN: { value: t.n }, tM: { value: t.m }, uNS: { value: ns }, uKing: { value: king } }, params: { vertexColors: true }, defines }); }

// --- Fuego: láminas que miran a la cámara ---
export const matFire = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: U.uTime, uDirect: U.uDirect }, vertexShader: `attribute vec4 iP; attribute vec3 iC; varying vec2 vU; varying vec3 vC; varying float vK; uniform float uTime; void main(){ vU=vec2(position.x*2.,position.y+.5); vC=iC; vK=iP.x*1.7+iP.z*2.3+iP.w; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 f=normalize(cameraPosition-iP.xyz); float up=clamp(1.-abs(f.y)*.55,.4,1.); vec3 u=normalize(vec3(viewMatrix[0][1],viewMatrix[1][1]+.8,viewMatrix[2][1])); vec3 p=iP.xyz+r*position.x*iP.w*.52+u*(position.y+.44)*iP.w*.74*up+f*.04; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vK; uniform float uTime,uDirect; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float t=uTime*1.5+vK; vec2 p=vU; float n=vn(vec2(p.x*2.2+vK,p.y*2.6-t*2.2))*.65+vn(vec2(p.x*5.+vK,p.y*5.-t*3.6))*.35; p.x+=(n-.5)*1.1*p.y; float w=.62*sqrt(clamp(p.y*5.,0.,1.))*pow(clamp(1.-p.y,0.,1.),.75); float d=abs(p.x)/max(w,.001); float b=(1.-smoothstep(.35,1.,d))*smoothstep(1.,.55,p.y+(n-.5)*.7); float core=smoothstep(.25,.95,b*(1.25-p.y)); vec3 c=mix(vC*vC*vec3(1.5,1.1,1.)*1.1,vC*2.+vec3(.22,.14,.05),core); float a=b; c*=a; if(uDirect>.5) c=pow(clamp(c,0.,1.),vec3(.6)); gl_FragColor=vec4(c,a*.75); }` });

// --- Agua, lava y niebla de la grieta ---
const VS_W = `varying vec3 vP; attribute vec3 color; varying vec3 vC; void main(){ vC=color; vec4 wp=modelMatrix*vec4(position,1.); vP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17;}`;
export const matWater = mk(VS_W, GL_COMMON + NOISE + `varying vec3 vP; varying vec3 vC; uniform float uGreen; void main(){ if(vP.z>${W}.+1.){ vec2 p=vP.xz; float t=uTime*.4; float a=fb(p*.55+vec2(t*.8,t*.5)),b=fb(p*.55+vec2(-t*.6,t*.7)),d=length(cameraPosition-vP),ca=exp(-d*.02); vec3 n=normalize(vec3((a-.5)*.42*ca,1.,(b-.5)*.42*ca)),V=normalize(cameraPosition-vP); float hi=(1.-smoothstep(.02,.3,uGreen)); float cr=smoothstep(.03,.0,abs(fb(p*.35)-.5))*.5; n=normalize(mix(n,vec3(0.,1.,0.),hi*.92)); float fr=.04+.96*pow(1.-max(0.,dot(n,V)),4.); vec3 R=reflect(-V,n); vec3 ci=uSkyFog*(1.15-.55*clamp(R.y,0.,1.)); vec3 fo=mix(vec3(.012,.05,.06),vec3(.03,.11,.12),fb(p*.08)); vec3 base=mix(fo,vec3(.42,.52,.6)*(.75+.3*fb(p*.8))+cr,hi*.85); vec3 c=base*(uSkyFog*.75+uSunCol*max(0.,uSunDir.y)*.8)*(1.-fr*.7)+ci*fr*mix(.95,.5,hi)+uSunCol*pow(max(0.,dot(R,uSunDir)),220.)*2.2; gl_FragColor=vec4(outc(fogit(c,vP,cameraPosition)),1.); return; } vec2 p=vP.xz; float t=uTime*.35; float a=fb(p*.9+vec2(t,t*.6)),b=fb(p*.9+vec2(-t*.7,t)); vec3 n=normalize(vec3((a-.5)*.55,1.,(b-.5)*.55)); vec3 V=normalize(cameraPosition-vP); float c=pow(1.-abs(fb(p*1.6+t)-fb(p*1.6-t+9.)),9.); vec3 col=shade(vP,n,V,mix(vec3(.01,.07,.1),vec3(.03,.2,.24),vC.r),0.,.06,1.,vec3(.05,.22,.26)*(.12+c*.32)*(.4+.6*vC.r)); gl_FragColor=vec4(outc(fogit(col,vP,cameraPosition)),1.); }`);
export const matLava = mk(VS_W, GL_COMMON + NOISE + `varying vec3 vP; varying vec3 vC; void main(){ vec2 p=vP.xz*.55; float t=uTime*.07; vec2 q=vec2(fb(p+t),fb(p+vec2(5.2,1.3)-t)); float f=fb(p*1.6+q*2.2+t); float cr=smoothstep(.62,.42,f); vec3 hot=mix(vec3(1.9,.34,.03),vec3(3.2,1.35,.25),smoothstep(.42,.25,f)); vec3 col=mix(vec3(.05,.022,.018),hot,cr); gl_FragColor=vec4(outc(fogit(col,vP,cameraPosition)),1.); }`);

// --- Sombra de contacto y vista previa ---
export const matShadow = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, uniforms: {}, vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }`, fragmentShader: `varying vec2 vU; void main(){ float r=length(vU); gl_FragColor=vec4(0.,0.,0.,.62*pow(max(0.,1.-r),1.3)); }` });
export const matGhost = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uC: { value: new THREE.Color('#9dffb8') } }, vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ mat4 im=mat4(1.);
#ifdef USE_INSTANCING
 im=instanceMatrix;
#endif
 vec4 w=modelMatrix*im*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*mat3(im)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec3 vN; varying vec3 vP; uniform vec3 uC; uniform float uTime; void main(){ float f=1.-abs(dot(normalize(vN),normalize(cameraPosition-vP))); gl_FragColor=vec4(uC*(.5+f),.2+.4*f+.06*sin(uTime*5.)); }` });

// --- Capa de marcas (órdenes) ---
export const matMark = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uTime: U.uTime }, vertexShader: `varying vec2 vU; varying vec3 vC; varying vec3 vP; void main(){ vU=uv; vC=vec3(1.);
#ifdef USE_INSTANCING_COLOR
 vC=instanceColor;
#endif
 vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec2 vU; varying vec3 vC; varying vec3 vP; uniform float uTime; void main(){ vec2 d=min(vU,1.-vU); float e=1.-smoothstep(.0,.09,min(d.x,d.y)); float s=smoothstep(.42,.5,abs(fract((vP.x+vP.z)*.5-uTime*.12)-.5)); gl_FragColor=vec4(vC,max(e*.55,.2+s*.22)); }` });

// ---------- Texturas talladas ----------
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function relief(w, h, draw, opt) { // draw(H,M,E) dibuja alturas (gris), ribete y brillo
  const cs = [0, 1, 2, 3].map(() => mkc(w, h)), X = cs.map(c => c.getContext('2d', { willReadFrequently: true })); X[0].fillStyle = '#808080'; X[1].fillStyle = X[2].fillStyle = '#000'; X[3].fillStyle = opt.base; X.forEach(x => x.fillRect(0, 0, w, h)); draw(...X, w, h);
  const [Hd, Md, Ed, Cd] = X.map(x => x.getImageData(0, 0, w, h).data), H = new Float32Array(w * h), out = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)], p = 8, s = p / w, gr = opt.grain ?? .5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; H[i] = Hd[i * 4] / 255 + (pfbm(x * s * 4, y * s * 4, p * 4, 3, opt.s || 0) - .5) * .13 * gr * (Md[i * 4] > 128 ? .15 : 1); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = i * 4, xl = y * w + (x + w - 1) % w, xr = y * w + (x + 1) % w, yu = ((y + h - 1) % h) * w + x, yd = ((y + 1) % h) * w + x;
    const st = (opt.str || 5), nx = (H[xl] - H[xr]) * st, ny = (H[yu] - H[yd]) * st, l = 1 / Math.hypot(nx, ny, 1); const n1 = pfbm(x * s, y * s, p, 4, 3 + (opt.s || 0)); let v = 1; const ve = opt.vein ? Math.pow(1 - Math.abs(pfbm(x * s * .5 + n1 * .8, y * s * .5, p >> 1, 4, 11 + (opt.s || 0)) * 2 - 1), opt.vs || 14) : 0;
    const cav = clamp(.5 + (H[i] - (H[xl] + H[xr] + H[yu] + H[yd]) / 4) * 6 + (H[i] - .5) * .9, .25, 1.25); const f = (.72 + n1 * .55) * (.55 + .5 * cav) * v;
    for (let c = 0; c < 3; c++) out[0][k + c] = clamp((Cd[k + c] / 255 * f + (opt.vein ? (hex(opt.vein)[c] - Cd[k + c] / 255) * ve * .85 : 0)) * 255, 0, 255); out[0][k + 3] = 255;
    out[1][k] = (nx * l * .5 + .5) * 255; out[1][k + 1] = (ny * l * .5 + .5) * 255; out[1][k + 2] = l * 127 + 128; out[1][k + 3] = 255;
    out[2][k] = Md[k]; out[2][k + 1] = clamp((opt.rough ?? .8) + (n1 - .5) * .35, .05, 1) * 255; out[2][k + 2] = Ed[k]; out[2][k + 3] = 255;
  }
  const T = out.map(d => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.flipY = false; t.needsUpdate = true; return t; });
  return { a: T[0], n: T[1], m: T[2] };
}
const g = v => { const k = Math.round(clamp(v) * 255); return `rgb(${k},${k},${k})`; };
const poly = (x, pts, fill, stroke, lw) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.lineJoin = 'miter'; x.stroke(); } };
const line = (x, pts, st, lw) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.strokeStyle = st; x.lineWidth = lw; x.lineJoin = 'miter'; x.stroke(); };
const bev = (x, a, b, w, h, lo, hi, s = 6) => { for (let i = 0; i <= s; i++) { x.fillStyle = g(lo + (hi - lo) * i / s); x.fillRect(a + i, b + i, w - i * 2, h - i * 2); } };
const octo = (cx, cy, r, c = .414) => { const k = r * c; return [[cx - k, cy - r], [cx + k, cy - r], [cx + r, cy - k], [cx + r, cy + k], [cx + k, cy + r], [cx - k, cy + r], [cx - r, cy + k], [cx - r, cy - k]]; };
const star8 = (cx, cy, r, q = .62, rot = 0) => { const o = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 + rot, R = i % 2 ? r * q : r; o.push([cx + Math.sin(a) * R, cy - Math.cos(a) * R]); } return o; };
// Glifos angulares propios
export const GLYPH = [[[0, 0, 0, 4], [0, 1, 2, 0], [0, 3, 2, 2]], [[1, 0, 1, 4], [1, 0, 0, 1.5], [1, 0, 2, 1.5]], [[0, 0, 0, 4], [2, 0, 2, 4], [0, 1, 2, 3]], [[0, 0, 2, 1], [2, 1, 0, 2], [0, 2, 2, 3], [2, 3, 0, 4]], [[1, 0, 1, 4], [0, 1, 2, 3], [2, 1, 0, 3]], [[0, 0, 0, 4], [0, 0, 2, 1.3], [2, 1.3, 0, 2.5]], [[1, 0, 2, 2], [2, 2, 1, 4], [1, 4, 0, 2], [0, 2, 1, 0]], [[0, 4, 0, 0], [0, 0, 2, 2], [2, 2, 2, 4]], [[1, 4, 1, 0], [1, 2, 0, 0], [1, 2, 2, 0]], [[0, 0, 2, 4], [2, 0, 0, 4], [0, 2, 2, 2]]];
export const glyph = (x, k, a, b, s, st, lw) => { x.strokeStyle = st; x.lineWidth = lw; x.lineCap = 'square'; x.beginPath(); for (const [p, q, r, t] of GLYPH[k % GLYPH.length]) { x.moveTo(a + p * s, b + q * s); x.lineTo(a + r * s, b + t * s); } x.stroke(); };

// Muro: 512 x 640 = 4 m de ancho; zócalo 1 m (abajo), panel 3 m, friso 1 m (arriba)
const WALLDRAW = [
  (H, M, E, C, w, h) => { const R = RNG(5); for (let r = 0; r < 10; r++) { const y = r * 64; let x = -R.i(0, 60); H.fillStyle = g(.2); while (x < w) { const b = R.i(70, 150); for (const o of [0, -w, w]) { bev(H, x + o + 2, y + 2, b - 4, 60, .3, .5 + R.f() * .16, 7); C.fillStyle = `rgba(${R.chance(.5) ? '255,240,220' : '20,24,34'},${R.f() * .13})`; C.fillRect(x + o, y, b, 64); } x += b; } } H.fillStyle = g(.22); H.fillRect(0, 126, w, 5); H.fillRect(0, 509, w, 5); },
  (H, M, E, C, w, h) => { frame(H, M, w, h, .5); for (const cx of [128, 384]) { bev(H, cx - 112, 148, 224, 344, .5, .36, 8); for (let k = 0; k < 4; k++) poly(H, [[cx, 168 + k * 26], [cx + 92 - k * 22, 320], [cx, 472 - k * 26], [cx - 92 + k * 22, 320]], g(k % 2 ? .4 : .62)); line(H, [[cx - 96, 164], [cx - 96, 230], [cx - 60, 164], [cx - 96, 164]], g(.66), 6); line(H, [[cx + 96, 164], [cx + 96, 230], [cx + 60, 164], [cx + 96, 164]], g(.66), 6); line(H, [[cx - 96, 476], [cx - 96, 410], [cx - 60, 476], [cx - 96, 476]], g(.66), 6); line(H, [[cx + 96, 476], [cx + 96, 410], [cx + 60, 476], [cx + 96, 476]], g(.66), 6); } },
  (H, M, E, C, w, h) => { frame(H, M, w, h, .5, 1); for (const cx of [128, 384]) { bev(H, cx - 114, 146, 228, 348, .52, .4, 6); for (const [r, l] of [[96, 7], [70, 5], [44, 5]]) for (const X of [H, M]) line(X, [[cx - r, 320 - r * 1.45], [cx - r * .35, 320 - r * 1.45], [cx - r * .35, 320 - r * 1.1], [cx + r * .35, 320 - r * 1.1], [cx + r * .35, 320 - r * 1.45], [cx + r, 320 - r * 1.45], [cx + r, 320 + r * 1.45], [cx + r * .35, 320 + r * 1.45], [cx + r * .35, 320 + r * 1.1], [cx - r * .35, 320 + r * 1.1], [cx - r * .35, 320 + r * 1.45], [cx - r, 320 + r * 1.45], [cx - r, 320 - r * 1.45]].slice(0), X === H ? g(.7) : '#fff', l); poly(H, octo(cx, 320, 24), g(.75)); poly(M, octo(cx, 320, 20), '#fff'); poly(H, octo(cx, 320, 9), g(.4)); poly(M, octo(cx, 320, 9), '#000'); } },
  (H, M, E, C, w, h) => { frame(H, M, w, h, .5, 1); for (const cx of [128, 384]) { bev(H, cx - 108, 150, 216, 340, .5, .62, 9); for (const X of [H, M]) line(X, [[cx - 84, 174], [cx + 84, 174], [cx + 84, 466], [cx - 84, 466], [cx - 84, 174], [cx + 84, 174]], X === H ? g(.52) : '#fff', 5); poly(H, star8(cx, 320, 62), g(.72)); poly(M, star8(cx, 320, 62), null, '#fff', 5); poly(H, octo(cx, 320, 26), g(.5)); for (const X of [H, M]) { line(X, [[cx, 190], [cx, 252]], X === H ? g(.72) : '#fff', 4); line(X, [[cx, 388], [cx, 450]], X === H ? g(.72) : '#fff', 4); } } },
  (H, M, E, C, w, h) => { const R = RNG(9); frame(H, M, w, h, .5, 1); for (const cx of [128, 384]) { bev(H, cx - 112, 148, 224, 344, .5, .4, 8); for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { const k = R.i(0, 9), a = cx - 86 + q * 66, b = 166 + r * 80; glyph(H, k, a, b, 15, g(.18), 9); E.shadowColor = '#fff'; E.shadowBlur = 9; glyph(E, k, a, b, 15, '#fff', 4); E.shadowBlur = 0; } } for (let i = 0; i < 16; i++) { glyph(E, R.i(0, 9), i * 32 + 9, 48, 7, '#bbb', 2.5); } },
];
function frame(H, M, w, h, v, metal) { // friso arriba (0-128), zócalo abajo (512-640)
  H.fillStyle = g(.56); H.fillRect(0, 0, w, 128); bev(H, -9, 8, w + 18, 26, .56, .74, 5); bev(H, -9, 98, w + 18, 26, .56, .74, 5); for (let i = 0; i < 8; i++) { const x = i * 64; for (const X of metal ? [H, M] : [H]) { line(X, [[x + 6, 90], [x + 6, 44], [x + 50, 44], [x + 50, 78], [x + 24, 78], [x + 24, 60], [x + 36, 60]], X === H ? g(.8) : '#fff', 6); } }
  H.fillStyle = g(.62); H.fillRect(0, 512, w, 128); bev(H, -9, 516, w + 18, 22, .6, .8, 5); bev(H, -9, 596, w + 18, 44, .62, .84, 6); if (metal) { M.fillStyle = '#fff'; M.fillRect(0, 550, w, 7); M.fillRect(0, 580, w, 7); } for (let i = 0; i < 16; i++) poly(H, [[i * 32 + 4, 574], [i * 32 + 16, 560], [i * 32 + 28, 574]], g(.8)); H.fillStyle = g(.3); H.fillRect(0, 128, 6, 384); H.fillRect(w - 6, 128, 6, 384); H.fillRect(250, 128, 12, 384); }
const WALLOPT = [{ base: '#7f776b', str: 5 }, { base: '#858b93', str: 5, s: 1 }, { base: '#3f4049', str: 5, vein: '#8c6b3a', vs: 26, rough: .45, grain: .3, s: 2 }, { base: '#bdb8ae', str: 4, vein: '#75899a', vs: 12, rough: .32, grain: .15, s: 3 }, { base: '#3a4450', str: 5, rough: .5, grain: .4, s: 4 }];
// Suelo: 512 x 512 = 4 m
const FLOORDRAW = [
  (H, M, E, C, w) => { const R = RNG(3); H.fillStyle = g(.2); H.fillRect(0, 0, w, w); const c = [[0, 0, 2, 1], [2, 0, 1, 1], [3, 0, 1, 2], [0, 1, 1, 2], [1, 1, 2, 1], [1, 2, 1, 2], [2, 2, 2, 1], [0, 3, 1, 1], [2, 3, 2, 1]]; for (const [a, b, p, q] of c) { bev(H, a * 128 + 3, b * 128 + 3, p * 128 - 6, q * 128 - 6, .3, .52 + R.f() * .12, 6); C.fillStyle = `rgba(${R.chance(.5) ? '255,240,215' : '15,20,30'},${R.f() * .16})`; C.fillRect(a * 128, b * 128, p * 128, q * 128); } },
  (H, M, E, C, w) => { H.fillStyle = g(.25); H.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { bev(H, i * 128 + 2, j * 128 + 2, 124, 124, .35, .55, 5); C.fillStyle = (i + j) % 2 ? '#c9c2b4' : '#4b4a50'; C.fillRect(i * 128, j * 128, 128, 128); } },
  (H, M, E, C, w) => { H.fillStyle = g(.5); H.fillRect(0, 0, w, w); for (const [cx, cy] of [[128, 128], [384, 128], [128, 384], [384, 384]]) { C.fillStyle = '#343339'; poly(C, star8(cx, cy, 118), '#33343b'); poly(C, star8(cx, cy, 70), '#a79c8a'); poly(C, octo(cx, cy, 30), '#5b2f2f'); for (const r of [118, 70]) { poly(H, star8(cx, cy, r), null, g(.62), 7); poly(M, star8(cx, cy, r), null, '#fff', 6); } poly(M, octo(cx, cy, 30), null, '#fff', 4); } for (const [cx, cy] of [[0, 0], [256, 0], [512, 0], [0, 256], [256, 256], [512, 256], [0, 512], [256, 512], [512, 512]]) { poly(C, octo(cx, cy, 44), '#6d675d'); poly(M, octo(cx, cy, 44), null, '#fff', 5); } },
  (H, M, E, C, w) => { H.fillStyle = g(.5); H.fillRect(0, 0, w, w); for (const X of [M, H]) { const s = X === M ? '#fff' : g(.56); X.strokeStyle = s; X.lineWidth = 3; for (const k of [0, 256]) { X.strokeRect(k + 20, 20, 216, 216); X.strokeRect(k + 20, 276, 216, 216); } for (const [cx, cy] of [[0, 0], [256, 0], [512, 0], [0, 256], [256, 256], [512, 256], [0, 512], [256, 512], [512, 512]]) poly(X, [[cx, cy - 46], [cx + 46, cy], [cx, cy + 46], [cx - 46, cy]], null, s, 3); } H.fillStyle = g(.42); for (const k of [0, 256]) { H.fillRect(k - 1, 0, 2, w); H.fillRect(0, k - 1, w, 2); } },
  (H, M, E, C, w) => { const t = 16, A = '#e02020', B = '#2040e0', Kk = '#d9d2c2', D = '#26262b'; for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const x = (i % 16) - 7.5, y = (j % 16) - 7.5, q = ((i >> 4) + (j >> 4)) % 2, a = Math.abs(x) + Math.abs(y), b = Math.max(Math.abs(x), Math.abs(y)); let c = Kk; if (b > 7) c = D; else if (b > 6) c = q ? A : B; else if (a > 9) c = Kk; else if (a > 7) c = D; else if (a > 4) c = q ? B : A; else if (a > 2) c = Kk; else c = q ? A : B; C.fillStyle = c; C.fillRect(i * t, j * t, t, t); bev(H, i * t + .5, j * t + .5, t - 1, t - 1, .36, .54, 2); if (a > 7 && a <= 9) { M.fillStyle = '#fff'; M.fillRect(i * t + 1, j * t + 1, t - 2, t - 2); } } },
];
const FLOOROPT = [{ base: '#8a8274', rough: .75, s: 6 }, { base: '#888888', rough: .38, grain: .2, s: 7 }, { base: '#7c746a', rough: .34, grain: .12, str: 3, s: 8 }, { base: '#15161c', rough: .06, grain: .02, str: 2, vein: '#4d5870', vs: 22, s: 9 }, { base: '#888888', rough: .3, grain: .15, str: 3, s: 10 }];

const TC = {};
export const wallMat = i => TC['w' + i] || (TC['w' + i] = texMat(relief(512, 640, WALLDRAW[i], WALLOPT[i]), 1));
export const floorMat = i => TC['f' + i] || (TC['f' + i] = texMat(relief(512, 512, FLOORDRAW[i], FLOOROPT[i]), .9, i === 4 ? 1 : 0));
export const extMat = () => TC.ext || (rockMat(), TC.ext = texMat(TC.rockT, 1, 0, { EXT: 1 }));
export const rockMat = () => TC.rock || (TC.rock = texMat(TC.rockT = relief(512, 512, (H, M, E, C, w) => { const im = H.getImageData(0, 0, w, w), d = im.data; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const a = pfbm(x / 32, y / 32, 16, 5, 1), r = 1 - Math.abs(pfbm(x / 64 + a * .7, y / 64, 8, 4, 5) * 2 - 1), v = clamp(a * .9 + Math.pow(r, 9) * -.24 + .06) * 255, k = (y * w + x) * 4; d[k] = d[k + 1] = d[k + 2] = v; } H.putImageData(im, 0, 0); }, { base: '#a39c92', str: 9, grain: 1.2, rough: .9, s: 20 }), 1.1));
