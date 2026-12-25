// La montaña: generación, descubrimiento, caminos
import { N, T, idx, inMap, RNG, D4, fbm2, clamp } from './util.js';

export function genWorld(seed) {
  const R = RNG(seed), M = {
    type: new Uint8Array(N * N), under: new Uint8Array(N * N), hard: new Uint8Array(N * N), ore: new Uint8Array(N * N), amt: new Uint16Array(N * N),
    disc: new Uint8Array(N * N), room: new Int16Array(N * N).fill(-1), mark: new Uint8Array(N * N), prog: new Float32Array(N * N), cave: new Uint8Array(N * N), madre: new Uint8Array(N * N), caves: [],
  };
  const o = R.r(0, 100);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const d = (63 - z) / 63 + (fbm2(x * .12 + o, z * .12) - .5) * .35;
    M.hard[idx(x, z)] = d < .33 ? 1 : d < .68 ? 2 : 3;
  }
  // La gran grieta: cruza el mapa de lado a lado
  const ph = R.r(0, 6), am = R.r(2.5, 4.5);
  M.chasm = x => 34 + am * Math.sin(x * .1 + ph) + 1.6 * Math.sin(x * .27 + ph * 2);
  for (let x = 0; x < N; x++) { const c = M.chasm(x), w = 1.4 + fbm2(x * .3 + o, 3) * 1.6; for (let z = Math.floor(c - w); z <= c + w; z++) if (inMap(x, z)) M.type[idx(x, z)] = T.ABYSS; }
  // Lago subterráneo
  const side = R.chance(.5) ? 1 : -1, lx = 32 + side * R.i(15, 19), lz = R.i(45, 50);
  blob(lx, lz, 4.6, T.WATER);
  // Lava, al norte
  const vx = 32 - side * R.i(9, 16), vz = R.i(12, 17); blob(vx, vz, 4.2, T.LAVA);
  for (let i = 0, x = vx, z = vz; i < 22; i++) { x += -side * .9; z += R.r(-.7, .7); blob(x, z, 1.25, T.LAVA); }
  function blob(cx, cz, r, t) { for (let z = Math.floor(cz - r * 1.5); z <= cz + r * 1.5; z++) for (let x = Math.floor(cx - r * 1.5); x <= cx + r * 1.5; x++) { if (!inMap(x, z) || x < 1 || x > 62 || z < 1) continue; const n = r * (.72 + fbm2(x * .35 + o, z * .35 + 9) * .6); if (Math.hypot(x - cx, (z - cz) * 1.15) < n && M.type[idx(x, z)] === T.ROCK) M.type[idx(x, z)] = t; } }
  // Cavernas escondidas
  const kinds = ['cristal', 'setas', 'ruina', 'cristal', 'setas', 'ruina', 'ruina', 'cristal'];
  for (let k = 0, tries = 0; k < kinds.length && tries < 400; tries++) {
    const r = R.r(1.9, 3.3), cx = R.i(5, 58), cz = k < 3 ? R.i(42, 54) : R.i(5, 27); let ok = Math.abs(cx - 32) > 7 || cz < 50;
    for (let z = Math.floor(cz - r - 3); z <= cz + r + 3 && ok; z++) for (let x = Math.floor(cx - r - 3); x <= cx + r + 3; x++) if (!inMap(x, z) || M.type[idx(x, z)] !== T.ROCK) { ok = false; break; }
    if (!ok) continue; const id = M.caves.length + 1;
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) if (inMap(x, z) && Math.hypot(x - cx, z - cz) < r * (.75 + fbm2(x * .5 + o, z * .5) * .55)) { M.type[idx(x, z)] = T.FLOOR; M.cave[idx(x, z)] = id; }
    M.caves.push({ id, kind: kinds[k], x: cx, z: cz, found: 0 }); k++;
  }
  // Vetas
  const vein = (ore, cx, cz, size, amt) => { let x = cx, z = cz, n = 0, g = 0; while (n < size && g++ < size * 6) { if (inMap(x, z) && x > 0 && x < 63 && M.type[idx(x, z)] === T.ROCK && !M.ore[idx(x, z)]) { M.ore[idx(x, z)] = ore; M.amt[idx(x, z)] = Math.round(amt * R.r(.8, 1.3)); n++; } const d = R.pick(D4); if (R.chance(.8)) { x += d[0]; z += d[1]; } x = clamp(x, 1, 62); z = clamp(z, 1, 62); } };
  const many = (n, ore, z0, z1, s0, s1, a) => { for (let i = 0; i < n; i++) vein(ore, R.i(3, 60), R.i(z0, z1), R.i(s0, s1), a); };
  vein(1, 32 + R.i(-9, -6), R.i(54, 57), 6, 7); vein(2, 32 + R.i(6, 9), R.i(53, 57), 7, 7); vein(4, 32 + R.i(-6, 6), R.i(46, 49), 4, 6); vein(2, 32 + R.i(-10, 10), R.i(43, 47), 6, 7);
  many(8, 1, 20, 60, 5, 9, 7); many(9, 2, 18, 60, 5, 9, 7); many(7, 3, 10, 48, 4, 7, 6); many(5, 4, 3, 30, 4, 7, 7); many(3, 4, 38, 52, 3, 5, 5); many(3, 5, 38, 50, 2, 3, 3); many(8, 5, 3, 29, 3, 5, 4); many(5, 6, 1, 13, 3, 5, 4);
  // Filones madre: no se agotan nunca
  for (const [ore, z0, z1] of [[1, 38, 52], [2, 38, 52], [3, 18, 27], [4, 6, 24], [5, 4, 20], [6, 2, 9]]) for (let t = 0; t < 60; t++) { const x = R.i(4, 59), z = R.i(z0, z1), i = idx(x, z); if (M.type[i] === T.ROCK && Math.abs(x - 32) > 6) { M.ore[i] = ore; M.amt[i] = 60000; M.madre[i] = 1; for (const [a, b] of D4) if (inMap(x + a, z + b) && M.type[idx(x + a, z + b)] === T.ROCK) { M.ore[idx(x + a, z + b)] = ore; M.amt[idx(x + a, z + b)] = 7; } break; } }
  // Boca de la mina
  for (let z = 57; z < 64; z++) for (let x = 28; x <= 35; x++) { const i = idx(x, z); const edge = (x === 28 || x === 35) && (z === 57 || z > 61); if (z >= 62 && (x < 30 || x > 33)) { M.type[i] = T.ROCK; M.ore[i] = 0; continue; } M.ore[i] = 0; M.type[i] = edge ? T.ROCK : T.FLOOR; }
  for (let i = 0; i < N * N; i++) M.under[i] = M.type[i];
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (M.type[idx(x, z)] === T.FLOOR && z >= 57 && !M.cave[idx(x, z)]) reveal(M, x, z, 5);
  return M;
}

