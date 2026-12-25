// Bloques de un metro, cubitos que saltan, virotes y cajas del portón
import * as THREE from './lib/three.module.min.js';
import { N, TS, W, clamp, hash3, emit, lin, inMap, idx } from './util.js';
import { BLOQUES } from './data.js';
import { G } from './estado.js';
import { mk, GL_COMMON } from './materials.js';
import { groundH } from './valle.js';

const TIPOS = Object.keys(BLOQUES), S = () => G.S;
export const kb = (x, y, z) => ((x + 200) * 600 + z) * 80 + y + 10;
const xyz = k => { const y = k % 80 - 10, r = Math.floor(k / 80), z = r % 600, x = Math.floor(r / 600) - 200; return [x, y, z]; };
export const Bq = { get: (x, y, z) => S() && S().bl ? S().bl[kb(x, y, z)] : undefined, n: 0 };
const reg = (x, z) => (x >> 4) * 100 + (z >> 4), dirty = new Set(), mall = new Map(); let raiz = null, mat = null;

// ---------- Texturas de 16 × 16, a píxel ----------
function atlas() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 16; const x = c.getContext('2d'), px = (t, a, b, r, g, bl) => { x.fillStyle = `rgb(${r | 0},${g | 0},${bl | 0})`; x.fillRect(t * 16 + a, b, 1, 1); };
  for (let t = 0; t < 8; t++) for (let b = 0; b < 16; b++) for (let a = 0; a < 16; a++) {
    const h = hash3(a, b, t * 7 + 3), g = hash3(a >> 1, b >> 1, t + 40), k = .82 + h * .22 + g * .12; let c3;
    if (t === 0) { const f = b >> 3, u = (a + f * 5) % 10, j = b % 8 === 7 || u === 9; c3 = j ? [92, 90, 88] : b % 8 === 0 || u === 0 ? [186, 182, 174] : [150, 147, 141]; }
    else if (t === 1) { const f = b >> 2, j = b % 4 === 3, u = (a + f * 7) % 16 === 0; c3 = j || u ? [88, 58, 32] : [166 + (f % 2) * 10, 116 + (f % 2) * 7, 66]; if (!j && hash3(a >> 2, b, 9) > .72) c3 = [148, 100, 54]; }
    else if (t === 2) { const f = b >> 2, j = b % 4 === 3, u = (a + (f % 2) * 4) % 8 === 7; c3 = j || u ? [150, 138, 126] : [156 - (hash3(f, (a + (f % 2) * 4) >> 3, 4) * 34), 74, 54]; }
    else if (t === 3) c3 = [226 + h * 16, 236 + h * 10, 248];
    else if (t === 4) { const e = Math.min(a, b, 15 - a, 15 - b); c3 = e < 2 ? [70, 62, 54] : (a === 7 || a === 8 || b === 7 || b === 8) && e < 7 ? [112, 84, 40] : [255, 206, 112]; }
    else if (t === 5) { const e = Math.min(a, b, 15 - a, 15 - b); c3 = e === 0 ? [168, 112, 22] : e === 1 ? [255, 226, 120] : (a + b) % 7 === 0 ? [255, 232, 140] : [236, 178, 48]; }
    else c3 = [120, 86, 52]; const m = t === 4 ? .94 + h * .1 : k; px(t, a, b, Math.min(255, c3[0] * m), Math.min(255, c3[1] * m), Math.min(255, c3[2] * m)); }
  const T = new THREE.CanvasTexture(c); T.magFilter = T.minFilter = THREE.NearestFilter; T.generateMipmaps = false; T.flipY = false; T.colorSpace = THREE.NoColorSpace; Bq.cv = c; return T;
}
Bq.icono = t => { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'), q = Bq.cv; if (!q) return ''; x.imageSmoothingEnabled = false; const f = (a, b, c2, d, e, g, s) => { x.setTransform(a, b, c2, d, e, g); x.drawImage(q, t * 16, 0, 16, 16, 0, 0, 16, 16); x.fillStyle = `rgba(0,0,0,${s})`; x.fillRect(0, 0, 16, 16); }; f(1.25, .62, -1.25, .62, 24, 3, 0); f(1.25, .62, 0, 1.4, 4, 13, .22); f(1.25, -.62, 0, 1.4, 24, 23, .42); return c.toDataURL(); };
Bq.init = scene => { raiz = new THREE.Group(); scene.add(raiz); mat = mk(`attribute float aE; varying vec3 vP,vN,vC; varying vec2 vU; varying float vE; void main(){ vP=position; vN=normal; vU=uv; vC=color; vE=aE; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, GL_COMMON + `uniform sampler2D tA; varying vec3 vP,vN,vC; varying vec2 vU; varying float vE; void main(){ vec3 a=pow(texture2D(tA,vU).rgb,vec3(2.2))*vC; float me=step(1.5,vE)*step(vE,2.5); vec3 V=normalize(cameraPosition-vP); vec3 em=step(.5,vE)*step(vE,1.5)*a*smoothstep(.25,.6,a.g)*2.4; vec3 c=shade(vP,vN,V,a,me*.85,mix(.85,.32,me),1.,em); gl_FragColor=vec4(outc(fogit(c,vP,cameraPosition)),1.); }`, { uniforms: { tA: { value: atlas() } }, params: { vertexColors: true } }); };
const CARAS = [[[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], .82], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], .82], [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], 1], [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], .6], [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], .9], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], .72]];
function malla(r) {
  const old = mall.get(r); if (old) { raiz.remove(old); old.geometry.dispose(); mall.delete(r); } const P = [], Nn = [], U2 = [], C = [], E = [], bl = S().bl;
  for (const ks in bl) { const k = +ks, [x, y, z] = xyz(k); if (reg(x, z) !== r) continue; const t = bl[ks], e = t === 4 ? 1 : t === 5 ? 2 : 0; for (const [d, q, s] of CARAS) { const v = Bq.get(x + d[0], y + d[1], z + d[2]); if (v !== undefined) continue; const u = [[0, 1], [1, 1], [1, 0], [0, 0]]; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(x + q[i][0], y + q[i][1], z + q[i][2]); Nn.push(...d); U2.push((t + .004 + u[i][0] * .992) / 8, .01 + u[i][1] * .98); C.push(s, s, s); E.push(e); } } }
  if (!P.length) return; const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f('position', P, 3); f('normal', Nn, 3); f('uv', U2, 2); f('color', C, 3); f('aE', E, 1); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; raiz.add(m); mall.set(r, m);
}
const luces = () => { const D = [], F = []; for (const ks in S().bl) if (S().bl[ks] === 4) { const [x, y, z] = xyz(+ks); if (z < W) D.push({ x: x + .5, z: z + .5, h: y + .8, r: 11, i: 1.7, c: [1, .66, .3], self: .8 }); else F.push({ x: x + .5, y: y + .8, z: z + .5, i: 2 }); } Bq.dentro = D; Bq.fuera = F; };
const marca = (x, z) => { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) dirty.add(reg(x + a, z + b)); };
Bq.load = () => { S().bl = S().bl || {}; for (const m of mall.values()) { raiz.remove(m); m.geometry.dispose(); } mall.clear(); dirty.clear(); Bq.n = 0; Bq.top = new Map(); for (const k in S().bl) { const [x, , z] = xyz(+k); dirty.add(reg(x, z)); Bq.n++; } casillas(); luces(); };
// casillas de la mina con bloques altos: los enanos prefieren rodearlas
const casillas = () => { const M = G.M; M.blq = new Uint8Array(N * N); for (const k in S().bl) { const [x, y, z] = xyz(+k); if (z < W && y < 2 && y >= 0) { const a = x >> 1, b = z >> 1; if (inMap(a, b)) M.blq[idx(a, b)] = Math.min(9, M.blq[idx(a, b)] + 1); } } };
Bq.set = (x, y, z, t) => { S().bl[kb(x, y, z)] = t; Bq.n++; marca(x, z); if (t === 4) { luces(); G.B.propsDirty = true; } if (z < W) casillas(); };
Bq.del = (x, y, z) => { const k = kb(x, y, z), t = S().bl[k]; if (t === undefined) return; delete S().bl[k]; Bq.n--; marca(x, z); if (t === 4) { luces(); G.B.propsDirty = true; } if (z < W) casillas(); return t; };
Bq.flush = () => { let n = 0; for (const r of [...dirty]) { malla(r); dirty.delete(r); if (++n > 2) break; } };
Bq.tipo = k => TIPOS.indexOf(k); Bq.nombre = t => TIPOS[t];
// La nieve se funde con el Deshielo
Bq.deshielo = () => { let n = 0; for (const k in S().bl) if (S().bl[k] === 3) { const [x, y, z] = xyz(+k); if (z > W) { Bq.del(x, y, z); n++; } } if (n) emit('toast', `Con el deshielo se han fundido ${n} bloques de nieve.`); };
// suelo de bloques: el más alto al que se puede subir desde y
export function pisoB(x, z, y, r = .28, max = .55) { let m = -99; if (!Bq.n) return m; for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++) for (let b = Math.floor(z - r); b <= Math.floor(z + r); b++) for (let c = Math.floor(y + max) - 1; c >= Math.floor(y) - 4; c--) if (Bq.get(a, c, b) !== undefined && c + 1 <= y + max) { m = Math.max(m, c + 1); break; } return m; }
export function chocaB(x, z, y, r = .28, alto = 1.5, max = .55) { if (!Bq.n) return 0; for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++) for (let b = Math.floor(z - r); b <= Math.floor(z + r); b++) for (let c = Math.floor(y + max); c <= Math.floor(y + alto); c++) if (Bq.get(a, c, b) !== undefined && c + 1 > y + max) return c + 1; return 0; }

// ---------- Cubitos ----------
G.cub = []; const r2 = a => (Math.random() - .5) * 2 * a;
export function suelta(x, y, z, col, n = 4, tam = .2) { if (!G.walking) return; for (let i = 0; i < n; i++) G.cub.push({ x: x + r2(.3), y: y + r2(.25), z: z + r2(.3), vx: r2(1.8), vy: 2 + Math.random() * 2.2, vz: r2(1.8), c: lin(col), t: 0, s: tam * (.8 + Math.random() * .4), r: Math.random() * 6 }); if (G.cub.length > 90) G.cub.splice(0, G.cub.length - 90); }
export function cubos(dt) { const k = G.K; for (let i = G.cub.length - 1; i >= 0; i--) { const q = G.cub[i]; q.t += dt; q.r += dt * 2.4; if (q.t > .55 && G.walking) { const dx = k.x - q.x, dy = k.y + .8 - q.y, dz = k.z - q.z, l = Math.hypot(dx, dy, dz); if (l < .45) { G.cub.splice(i, 1); emit('plop'); continue; } if (l < 6) { const v = 9 * Math.min(1, q.t); q.x += dx / l * v * dt; q.y += dy / l * v * dt; q.z += dz / l * v * dt; continue; } } q.vy -= 14 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; const f = (q.z > W ? groundH(q.x, q.z) : 0) + .14; if (q.y < f) { q.y = f; q.vy *= -.35; q.vx *= .6; q.vz *= .6; } if (q.t > 14) G.cub.splice(i, 1); } }
