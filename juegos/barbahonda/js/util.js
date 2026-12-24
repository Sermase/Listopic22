// Constantes y utilidades compartidas
export const N = 64;          // casillas por lado
export const TS = 2;          // metros por casilla
export const W = N * TS;      // ancho del mapa en metros
export const RH = 3.2;        // altura de los túneles
export const HT = [4.4, 8, 13]; // alturas de sala: digna, señorial, colosal

export const T = { ROCK: 0, FLOOR: 1, WATER: 2, ABYSS: 3, LAVA: 4, BRIDGE: 5 };

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const idx = (x, z) => z * N + x;
export const inMap = (x, z) => x >= 0 && z >= 0 && x < N && z < N;
export const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function RNG(seed) {
  let a = seed >>> 0;
  const f = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return { f, i: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)), r: (lo, hi) => lo + f() * (hi - lo), pick: arr => arr[Math.floor(f() * arr.length)], chance: p => f() < p };
}
export const rnd = RNG((Date.now() ^ 0x5bd1e995) >>> 0);

export function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647 ^ 1274126177);
  h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = lerp(lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v);
  const b = lerp(lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v);
  return lerp(a, b, w);
}
export const noise2 = (x, y) => noise3(x, y, 7.3);
export function fbm2(x, y, o = 4) { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); t += a; a *= .5; x = x * 2 + 13.7; y = y * 2 + 5.1; } return s / t; }

// Ruido periódico para texturas que encajan consigo mismas
export function pnoise(x, y, p, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const m = q => ((q % p) + p) % p, h = (i, j) => hash3(m(i), m(j), 91 + s);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
export function pfbm(x, y, p, o = 4, s = 0) { let r = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { r += a * pnoise(x, y, p, s + i); t += a; a *= .5; x *= 2; y *= 2; p *= 2; } return r / t; }

export const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const s2l = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
const cacheL = {};
export const lin = h => cacheL[h] || (cacheL[h] = hex(h).map(s2l)); // hex sRGB -> lineal
export const fmt = n => { n = Math.floor(n); return n >= 10000 ? (n / 1000).toFixed(1).replace('.', ',') + 'k' : n.toLocaleString('es-ES'); };
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// Bus de sucesos
const subs = {};
export const on = (e, f) => { (subs[e] = subs[e] || []).push(f); };
export const emit = (e, ...a) => { for (const f of subs[e] || []) f(...a); };
