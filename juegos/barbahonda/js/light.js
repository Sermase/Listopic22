// Mapa de luz: cada foco lanza rayos por la planta de la mina; la roca y los pilares hacen sombra
import * as THREE from './lib/three.module.min.js';
import { N, W, T, idx, clamp } from './util.js';
import { LN, U } from './materials.js';

const K = LN / N, TX = W / LN, NN = LN * LN; // téxeles por casilla, metros por téxel
const toH = THREE.DataUtils.toHalfFloat;
const occ = new Uint8Array(NN), soft = new Float32Array(NN), aoB = new Float32Array(NN), tmp = new Float32Array(NN);
let R = new Float32Array(NN), Gc = new Float32Array(NN), B = new Float32Array(NN), DX = new Float32Array(NN), DZ = new Float32Array(NN), Wt = new Float32Array(NN), Hh = new Float32Array(NN), Sun = new Float32Array(NN);
const lightData = new Uint16Array(NN * 4), dirData = new Uint8Array(NN * 4);
const tL = new THREE.DataTexture(lightData, LN, LN, THREE.RGBAFormat, THREE.HalfFloatType); const tD = new THREE.DataTexture(dirData, LN, LN, THREE.RGBAFormat);
for (const t of [tL, tD]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; }
U.uLight.value = tL; U.uDir.value = tD;

const NA = 96, SA = [], CA = []; for (let a = 0; a < NA; a++) { SA.push(Math.sin(a / NA * 6.28319)); CA.push(Math.cos(a / NA * 6.28319)); }
const MAXR = 44, pol = new Float32Array((NA + 1) * (MAXR + 2));

// luces: {x,z,h,r,c:[r,g,b],i,self} ; self: radio propio que no hace sombra
// Es un generador: se reparte en varios fotogramas para no dar tirones
export function* lightJob(M, lights, pillars, aos) {
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = idx(x, z), v = (M.type[i] === T.ROCK || !M.disc[i]) ? 1 : 0; for (let b = 0; b < K; b++) { const o = (z * K + b) * LN + x * K; for (let a = 0; a < K; a++) occ[o + a] = v; } }
  soft.fill(0); for (const p of pillars) { const cx = p.x / TX, cz = p.z / TX, r = p.r / TX; for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) if (x >= 0 && z >= 0 && x < LN && z < LN) soft[z * LN + x] = Math.max(soft[z * LN + x], clamp(r + .6 - Math.hypot(x + .5 - cx, z + .5 - cz)) * .8); }
  // oclusión ambiental: desenfoque de la roca + huella de objetos
  for (let i = 0; i < NN; i++) aoB[i] = occ[i]; yield; blur(aoB, 3); blur(aoB, 2); yield;
  for (let i = 0; i < NN; i++) aoB[i] = occ[i] ? 1 : clamp(1.12 - aoB[i] * 1.25, .12, 1);
  for (const p of aos) { const cx = p.x / TX, cz = p.z / TX, r = p.r / TX, R2 = r + 2.2; for (let z = Math.floor(cz - R2); z <= cz + R2; z++) for (let x = Math.floor(cx - R2); x <= cx + R2; x++) if (x >= 0 && z >= 0 && x < LN && z < LN) { const d = Math.hypot(x + .5 - cx, z + .5 - cz); aoB[z * LN + x] *= 1 - (p.k ?? .55) * clamp(1 - (d - r * .7) / (R2 - r * .7)); } }
  for (const a of [R, Gc, B, DX, DZ, Wt, Hh, Sun]) a.fill(0);
  yield; { let n = 0; for (const l of lights) { cast(l); if (++n % 8 === 0) yield; } }
  for (let g = 0; g < 4; g++) cast({ x: (30.5 + g) * 2, z: W - .3, h: 3, r: 21, c: [1, 1, 1], i: .55, self: 0, sun: 1 });
  yield; for (const a of [R, Gc, B, DX, DZ, Wt, Hh, Sun]) { blur(a, 1); yield; }
  for (let i = 0; i < NN; i++) { if ((i & 16383) === 16383) yield;
    const k = i * 4; lightData[k] = toH(Math.min(R[i], 60)); lightData[k + 1] = toH(Math.min(Gc[i], 60)); lightData[k + 2] = toH(Math.min(B[i], 60)); lightData[k + 3] = toH(aoB[i]);
    const w = Wt[i] + 1e-5, x = DX[i] / w, z = DZ[i] / w; dirData[k] = clamp(x * .5 + .5) * 255; dirData[k + 1] = clamp(z * .5 + .5) * 255; dirData[k + 2] = clamp((Hh[i] / w - 1.2) / 10) * 255; dirData[k + 3] = clamp(Sun[i]) * 255;
  }
  tL.needsUpdate = tD.needsUpdate = true;
}
function blur(a, r) { const n = 2 * r + 1; for (let z = 0; z < LN; z++) { let s = 0, o = z * LN; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, LN - 1)]; for (let x = 0; x < LN; x++) { tmp[o + x] = s / n; s += a[o + Math.min(LN - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } } for (let x = 0; x < LN; x++) { let s = 0; for (let z = -r; z <= r; z++) s += tmp[clamp(z, 0, LN - 1) * LN + x]; for (let z = 0; z < LN; z++) { a[z * LN + x] = s / n; s += tmp[Math.min(LN - 1, z + r + 1) * LN + x] - tmp[Math.max(0, z - r) * LN + x]; } } }
function cast(l) {
  const cx = l.x / TX, cz = l.z / TX, r = Math.min(MAXR, Math.ceil(l.r / TX)), self = (l.self ?? .9) / TX, S = r + 2;
  for (let a = 0; a < NA; a++) { let t = 1; const o = a * S; for (let d = 0; d <= r; d++) { const x = Math.floor(cx + SA[a] * d), z = Math.floor(cz + CA[a] * d); if (x < 0 || z < 0 || x >= LN || z >= LN) { pol[o + d] = t; continue; } const i = z * LN + x; if (occ[i]) t *= .52; else if (soft[i] && d > self) t *= 1 - soft[i] * .6; pol[o + d] = t; } pol[o + r + 1] = 0; }
  const z0 = Math.max(0, Math.floor(cz - r)), z1 = Math.min(LN - 1, Math.ceil(cz + r)), x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(LN - 1, Math.ceil(cx + r)), q = NA / 6.28319, iR = 1 / (l.r / TX), [cr, cg, cb] = l.c, I = l.i;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const dx = x + .5 - cx, dz = z + .5 - cz, d = Math.sqrt(dx * dx + dz * dz); if (d >= r) continue; let a = Math.atan2(dx, dz) * q; if (a < 0) a += NA; const a0 = a | 0, fa = a - a0, A = (a0 % NA) * S, C = ((a0 + 1) % NA) * S, di = d | 0; const t = pol[A + di] * (1 - fa) + pol[C + di] * fa; if (t < .01) continue;
    const u = d * iR, f = 1 - u * u, m = d * TX, e = I * t * f * f / (1 + m * m * .1), i = z * LN + x;
    if (l.sun) { Sun[i] += e * 1.6; continue; }
    R[i] += e * cr; Gc[i] += e * cg; B[i] += e * cb; const w = e * (cr + cg + cb), s = 1 / (d + 1.2); DX[i] -= dx * s * w; DZ[i] -= dz * s * w; Wt[i] += w; Hh[i] += l.h * w;
  }
}
export function lightAt(x, z) { const i = clamp(z / TX | 0, 0, LN - 1) * LN + clamp(x / TX | 0, 0, LN - 1); return R[i] + Gc[i] + B[i]; }
