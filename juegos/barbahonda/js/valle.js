// El valle: terreno, caminos, río, lago, bosque y la montaña vista desde fuera
import * as THREE from './lib/three.module.min.js';
import { W, RH, clamp, lerp, smooth, fbm2, noise2, hash3, lin } from './util.js';
import { U, mk, GL_COMMON, rockMat, matProp, matWater } from './materials.js';
import { get, FLAMES } from './models.js';

export const VX0 = -150, VX1 = 282, VZ0 = W, VZ1 = W + 330, CS = 3, NX = (VX1 - VX0) / CS, NZ = (VZ1 - VZ0) / CS, WL = -2.2;
// Sitios del valle. r: radio llano, h: altura
export const SITIOS = {
  vado: { n: 'Vado Largo', x: 146, z: 258, r: 27, h: .4 }, marti: { n: 'Martillejo', x: -62, z: 240, r: 24, h: 5 }, carri: { n: 'Los Carrizos', x: 66, z: 348, r: 19, h: -.9 }, torre: { n: 'Torre Rota', x: 222, z: 364, r: 21, h: 8 },
};
// Parajes: sitios de aventura. Se alisan después de sembrar para no mover los árboles ya numerados de los reinos guardados
export const PARAJES = {
  posada: { n: 'La Barba Colgante', x: 90, z: 212, r: 14 }, maga: { n: 'Torre de Brumelda', x: -14, z: 314, r: 13 }, tumulos: { n: 'Túmulos Callados', x: -74, z: 322, r: 18 }, circulo: { n: 'Círculo de Piedras', x: 130, z: 186, r: 12 },
  cubil: { n: 'Cubil de la Sierpe', x: 206, z: 194, r: 19 }, campa: { n: 'Campamento trasgo', x: 158, z: 348, r: 20 }, barba: { n: 'Mina de Barbahúmeda', x: -92, z: 204, r: 13 }, llano: { n: 'Llano de los Cuervos', x: 8, z: 268, r: 30 },
};
const cat = P => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2)); for (let k = 0; k < n; k++) { const t = k / n, f = q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); o.push([f(0), f(1)]); } } o.push(P[P.length - 1]); return o; };
const TRONCO = [[64, 129], [64, 140], [60, 160], [66, 184], [73, 206], [70, 226]];
export const CAMINOS = { // del portón a cada sitio, para caravanas y caminantes
  vado: cat([...TRONCO, [96, 238], [122, 246], [146, 256]]), marti: cat([...TRONCO, [40, 233], [8, 223], [-26, 236], [-58, 240]]), carri: cat([...TRONCO, [58, 262], [47, 300], [57, 332], [66, 350]]), torre: cat([...TRONCO, [96, 238], [122, 246], [146, 256], [162, 284], [181, 316], [203, 344], [218, 360]]),
};
export const SENDAS = { // veredas de tierra hasta cada paraje
  posada: cat([[71, 222], [80, 218], [90, 214]]), llano: cat([[24, 227], [18, 240], [10, 258]]), maga: cat([[10, 258], [2, 284], [-8, 300], [-14, 311]]), tumulos: cat([[-62, 250], [-72, 276], [-75, 306]]), circulo: cat([[98, 238], [112, 214], [127, 192]]), cubil: cat([[156, 244], [178, 226], [197, 206]]), campa: cat([[186, 322], [174, 334], [162, 344]]), barba: cat([[-68, 232], [-82, 218], [-90, 207]]),
};
const RIO = cat([[300, 196], [262, 214], [226, 240], [192, 268], [164, 288], [138, 314], [112, 346], [92, 376]]), LAGO = [62, 402, 66, 44], VADO = [163, 289];
const near = (L, x, z) => { let m = 1e9; for (const p of L) { const d = (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z); if (d < m) m = d; } return Math.sqrt(m); };
const allRoad = [...CAMINOS.vado, ...CAMINOS.marti, ...CAMINOS.carri, ...CAMINOS.torre], wN = NX + 1, H = new Float32Array(wN * (NZ + 1)), Rd = new Float32Array(wN * (NZ + 1));
const lagoD = (x, z) => Math.hypot((x - LAGO[0]) / LAGO[2], (z - LAGO[1]) / LAGO[3]) + (fbm2(x * .03 + 5, z * .03, 3) - .5) * .35;
(function alzar() {
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = VX0 + i * CS, z = VZ0 + j * CS, dr = near(allRoad, x, z), dv = near(RIO, x, z), k = j * wN + i; Rd[k] = dr;
    const b = (fbm2(x * .011 + 3, z * .011 + 1, 3) - .5) * 15 + 1.4; let h = b * smooth(2, 70, Math.max(0, z - W - 10)) + smooth(5, 44, dr) * ((fbm2(x * .032 + 9, z * .032, 4) - .36) * 21 + smooth(30, 90, dr) * 5);
    h = lerp(h, WL + 1.3 + (h - WL) * .12, smooth(42, 13, dv) * .9);
    for (const s in SITIOS) { const q = SITIOS[s], d = Math.hypot(x - q.x, z - q.z); h = lerp(h, q.h + (h - q.h) * .03, smooth(q.r * 1.75, q.r * .85, d)); }
    const ld = lagoD(x, z); h = lerp(h, WL + .7 + (h - WL) * .15, smooth(1.5, 1.08, ld)); h = lerp(h, WL - 3.4, smooth(1.09, .82, ld)); { const f = Math.hypot(x - VADO[0], z - VADO[1]); h = lerp(h, lerp(WL - 2.2, WL - .28, smooth(13, 7, f)), smooth(10.5, 4.5, dv)); }
    const e = Math.max(smooth(-100, -150, x), smooth(236, 282, x), smooth(W + 290, W + 330, z)); h += e * e * (34 + fbm2(x * .05, z * .05, 4) * 46) + e * 5; const fr = smooth(26, 7, z - W) * smooth(13, 34, Math.abs(x - 64)); h += fr * (2 + fbm2(x * .09, z * .09, 3) * 5); h *= smooth(W, W + 15, z + (Math.abs(x - 64) < 13 ? 0 : 6)); H[k] = h;
  }
})();
export function groundH(x, z) { if (z <= VZ0) return 0; const u = clamp((x - VX0) / CS, 0, NX - .001), v = clamp((z - VZ0) / CS, 0, NZ - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * wN + i, h0 = H[k], h1 = H[k + 1], h2 = H[k + wN], h3 = H[k + wN + 1]; return b > a ? h0 + (h2 - h0) * b + (h3 - h2) * a : h0 + (h3 - h1) * b + (h1 - h0) * a; }
export const roadD = (x, z) => { const i = clamp(Math.round((x - VX0) / CS), 0, NX), j = clamp(Math.round((z - VZ0) / CS), 0, NZ); return Rd[j * wN + i]; };
export const enAgua = (x, z) => groundH(x, z) < WL - .04, hondo = (x, z) => groundH(x, z) < WL - .75;
// ¿Se puede pisar? (sin contar árboles ni casas)
export const okOut = (x, z) => x > -112 && x < 244 && z > W + .4 && z < W + 298 && !hondo(x, z) && !(z < W + 6 && Math.abs(x - 64) > 11);
export const camino = (id, s) => { const L = CAMINOS[id], i = clamp(s / 2, 0, L.length - 1.001), a = i | 0, f = i - a, p = L[a], q = L[a + 1]; return [lerp(p[0], q[0], f), lerp(p[1], q[1], f), Math.atan2(q[0] - p[0], q[1] - p[1])]; };
export const RIOP = RIO; export const largo = id => (CAMINOS[id].length - 1) * 2;
export const lugarDe = (x, z) => { for (const s in SITIOS) if (Math.hypot(x - SITIOS[s].x, z - SITIOS[s].z) < SITIOS[s].r + 6) return s; return null; };
export const parajeDe = (x, z, m = 4) => { for (const s in PARAJES) if (Math.hypot(x - PARAJES[s].x, z - PARAJES[s].z) < PARAJES[s].r + m) return s; return null; };
export function rumbo(x, z) { const s = lugarDe(x, z); if (s) return SITIOS[s].n; const p = parajeDe(x, z); if (p) return PARAJES[p].n; if (z < W + 26 && Math.abs(x - 64) < 40) return 'A las puertas'; if (Math.hypot(x - 70, z - 226) < 15) return 'El Cruce'; if (lagoD(x, z) < 1.3) return 'Orilla del lago'; if (near(RIO, x, z) < 14) return 'Ribera del Fresno'; if (bosque(x, z) > .5) return 'Bosque del Musgo'; return 'El valle'; }

// ---------- Árboles, matas y peñas ----------
export const CAMPOS = [[118, 226, 26, 17, .2], [172, 236, 22, 18, -.35], [116, 272, 20, 24, .1], [-30, 262, 20, 14, .3], [-88, 262, 16, 18, 0]];
const bosque = (x, z) => smooth(.49, .6, fbm2(x * .0165 + 3.3, z * .0165 + 7.1, 3));
export const ARB = []; const celda = new Map(), CK = 6, ck = (x, z) => Math.floor(x / CK) * 1000 + Math.floor(z / CK);
(function sembrar() {
  for (let j = 0; j < 58; j++) for (let i = 0; i < 78; i++) {
    const h1 = hash3(i, j, 5), h2 = hash3(i, j, 9), h3 = hash3(i, j, 13), h4 = hash3(i, j, 21), x = -132 + i * 5 + h1 * 4.2, z = W + 6 + j * 5 + h2 * 4.2, f = bosque(x, z); if (h3 > .11 + f * .7) continue; const d = roadD(x, z); if (d < 5.5 + h4 * 3) continue; if (z < W + 24 && Math.abs(x - 64) < 21) continue; const g = groundH(x, z); if (g < WL + .55) { if (g > WL - .25 && h4 < .7 && !(Math.hypot(x - VADO[0], z - VADO[1]) < 12)) ARB.push({ k: 'junco', x, z, y: g, s: .8 + h4 * .7, r: h1 * 6, i: ARB.length }); continue; }
    let bad = 0; for (const s in SITIOS) { const q = SITIOS[s]; if (Math.hypot(x - q.x, z - q.z) < q.r + 3) bad = 1; } for (const c of CAMPOS) if (Math.hypot(x - c[0], z - c[1]) < Math.hypot(c[2], c[3]) / 2 + 1.5) bad = 1; if (bad) continue; const k = h4 < .1 ? 'penasco' : h4 < .17 ? 'mata' : (z > W + 150 ? h4 > .58 : h4 > .9) ? 'roble' : h4 > .5 ? 'pinoB' : 'pinoA'; ARB.push({ k, x, z, y: g - .12, s: k === 'penasco' ? .7 + h1 * 1.1 : k === 'mata' ? .8 + h1 * .6 : .85 + h2 * .65, r: h1 * 6.28, i: ARB.length, t: k[0] === 'p' && k !== 'penasco' || k === 'roble' ? 1 : 0 });
  }
  // alisar los parajes y despejar sus árboles (se quedan en la lista, marcados con no)
  for (const s in PARAJES) { const q = PARAJES[s]; q.h = Math.max(WL + 1.5, groundH(q.x, q.z)); for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const d = Math.hypot(VX0 + i * CS - q.x, VZ0 + j * CS - q.z); if (d < q.r * 1.7) { const k = j * wN + i; H[k] = lerp(H[k], q.h + (H[k] - q.h) * .08, smooth(q.r * 1.7, q.r * .95, d)); } } }
  const veredas = Object.values(SENDAS).flat(); for (const a of ARB) { let q = 0; for (const s in PARAJES) if (Math.hypot(a.x - PARAJES[s].x, a.z - PARAJES[s].z) < PARAJES[s].r + 1) q = 1; if (!q && a.k !== 'mata' && a.k !== 'junco') for (const p of veredas) if (Math.abs(p[0] - a.x) < 2.4 && Math.abs(p[1] - a.z) < 2.4) q = 1; if (q) { a.no = 1; a.t = 0; } else a.y = groundH(a.x, a.z) - (a.k === 'junco' ? 0 : .12); }
  for (const a of ARB) if (!a.no && a.k !== 'mata' && a.k !== 'junco') { const k = ck(a.x, a.z); (celda.get(k) || celda.set(k, []).get(k)).push(a); }
})();
export const cerca = (x, z, r, f) => { const n = Math.ceil(r / CK); for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) for (const t of celda.get(ck(x + a * CK, z + b * CK)) || []) { const d = Math.hypot(t.x - x, t.z - z); if (d < r + .6 * t.s) f(t, d); } };
export const troncoR = t => t.k === 'penasco' ? 1.05 * t.s : .34 * t.s;