export const isOpen = (M, i) => M.type[i] !== T.ROCK && M.disc[i];
export const walkable = (M, x, z) => { if (!inMap(x, z)) return false; const i = idx(x, z), t = M.type[i]; return (t === T.FLOOR || t === T.BRIDGE) && M.disc[i] === 1; };

// Descubre alrededor de una casilla abierta; las cavidades se revelan enteras. Devuelve lo hallado.
export function reveal(M, x, z, r) {
  const found = { tiles: [], cave: null, feat: null };
  for (let b = z - r; b <= z + r; b++) for (let a = x - r; a <= x + r; a++) {
    if (!inMap(a, b)) continue; const i = idx(a, b); if (M.disc[i]) continue;
    if (Math.hypot(a - x, b - z) > r + .5) continue;
    if (M.type[i] === T.ROCK) { M.disc[i] = 1; found.tiles.push(i); }
    else if (Math.max(Math.abs(a - x), Math.abs(b - z)) <= 2) flood(M, a, b, found);
  }
  return found;
}
function flood(M, x, z, found) {
  const t = M.type[idx(x, z)], c = M.cave[idx(x, z)], st = [[x, z]];
  if (c) { const cv = M.caves[c - 1]; if (!cv.found) { cv.found = 1; found.cave = cv; } } else found.feat = { t, x, z };
  while (st.length) { const [a, b] = st.pop(); if (!inMap(a, b)) continue; const i = idx(a, b); if (M.disc[i]) continue; if (M.type[i] !== t || M.cave[i] !== c) { if (M.type[i] === T.ROCK) { M.disc[i] = 1; found.tiles.push(i); } continue; } M.disc[i] = 1; found.tiles.push(i); st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
}

// Casillas alcanzables a pie desde la puerta
export function computeReach(M) {
  const r = M.reach || (M.reach = new Uint8Array(N * N)); r.fill(0); const q = [idx(31, 63)]; r[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const x = q[h] % N, z = q[h] / N | 0; for (const [a, b] of D4) if (walkable(M, x + a, z + b)) { const j = idx(x + a, z + b); if (!r[j]) { r[j] = 1; q.push(j); } } }
}

// A*
const G = new Float32Array(N * N), P = new Int32Array(N * N), S = new Uint32Array(N * N); let stamp = 1; const heap = [], hk = new Float32Array(N * N);
const push = i => { let c = heap.length; heap.push(i); while (c > 0) { const p = (c - 1) >> 1; if (hk[heap[p]] <= hk[i]) break; heap[c] = heap[p]; c = p; } heap[c] = i; };
const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { let c = 0; const n = heap.length; for (;;) { let k = 2 * c + 1; if (k >= n) break; if (k + 1 < n && hk[heap[k + 1]] < hk[heap[k]]) k++; if (hk[heap[k]] >= hk[l]) break; heap[c] = heap[k]; c = k; } heap[c] = l; } return top; };
const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
export function findPath(M, x0, z0, x1, z1) {
  if (!walkable(M, x1, z1) || !walkable(M, x0, z0)) return null; if (x0 === x1 && z0 === z1) return [];
  const s = idx(x0, z0), e = idx(x1, z1); if (M.reach && M.reach[s] !== M.reach[e]) return null;
  stamp++; heap.length = 0; G[s] = 0; P[s] = -1; S[s] = stamp; hk[s] = 0; push(s); let guard = 0;
  const done = new Uint8Array(N * N);
  while (heap.length && guard++ < 9000) {
    const c = pop(); if (c === e) { const out = []; for (let k = e; k !== s; k = P[k]) out.push(k); return out.reverse(); }
    if (done[c]) continue; done[c] = 1; const x = c % N, z = c / N | 0;
    for (const [a, b, w] of D8) { const nx = x + a, nz = z + b; if (!walkable(M, nx, nz)) continue; if (a && b && (!walkable(M, x + a, z) || !walkable(M, x, z + b))) continue; const j = idx(nx, nz), g = G[c] + w + (M.solid && M.solid[j] ? 14 : 0) + (M.blq && M.blq[j] ? 9 : 0); if (S[j] !== stamp || g < G[j]) { S[j] = stamp; G[j] = g; P[j] = c; hk[j] = g + Math.hypot(nx - x1, nz - z1); push(j); } }
  }
  return null;
}

// Pasillo automático: del hueco de una sala al túnel más cercano, por la roca
export function autoCorridor(M, tiles) {
  const cost = new Float32Array(N * N).fill(1e9), par = new Int32Array(N * N).fill(-1), q = [], S = new Uint8Array(N * N); for (const i of tiles) S[i] = 1; const inR = (x, z) => S[idx(x, z)];
  for (const i of tiles) { if (M.reach[i]) return []; cost[i] = 0; q.push(i); }
  while (q.length) {
    let b = 0; for (let k = 1; k < q.length; k++) if (cost[q[k]] < cost[q[b]]) b = k; const c = q[b]; q[b] = q[q.length - 1]; q.pop(); const x = c % N, z = c / N | 0;
    if (!S[c] && M.reach[c]) { const out = []; let k = par[c]; while (k >= 0 && !S[k]) { if (M.type[k] === T.ROCK && !M.mark[k]) out.push(k); k = par[k]; } return out; }
    for (const [a, d] of D4) { const nx = x + a, nz = z + d; if (!inMap(nx, nz) || nx < 1 || nx > 62 || nz < 1) continue; const j = idx(nx, nz), t = M.type[j]; if (M.disc[j] && (t === T.WATER || t === T.LAVA || t === T.ABYSS)) continue; if (M.madre[j]) continue; const w = cost[c] + (t === T.ROCK ? (M.mark[j] ? .3 : 1 + M.hard[j] * .2) : .2) + (M.room[j] >= 0 && t === T.ROCK ? 2 : 0); if (w < cost[j] - 1e-4) { cost[j] = w; par[j] = c; q.push(j); } }
  }
  return null;
}