// ---------- Texturas del suelo ----------
const SC = 2, FX = []; // px por metro
export const HUELLAS = FX; // {x,z,w,d,r} que oscurecen el suelo; las casas se apuntan aquí
function pintar() {
  const c = document.createElement('canvas'); c.width = (VX1 - VX0) * SC; c.height = (VZ1 - VZ0) * SC; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.scale(SC, SC); x.translate(-VX0, -VZ0); x.globalCompositeOperation = 'lighter'; x.lineCap = x.lineJoin = 'round';
  const st = (L, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); L.forEach((p, i) => { const q = (noise2(p[0] * .3, p[1] * .3) - .5) * .9; i ? x.lineTo(p[0] + q, p[1] - q) : x.moveTo(p[0], p[1] - 3); }); x.stroke(); };
  const R = [TRONCO.length ? cat(TRONCO) : [], ...Object.keys(CAMINOS).map(k => CAMINOS[k].slice(k === 'torre' ? 62 : 48))]; for (const L of Object.values(SENDAS)) for (const [w, v] of [[3.4, 26], [2.6, 40], [1.8, 50]]) st(L, w, `rgb(${v},0,0)`); for (const L of R) for (const [w, v] of [[6.4, 26], [5.4, 34], [4.4, 50], [3.4, 60], [2.4, 40]]) st(L, w, `rgb(${v},0,0)`);
  for (const s of ['vado', 'marti', 'carri', 'torre']) { const q = SITIOS[s]; for (let k = 0; k < 46; k++) { const a = hash3(k, 3, 1) * 6.28, d = Math.sqrt(hash3(k, 5, 2)) * q.r * .72, r = 2.5 + hash3(k, 7, 3) * 4, X = q.x + Math.sin(a) * d, Z = q.z + Math.cos(a) * d, gr = x.createRadialGradient(X, Z, 0, X, Z, r); gr.addColorStop(0, 'rgba(120,0,0,.55)'); gr.addColorStop(1, 'rgba(120,0,0,0)'); x.fillStyle = gr; x.fillRect(X - r, Z - r, r * 2, r * 2); } }
  { const gr = x.createRadialGradient(64, W + 5, 2, 64, W + 5, 15); gr.addColorStop(0, 'rgba(190,0,0,.9)'); gr.addColorStop(1, 'rgba(190,0,0,0)'); x.fillStyle = gr; x.fillRect(48, W - 10, 32, 32); }
  for (const [a, b, w, d, r] of CAMPOS) { x.save(); x.translate(a, b); x.rotate(-r); for (let k = 0; k < 4; k++) { x.fillStyle = 'rgb(0,64,0)'; x.fillRect(-w / 2 + k * .35, -d / 2 + k * .35, w - k * .7, d - k * .7); } x.restore(); }
  const osc = (X, Z, r, a) => { const gr = x.createRadialGradient(X, Z, 0, X, Z, r); gr.addColorStop(0, `rgba(0,0,255,${a})`); gr.addColorStop(.35, `rgba(0,0,255,${a * .72})`); gr.addColorStop(1, 'rgba(0,0,255,0)'); x.fillStyle = gr; x.fillRect(X - r, Z - r, r * 2, r * 2); };
  for (const s in PARAJES) if (s !== 'llano') { const q = PARAJES[s], r = q.r * .62, gr = x.createRadialGradient(q.x, q.z, 0, q.x, q.z, r); gr.addColorStop(0, 'rgba(150,0,0,.85)'); gr.addColorStop(1, 'rgba(150,0,0,0)'); x.fillStyle = gr; x.fillRect(q.x - r, q.z - r, r * 2, r * 2); }
  for (const t of ARB) if (t.no) continue; else if (t.t) osc(t.x, t.z, 2.5 * t.s, .62); else if (t.k === 'penasco') osc(t.x, t.z, 2.3 * t.s, .6);
  for (const f of FX) { x.save(); x.translate(f.x, f.z); x.rotate(-(f.r || 0)); for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(0,0,255,.2)'; const e = 1.5 - k * .34; x.beginPath(); x.roundRect ? x.roundRect(-f.w / 2 - e, -f.d / 2 - e, f.w + e * 2, f.d + e * 2, 1.2) : x.rect(-f.w / 2 - e, -f.d / 2 - e, f.w + e * 2, f.d + e * 2); x.fill(); } x.restore(); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
const VS = /* glsl */`varying vec3 vP,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = GL_COMMON + /* glsl */`
uniform sampler2D tA,tN,tS; uniform float uGreen,uOto; varying vec3 vP,vN;
vec3 lee(vec2 u){ return pow(texture2D(tA,u).rgb,vec3(2.2)); }
void main(){ vec3 Nn=normalize(vN),V=normalize(cameraPosition-vP); float sl=1.-Nn.y; vec2 uv=vP.xz;
#ifdef MONTE
 vec3 w=pow(abs(Nn),vec3(5.)); w/=w.x+w.y+w.z; vec3 a=lee(vP.zy/7.)*w.x+lee(uv/7.)*w.y+lee(vP.xy/7.)*w.z, b=lee(vP.zy/31.+.3)*w.x+lee(uv/31.+.3)*w.y+lee(vP.xy/31.+.3)*w.z; vec3 tn=(texture2D(tN,vP.zy/7.).xyz*2.-1.).zyx*w.x*vec3(sign(Nn.x),1.,1.)+(texture2D(tN,uv/7.).xyz*2.-1.).xzy*w.y+(texture2D(tN,vP.xy/7.).xyz*2.-1.)*w.z; vec3 s=vec3(0.);
 vec3 tb=(texture2D(tN,vP.zy/31.+.3).xyz*2.-1.).zyx*w.x*vec3(sign(Nn.x),1.,1.)+(texture2D(tN,uv/31.+.3).xyz*2.-1.).xzy*w.y+(texture2D(tN,vP.xy/31.+.3).xyz*2.-1.)*w.z; vec3 N2=normalize(Nn+tn*.55+tb*.7);
#else
 vec3 a=lee(uv/6.),b=lee(uv/27.+.37); if(sl>.12){ vec2 w=pow(abs(Nn.xz),vec2(4.)); w/=w.x+w.y; float k=smoothstep(.12,.3,sl); a=mix(a,lee(vP.zy/7.)*w.x+lee(vP.xy/7.)*w.y,k); b=mix(b,lee(vP.zy/33.)*w.x+lee(vP.xy/33.)*w.y,k); float lj=smoothstep(60.,170.,length(cameraPosition-vP))*k; if(lj>.01){ vec3 L=lee(vP.zy/vec2(171.,96.)+.2)*w.x+lee(vP.xy/vec2(171.,96.)+.2)*w.y; a=mix(a,L,lj*.85); b=mix(b,L,lj*.9); } } vec3 tn=(texture2D(tN,uv/6.).xyz*2.-1.).xzy,tb=(texture2D(tN,uv/27.+.37).xyz*2.-1.).xzy; vec3 s=texture2D(tS,(uv-vec2(${VX0}.,${VZ0}.))/vec2(${VX1 - VX0}.,${VZ1 - VZ0}.)).rgb; vec3 N2=normalize(Nn+tn*vec3(.35,.2,.35)+tb*vec3(.25,.1,.25));
#endif
 float g=clamp(a.g*2.6,0.,1.4),m=clamp(b.g*2.6,0.,1.4); float far=smoothstep(20.,90.,length(cameraPosition-vP)); g=mix(g,.8,far*.5);
 vec3 ro=mix(a,b,.35)*vec3(1.12,1.06,1.0)*(.75+.5*m); ro*=.82+.18*sin(vP.y*1.35+m*5.);
 float m3=clamp(lee(uv/83.+.11).g*2.8,0.,1.4); vec3 hi=mix(mix(vec3(.045,.105,.02),vec3(.115,.165,.035),smoothstep(.25,1.,m)),vec3(.06,.13,.045),smoothstep(.55,1.1,m3)); hi=mix(hi,vec3(.185,.115,.03),uOto*smoothstep(.35,1.05,m*.6+m3*.5)*.85)*(.45+.75*g);
 vec3 ni=vec3(.53,.59,.7)*(.78+.26*g);
#ifdef MONTE
 float cub=clamp(1.-smoothstep(uGreen*42.-6.,uGreen*42.+18.,vP.y+m*14.),0.,1.); float es=.5+.5*sin(vP.y*.55+m*2.6+sin(vP.x*.05+vP.z*.04)*2.); vec3 c=ro*mix(vec3(.62,.63,.7),vec3(.98,.95,.93),es)*mix(.78,1.08,smoothstep(.3,1.1,lee(vec2(vP.x+vP.z,vP.y)/77.).g*2.8)); float cap=mix(smoothstep(.45,.7,N2.y+(m-.6)*.2),smoothstep(.8,.96,Nn.y+(m-.6)*.25),cub); c=mix(c,mix(ni,hi,cub),cap);
#else
 float um=uGreen*1.5-.35; float sn=1.-smoothstep(um-.18,um+.18,m*.8+smoothstep(14.,30.,vP.y)*1.2-(.04)); sn=1.-sn; sn=clamp(sn,0.,1.); vec3 c=mix(hi,ni,sn); c=mix(c,ro,smoothstep(.16,.34,sl+(m-.6)*.08));
 float su=smoothstep(.12,.55,s.r); vec3 ti=vec3(.3,.225,.15)*(.55+.75*g); ti=mix(ti,ni*.86,sn*.38*(1.-smoothstep(.5,.95,s.r))); c=mix(c,ti,su*.95);
 float ca=smoothstep(.2,.7,s.g),fu=.5+.5*sin((uv.x*.82+uv.y*.57)*3.4); vec3 cu=mix(vec3(.15,.1,.06),mix(vec3(.2,.27,.06),vec3(.5,.36,.09),uOto),fu*smoothstep(.1,.6,uGreen)); cu=mix(cu,ni,sn*fu*.85); c=mix(c,cu*(.7+.45*g),ca);
 float or=smoothstep(${WL}+.85,${WL}+.15,vP.y); c=mix(c,vec3(.3,.26,.18)*(.6+.5*g),or*.9); c*=mix(1.,.5,smoothstep(${WL}+.1,${WL}-1.2,vP.y)); c*=1.-.62*s.b;
#endif
 float ru=mix(.95,.6,0.); vec3 col=shade(vP,N2,V,c,0.,.88,.6+.4*clamp(g,0.,1.),vec3(0.)); gl_FragColor=vec4(outc(fogit(col,vP,cameraPosition)),1.); }`;

// ---------- Sombras del sol tendidas sobre el terreno ----------
const VSS = /* glsl */`attribute vec4 iA; attribute float iK; uniform sampler2D tH; uniform vec3 uSunDir; varying vec2 vU; varying float vK; varying float vD;
float hs(ivec2 p){ p=clamp(p,ivec2(0),ivec2(${NX},${NZ})); return texelFetch(tH,p,0).r; }
float al(vec2 q){ vec2 u=(q-vec2(${VX0}.,${VZ0}.))/${CS}.; ivec2 i=ivec2(floor(u)); vec2 f=u-vec2(i); return mix(mix(hs(i),hs(i+ivec2(1,0)),f.x),mix(hs(i+ivec2(0,1)),hs(i+ivec2(1,1)),f.x),f.y); }
void main(){ vU=uv; vK=iK; vec2 d=-normalize(uSunDir.xz); vec2 n=vec2(-d.y,d.x); float l=min(iA.w*length(uSunDir.xz)/max(.18,uSunDir.y),iA.w*3.2); float y=position.y; float w=iA.z*(iK>.5?1.:mix(1.,.62,y)); vec2 q=iA.xy+d*(y*(l+iA.z*.7)-iA.z*.6)+n*position.x*w*2.; vec4 p=vec4(q.x,al(q)+.09,q.y,1.); vD=length(cameraPosition-p.xyz); p.xyz+=normalize(cameraPosition-p.xyz)*min(.5,vD*.012); gl_Position=projectionMatrix*viewMatrix*p; }`;
const matSS = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tH: { value: null }, uSunDir: U.uSunDir, uF: { value: .5 } }, vertexShader: VSS, fragmentShader: `varying vec2 vU; varying float vK; varying float vD; uniform float uF; void main(){ float x=abs(vU.x-.5)*2.,y=vU.y; float a; if(vK>.5) a=smoothstep(1.,.8,x)*smoothstep(1.,.88,y)*smoothstep(0.,.05,y); else { float w=mix(.16,1.,smoothstep(.05,.22,y))*(1.-smoothstep(.2,1.,y)*.92); w*=.86+.14*sin(y*42.); a=smoothstep(w,w*.6,x)*smoothstep(0.,.03,y)*smoothstep(1.02,.9,y); } gl_FragColor=vec4(.0,.012,.045,a*uF*smoothstep(175.,110.,vD)); }` });

export function makeValle(scene) {
  const V = { g: new THREE.Group(), pools: new Map(), dirty: 1, tal: {} }; scene.add(V.g); rockMat(); const RT = rockMat().uniforms, uT = { tA: RT.tA, tN: RT.tN, tS: { value: null } };
  const mS = V.mSuelo = mk(VS, FS, { uniforms: uT }), mM = mk(VS, FS, { uniforms: uT, defines: { EXT: 1, MONTE: 1 } });
  // terreno por trozos, con normales suaves
  const nor = (i, j) => { const a = H[j * wN + Math.max(0, i - 1)], b = H[j * wN + Math.min(NX, i + 1)], c = H[Math.max(0, j - 1) * wN + i], d = H[Math.min(NZ, j + 1) * wN + i], x = (a - b) / (CS * 2), z = (c - d) / (CS * 2), l = 1 / Math.hypot(x, 1, z); return [x * l, l, z * l]; };
  const BX = 6, BZ = 5; for (let q = 0; q < BZ; q++) for (let p = 0; p < BX; p++) { const i0 = p * NX / BX, i1 = (p + 1) * NX / BX, j0 = q * NZ / BZ, j1 = (q + 1) * NZ / BZ, P = [], Nn = [], I = [], w = i1 - i0 + 1; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { P.push(VX0 + i * CS, H[j * wN + i], VZ0 + j * CS); Nn.push(...nor(i, j)); } for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < i1 - i0; i++) { const a = j * w + i; I.push(a, a + w, a + w + 1, a, a + w + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Nn), 3)); g.setIndex(I); const m = new THREE.Mesh(g, mS); m.matrixAutoUpdate = false; V.g.add(m); }
  // agua: un solo plano, el terreno lo recorta
  { const g = new THREE.PlaneGeometry(VX1 - VX0, 300, 1, 1); g.rotateX(-Math.PI / 2); g.translate((VX0 + VX1) / 2, WL, W + 180); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(.55), 3)); V.agua = new THREE.Mesh(g, matWater); V.agua.matrixAutoUpdate = false; V.agua.renderOrder = 1; V.g.add(V.agua); }

  // ---------- La montaña ----------
  // frente: de bajo tierra a la cumbre en una sola pieza, con el hueco del portón
  const pico = (x, z) => { const s = W - z, c = Math.exp(-Math.pow((x - 40) / 95, 2)); return 13 + s * (.62 + .34 * c) + (fbm2(x * .021 + 4, z * .021, 5) - .5) * (10 + s * .62) + Math.pow(1 - Math.abs(fbm2(x * .018 + 9, z * .018, 4) * 2 - 1), 3) * (4 + s * .3); };
  const hoja = (nx, nz, f, keep) => { const P = [], w = nx + 1, I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) P.push(...f(i, j)); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (keep && !keep(i, j)) continue; const a = j * w + i; I.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mM); m.matrixAutoUpdate = false; return m; };
  const mount = V.monte = new THREE.Group(); V.g.add(mount);
  { const X = []; for (let x = -156; x < 50; x += 4) X.push(x); X.push(50, 53, 56, 58.3, 60, 62, 64, 66, 68, 69.7, 72, 75, 78); for (let x = 82; x <= 292; x += 4) X.push(x); const F = [[-3, 0], [.6, 0], [2.6, .05], [4.9, .1], [7, .2], [9.5, .32], [13, .5], [17, .75], [21, 1]], nz = 40, nx = X.length - 1;
    mount.add(hoja(nx, F.length - 1 + nz, (i, j) => { const x = X[i], c = Math.abs(x - 64), lib = smooth(6.5, 26, c), top = pico(x, W); if (j < F.length) { const t = j / (F.length - 1), y = lerp(-3, top, Math.pow(t, 1.25)), yy = c < 9 ? (j < F.length - 1 ? Math.min(F[j][0], top) : top) : lerp(F[j][0], y, .8); const rs = Math.pow(1 - Math.abs(fbm2(x * .05 + 7, yy * .035, 3) * 2 - 1), 3), out = (1 - t) * (2.4 + noise2(x * .13, 5) * 5.5) * lib + (noise2(x * .33 + 3, yy * .3) - .45) * 3 * lib + rs * 5 * lib * (1 - t * .6); return [x + (noise2(yy * .4, x * .3) - .5) * 1.4 * lib, yy, W + .06 + Math.max(0, out) - t * t * 1.2]; } const k = (j - F.length + 1) / nz, z = W - 1.2 - Math.pow(k, 1.35) * 215; return [x, pico(x, z), z]; }, (i, j) => !(j < 4 && X[i] >= 58.2 && X[i + 1] <= 69.8))); }
  // tímpano: tapa el hueco entre el arco y el techo del túnel, y cierra los lados
  { const P = [], q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d), z = W - .02, T = [[57.6, 0], [60, 0], [60, RH], [62, RH], [64, RH + 1.5], [66, RH], [68, RH], [68, 0], [70.4, 0]]; q([57.6, -1, z], [60, -1, z], [60, 9, z], [57.6, 9, z]); q([68, -1, z], [70.4, -1, z], [70.4, 9, z], [68, 9, z]); for (let i = 2; i < 6; i++) q([T[i][0], T[i][1], z], [T[i + 1][0], T[i + 1][1], z], [T[i + 1][0], 9, z], [T[i][0], 9, z]); const g = new THREE.BufferGeometry(), n = P.length / 3; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 2 ? 1 : 0), 3)); const m = new THREE.Mesh(g, mM); m.matrixAutoUpdate = false; mount.add(m); }
  // vista de gestión: la montaña abierta como un cuenco, con sus cumbres alrededor
  const cuenco = V.cuenco = new THREE.Group(); V.g.add(cuenco); const alto = d => Math.min(34, Math.pow(Math.max(0, d - 1), 1.05) * .62), rug = (x, z, d) => (fbm2(x * .05 + 2, z * .05, 4) - .45) * Math.min(22, d * .8) + Math.pow(1 - Math.abs(fbm2(x * .045 + 5, z * .045, 3) * 2 - 1), 4) * Math.min(9, d * .3) + (fbm2(x * .22, z * .22, 2) - .5) * Math.min(2.2, d * .4), cy = (x, z) => { const d = Math.max(-x, x - W, -z, 0); return RH - .02 + alto(d) + rug(x, z, d); };
  const pared = (nx, nz, f) => { const m = hoja(nx, nz, (i, j) => { const [x, z] = f(i, j); return [x, cy(x, z), z]; }); return m; }, esc = k => Math.pow(k, 1.5) * 92; V.muros = { n: pared(76, 20, (i, j) => [-90 + i * 4.06, -esc(j / 20)]), o: pared(36, 20, (i, j) => [-esc(j / 20), W - i * W / 36]), e: pared(36, 20, (i, j) => [W + esc(j / 20), i * W / 36]) }; for (const k in V.muros) cuenco.add(V.muros[k]);
  { const m = hoja(108, 3, (i, j) => { const x = VX0 + i * 4, d = Math.max(-x, x - W, 0); return [x, j === 0 ? -3 : j === 1 ? .8 : j === 2 ? lerp(.8, cy(x, W), .6) : cy(x, W), W + .03 + (d > .5 && j < 3 ? noise2(x * .3, j) * 1.2 : 0)]; }, i => { const x = VX0 + i * 4; return !(x + 4 > 60.1 && x < 67.9); }); cuenco.add(m); V.faja = m; }

  // ---------- Adornos del valle: se dibujan solo los que se ven ----------
  const O = new THREE.Object3D(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(); let key = '', items = [];
  const pool = (n, cap) => { let p = V.pools.get(n); if (!p || p.cap < cap) { if (p) { V.g.remove(p.m); p.m.dispose(); } const g = get(n); if (!g.boundingSphere) g.computeBoundingSphere(); const m = new THREE.InstancedMesh(g, matProp, Math.max(8, cap)); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.frustumCulled = false; m.matrixAutoUpdate = false; V.g.add(m); p = { m, n: 0, cap: Math.max(8, cap), r: g.boundingSphere.radius + g.boundingSphere.center.length() }; V.pools.set(n, p); } return p; };
  const LOW = { pinoA: 'pinoL', pinoB: 'pinoL', roble: 'robleL' };
  V.casas = []; V.poner = L => { V.casas = L; V.dirty = 1; V.fuegos = []; for (const q of L) { get(q.m); for (const f of FLAMES[q.m] || []) { const s = q.s || 1, c = Math.cos(q.r || 0), n = Math.sin(q.r || 0), h = q.m === 'farol' ? null : 1; if (h) V.fuegos.push(q.x + (f[0] * c + f[2] * n) * s, (q.y ?? groundH(q.x, q.z)) + f[1] * s, q.z + (-f[0] * n + f[2] * c) * s, f[3] * s, 1, .3, .06); } } };
  const rehacer = () => { V.dirty = 0; key = ''; items = []; const cnt = {}; const mete = (m, x, y, z, r, s, c, sy, t) => { O.position.set(x, y, z); O.rotation.set(t ? t[0] : 0, r, t ? t[1] : 0); O.scale.set(s, sy ?? s, s); O.updateMatrix(); const g = get(m); if (!g.boundingSphere) g.computeBoundingSphere(); items.push({ m, x, y, z, R: (g.boundingSphere.radius + g.boundingSphere.center.length()) * Math.max(s, sy ?? s), M: Float32Array.from(O.matrix.elements), c: typeof c === 'string' ? lin(c) : c || [1, 1, 1], lo: LOW[m], far: m === 'junco' || m === 'mata' ? 85 : 1e9 }); cnt[m] = (cnt[m] || 0) + 1; if (LOW[m]) cnt[LOW[m]] = (cnt[LOW[m]] || 0) + 1; };
    const SA = [], SK = []; for (const t of ARB) { if (t.no) continue; const q = V.tal[t.i]; let s = t.s; if (q !== undefined) { const e = q; if (e < 3) { mete('tocon', t.x, t.y, t.z, t.r, t.s); continue; } s *= clamp((e - 2) / 8, .15, 1); } mete(t.k, t.x, t.y, t.z, t.r, s); if (t.t) { SA.push(t.x, t.z, (t.k === 'roble' ? 2.1 : 1.35) * s, (t.k === 'roble' ? 5.2 : 6.4) * s); SK.push(0); } else if (t.k === 'penasco') { SA.push(t.x, t.z, 1.2 * s, 1.5 * s); SK.push(1); } }
    for (const q of V.casas) { mete(q.m, q.x, q.y ?? groundH(q.x, q.z), q.z, q.r || 0, q.s || 1, q.c, q.sy, q.t); if (q.som) { SA.push(q.x, q.z, q.som[0], q.som[1]); SK.push(1); } }
    for (const n in cnt) pool(n, cnt[n]); if (V.som) { V.g.remove(V.som); V.som.geometry.dispose(); } const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 2, 6); b.translate(0, .5, 0); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(SA), 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array(SK), 1)); g.instanceCount = SK.length; V.som = new THREE.Mesh(g, matSS); V.som.frustumCulled = false; V.som.renderOrder = 2; V.g.add(V.som); };
  { const t = new THREE.DataTexture(H, wN, NZ + 1, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; matSS.uniforms.tH.value = t; }
  { const n = 2600, B = 34, g = new THREE.InstancedBufferGeometry(), P = [], K = []; for (let k = 0; k < 5; k++) { const a = k * 1.257 + .3, x = Math.sin(a) * .13, z = Math.cos(a) * .13, w = .024, h = .13 + (k % 3) * .055, lx = Math.sin(a + .6) * .12, lz = Math.cos(a + .6) * .12; P.push(x - w * Math.cos(a), -.05, z + w * Math.sin(a), x + w * Math.cos(a), -.05, z - w * Math.sin(a), x + lx, h, z + lz); K.push(0, 0, 1); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(K), 1)); const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o[i * 3] = hash3(i, 1, 2); o[i * 3 + 1] = hash3(i, 5, 3); o[i * 3 + 2] = hash3(i, 9, 4); } g.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 3)); g.instanceCount = n;
    const mt = V.mHier = mk(`attribute vec3 iO; attribute float k; uniform sampler2D tH,tS; uniform float uTime,uGreen,uOto; varying vec3 vP,vC; float hs(ivec2 p){ p=clamp(p,ivec2(0),ivec2(${NX},${NZ})); return texelFetch(tH,p,0).r; } float al(vec2 q){ vec2 u=(q-vec2(${VX0}.,${VZ0}.))/${CS}.; ivec2 i=ivec2(floor(u)); vec2 f=u-vec2(i); return mix(mix(hs(i),hs(i+ivec2(1,0)),f.x),mix(hs(i+ivec2(0,1)),hs(i+ivec2(1,1)),f.x),f.y); }
void main(){ vec2 q=iO.xy*${B}.; q=mod(q-cameraPosition.xz,${B}.)-${B / 2}.+cameraPosition.xz; vec3 s=texture2D(tS,(q-vec2(${VX0}.,${VZ0}.))/vec2(${VX1 - VX0}.,${VZ1 - VZ0}.)).rgb; float h=al(q),d=distance(q,cameraPosition.xz); float e=step(${W}.+3.,q.y)*step(${WL}+.75,h)*(1.-smoothstep(.06,.25,max(s.r,s.g)))*(1.-smoothstep(${B / 2 - 6}.,${B / 2}.,d))*smoothstep(.12+iO.z*.35,.35+iO.z*.4,uGreen)*(.7+iO.z*.9); float a=iO.z*40.; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); vec3 p=position*e; p.xz=R*p.xz; p.x+=sin(uTime*1.6+q.x*.7+q.y*.4)*.05*k*e; vec4 w=vec4(q.x+p.x,h+p.y,q.y+p.z,1.); vP=w.xyz; vC=mix(mix(vec3(.05,.115,.02),vec3(.1,.17,.03),iO.z),vec3(.24,.17,.04),uOto*(.3+.6*iO.x))*mix(.55,1.35,k); gl_Position=projectionMatrix*viewMatrix*w; if(e<.02) gl_Position=vec4(2.,2.,2.,1.); }`, GL_COMMON + `varying vec3 vP,vC; void main(){ vec3 V=normalize(cameraPosition-vP); vec3 col=shade(vP,vec3(0.,1.,0.),V,vC,0.,.95,1.,vec3(0.)); gl_FragColor=vec4(outc(fogit(col,vP,cameraPosition)),1.); }`, { uniforms: { tH: matSS.uniforms.tH, tS: uT.tS }, params: { side: THREE.DoubleSide } }); V.hier = new THREE.Mesh(g, mt); V.hier.frustumCulled = false; V.g.add(V.hier); }
  V.suelo = () => { const o = uT.tS.value; uT.tS.value = pintar(); for (const m of [mS, mM, V.mHier]) m.uniforms.tS.value = uT.tS.value; o && o.dispose(); };
  V.rueda = (x, y, z, r) => { const m = new THREE.Mesh(get('v_rueda'), matProp); m.position.set(x, y, z); m.rotation.set(0, r, 0, 'YXZ'); V.g.add(m); V.mRueda = m; };
  // visibilidad por fotograma
  V.cull = (cam, walk, C) => {
    if (V.dirty) rehacer(); const e = cam.matrixWorld.elements, k = [e[12], e[13], e[14], e[8], e[9], e[10]].map(v => v.toFixed(1)).join() + walk; if (k === key) return; key = k; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const pl = fr.planes, cx = e[12], cy2 = e[13], cz = e[14], maxD = walk ? 210 : 330, lod = walk ? (V.fino ? 62 : 40) : 90; for (const p of V.pools.values()) p.n = 0;
    if (!(walk && cz < W - 45)) for (const q of items) { const dx = q.x - cx, dz = q.z - cz, dy = q.y - cy2, d = Math.sqrt(dx * dx + dz * dz + dy * dy); if (d > maxD || d > q.far) continue; let ok = 1; const y = q.y + q.R * .4; for (let i = 0; i < 5; i++) { const l = pl[i]; if (l.normal.x * q.x + l.normal.y * y + l.normal.z * q.z + l.constant < -q.R) { ok = 0; break; } } if (!ok) continue; const p = V.pools.get(q.lo && d > lod ? q.lo : q.m); if (p.n >= p.cap) continue; p.m.instanceMatrix.array.set(q.M, p.n * 16); p.m.instanceColor.array.set(q.c, p.n * 3); p.n++; }
    for (const p of V.pools.values()) { p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) { p.m.instanceMatrix.needsUpdate = true; p.m.instanceColor.needsUpdate = true; } }
    if (!walk && C) { const s = Math.sin(C.yaw), c = Math.cos(C.yaw), bajo = C.pitch < .62; V.muros.n.visible = !(c < -.45 && bajo); V.muros.e.visible = !(s > .45 && bajo); V.muros.o.visible = !(s < -.45 && bajo); }
  };
  V.luz = (walk, dentro) => { if (V.mRueda) V.mRueda.rotation.x = U.uGreen.value > .15 ? U.uTime.value * .7 : 0; mount.visible = walk && !dentro; cuenco.visible = !walk; const y = U.uSunDir.value.y; matSS.uniforms.uF.value = .56 * smooth(.02, .3, U.uSunCol.value.r / 1.7) * smooth(.06, .16, y); V.som && (V.som.visible = !(walk && dentro)); V.agua.visible = !(walk && dentro); V.hier.visible = walk && !dentro && U.uGreen.value > .1; };
  return V;
}
