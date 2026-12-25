// El reino vivo: enanos, faenas, necesidades, producción, esplendor, visitas y rivales
import { N, TS, W, RH, HT, T, idx, inMap, clamp, lerp, D4, rnd, pick, emit, on, hash3 } from './util.js';
import { RES, ORES, ROLES, ROOMS, FLOORS, WALLS, PILLARS, LIGHTS, TRIMS, HEIGHTS, DECOR, RUNES, RIVALS, TRAITS, SAY, QUESTS, EVENTS, newName, KNAMES, RECIPES, YEAR, TAXES, PAY, ANIMALS, ANAMES, JORNADA, rn } from './data.js';
import { genWorld, reveal, walkable, computeReach, findPath, autoCorridor } from './world.js';
import { newLook } from './dwarves.js';
import { animalsInit, animalsTick, animalsDay, escapes, hunt, huntable, startHunt, inRoom, gy, spawn } from './fauna.js';
import { familyDay, kidChoose, byId as whoIs, kidsOf } from './familia.js';

import { G, DAY } from './estado.js';
export { G, DAY };
const M = () => G.M, S = () => G.S;
const byId = {};
export const area = r => r.t ? r.t.length : (r.x1 - r.x0 + 1) * (r.z1 - r.z0 + 1);
export const YR = d => ({ y: Math.floor((d - 1) / YEAR) + 1, d: (d - 1) % YEAR + 1, s: Math.floor(((d - 1) % YEAR) / 3) });
const ready = r => r.st === 'lista' || r.st === 'reforma';
G.roomsOf = t => S().rooms.filter(r => r.type === t && ready(r));
G.count = role => S().dw.filter(d => d.role === role).length;
G.free = () => S().mode === 'libre';
G.nstat = (k, n = 1) => { S().stat[k] = (S().stat[k] || 0) + n; };

// ---------- Nuevo reino ----------
export function newRealm(o) {
  const seed = o.seed || (Math.random() * 1e9 | 0), map = genWorld(seed), rich = { comodo: 1.6, digno: 1, testarudo: .6, libre: 3 }[o.mode] || 1;
  const s = { v: 2, an: [], tax: 1, acc: { c: {}, d: [] }, id: o.id || 'r' + Date.now().toString(36), name: o.name, motto: o.motto, seed, her: o.her, king: o.king, mode: o.mode, time: DAY * .3, day: 1, map, rooms: [], decor: [], dw: [], res: {}, runes: {}, quest: 0, stat: { dug: 0 }, spl: 0, bonus: 0, beaten: 0, letters: {}, moods: [], log: [], nid: 1, evT: DAY * 1.1, trT: DAY * .8, gate: 0, seen: [], feastT: 0, inv: 0, saved: 0, bar: null, jor: 1, rey: null };
  for (const k in RES) s.res[k] = 0; Object.assign(s.res, { piedra: 130 * rich, seta: 34 * rich, agua: 44 * rich, cerveza: 14 * rich, oro: 25 * rich, hierro: 8 * rich, carbon: 8 * rich, lingote: 4 * rich, madera: 12 * rich }); for (const k in s.res) s.res[k] = Math.round(s.res[k]);
  if (o.mode === 'libre') for (const k in RUNES) s.runes[k] = 1;
  G.load(s); const roles = ['minero', 'minero', 'minero', 'cantero', 'cantero', 'libre', 'libre'];
  roles.forEach((r, i) => { const a = i * .9, d = G.newDwarf(r, i % 2); d.x = 61 + Math.sin(a) * 2.6; d.z = 119 + Math.cos(a) * 2.6; d.ry = a + Math.PI; s.dw.push(d); });
  G.logit(`Se funda ${s.name}. Testigos: siete enanos, una hoguera y un carro con una rueda buena.`); return s;
}
G.newDwarf = (role, sex) => { let look = newLook(rnd); if (sex !== undefined) while (look.f !== sex) look = newLook(rnd); const ks = Object.keys(TRAITS), t1 = rnd.pick(ks); let t2 = rnd.pick(ks); while (t2 === t1) t2 = rnd.pick(ks); const used = new Set((S()?.dw || []).map(d => d.name)); let name; do name = newName(look.f); while (used.has(name)); const sk = {}; for (const r in ROLES) if (r !== 'libre' && r !== 'crio') sk[r] = rnd.chance(.2) ? rnd.i(10, 60) : rnd.i(0, 8); for (const t of [t1, t2]) if (TRAITS[t].sk) sk[TRAITS[t].sk] += 90; if (role && role !== 'libre') sk[role] += 20; return { id: S().nid++, name, look, traits: [t1, t2], role: role || 'libre', sk, eat: 70 + rnd.r(0, 30), drink: 70 + rnd.r(0, 30), rest: 65 + rnd.r(0, 35), mood: 62, buffs: [], x: 61, y: 0, z: 120, ry: 0, an: 'idle', ph: 0, armed: 0, lv: 1, food: 'seta', bedQ: 0, since: S().day }; };
G.lvl = (d, r) => clamp(Math.floor(1 + Math.sqrt((d.sk[r] || 0) / 14)), 1, 10);

function migrate(s) { // reinos de la primera versión
  if (!s.v || s.v < 2) { if (s.quest >= 7 && s.quest < 90) s.quest++; s.v = 2; } s.an = s.an || []; s.tax = s.tax ?? 1; s.jor = s.jor ?? 1; s.rey = Object.assign({ hp: 20, hacha: 1, maza: 0, ballesta: 0, coraza: 0, vir: 0 }, s.rey || {}); if (s.bar && !s.v3) s.bar = null; s.v3 = 1; s.acc = s.acc || { c: {}, d: [] }; for (const k in RES) if (!(s.res[k] >= 0)) s.res[k] = 0;
  for (const r of s.rooms) { if (!r.t) { r.t = []; for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) r.t.push(idx(x, z)); } r.led = r.led || { d: s.day, i: {}, o: {} }; r.pri = r.pri || 0; if (r.on === undefined) r.on = 1; if (r.prod === 'auto' && !RECIPES[r.type]) r.prod = undefined; core(r); }
  for (const d of s.dw) for (const r in ROLES) if (r !== 'libre' && r !== 'crio' && d.sk[r] === undefined) d.sk[r] = 4;
}
// Mayor rectángulo que cabe dentro: ahí van trono, hogar y altares
export function core(r) { const S0 = new Set(r.t); let x0 = 99, z0 = 99, x1 = 0, z1 = 0; for (const i of r.t) { const x = i % N, z = i / N | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } r.x0 = x0; r.x1 = x1; r.z0 = z0; r.z1 = z1; const w = x1 - x0 + 1, h = new Int16Array(w); let b = [0, x0, z0, x0, z0]; for (let z = z0; z <= z1; z++) { for (let k = 0; k < w; k++) h[k] = S0.has(idx(x0 + k, z)) ? h[k] + 1 : 0; for (let k = 0; k < w; k++) { let m = 99; for (let q = k; q < w && h[q]; q++) { m = Math.min(m, h[q]); const g = q - k + 1, a = m * g * (1 + .3 * Math.min(m, g) / Math.max(m, g)); if (a > b[0]) b = [a, x0 + k, z - m + 1, x0 + q, z]; } } } r.k = b.slice(1); return r; }
const mkCore = t => core({ t });
G.load = s => {
  migrate(s);
  G.S = s; G.M = s.map; G.occ.clear(); G.t = 0; G.rally = 0; G.visitors = []; G.trader = null; computeReach(s.map); if (G.B) { G.B.fill = () => clamp(s.res.piedra / G.cap('piedra') * .4 + s.res.seta / G.cap('seta') * .6); G.B.gold = () => clamp((s.res.oro + s.res.joya * 3 + s.res.plata * .5) / 160, .08, 1); G.B.load(s, s.map); }
  for (const d of s.dw) { d.task = null; d.path = null; d.y = d.z > W ? gy(d.x, d.z) : 0; d.an = 'idle'; d.lleva = null; d.carga = null; d.gp = 1; d.run = 0; d.wait = Math.random() * 1.5; if (!walkable(s.map, Math.floor(d.x / TS), Math.floor(d.z / TS)) && d.z < W) { d.x = 61; d.z = 119; } }
  const k = s.king; G.K = { king: 1, name: k.name, role: 'rey', look: { f: k.f, beard: k.beard, hair: k.hair, sk: k.sk, hc: k.hc, s: 1, w: k.f ? 1 : 1.06, ph: 0 }, x: 61, y: 0, z: 116, ry: 0, an: 'idle', ph: 0, wait: 2, sk: {}, traits: [], buffs: [] };
  animalsInit(); G.hInit && G.hInit(); G.splendor();
};
G.logit = t => { S().log.unshift({ d: S().day, t }); if (S().log.length > 80) S().log.pop(); emit('log', t); };

// ---------- Almacén ----------
G.cap = k => { if (G.free()) return 99999; const c = RES[k].cap; if (!c) return 99999; if (c === 2) return 100 + G.roomsOf('tesoro').reduce((a, r) => a + area(r) * 16, 0); return (k === 'piedra' ? 320 : 130) + G.roomsOf('almacen').reduce((a, r) => a + area(r), 0) * (k === 'piedra' ? 45 : 18) + (k === 'agua' ? G.roomsOf('cisterna').reduce((a, r) => a + area(r), 0) * 8 : 0); };
// Libro mayor: cada entrada o salida se apunta con su concepto
let CAT = 'Varios'; export const cat = (c, f) => { const o = CAT; CAT = c; try { return f(); } finally { CAT = o; } }; G.cat = cat;
function apunta(k, n) { if (!n || G.free()) return; const c = S().acc.c, q = c[k] = c[k] || {}; q[CAT] = Math.round(((q[CAT] || 0) + n) * 100) / 100; }
G.add = (k, n, st = 1) => { if (k === 'saber' && n > 0 && st && G.rel && G.rel('cuaderno')) n *= 1.25; const r = S().res, o = r[k]; if (n > 0) { r[k] = Math.max(r[k], Math.min(G.cap(k), r[k] + n)); if (st) G.nstat(k, n); } else r[k] = Math.max(0, r[k] + n); apunta(k, r[k] - o); };
G.can = c => G.free() || Object.keys(c).every(k => S().res[k] >= Math.ceil(c[k] - 1e-6)); G.pay = c => { if (!G.can(c)) return false; if (!G.free()) for (const k in c) { S().res[k] -= Math.ceil(c[k] - 1e-6); apunta(k, -Math.ceil(c[k] - 1e-6)); } return true; };
G.closeDay = d => { const a = S().acc; a.d.push({ d, r: { ...S().res }, m: a.c }); a.c = {}; if (a.d.length > YEAR * 2 + 2) a.d.shift(); };
export const sumCost = (...l) => { const o = {}; for (const [c, m = 1] of l) for (const k in c) o[k] = (o[k] || 0) + c[k] * m; for (const k in o) { o[k] = Math.ceil(o[k] - 1e-6); if (!o[k]) delete o[k]; } return o; };

// ---------- Órdenes ----------
G.markDig = (x0, z0, x1, z1) => { let n = 0, luna = 0; for (let z = Math.max(1, z0); z <= z1; z++) for (let x = Math.max(1, x0); x <= Math.min(N - 2, x1); x++) { const i = idx(x, z); if ((M().type[i] === T.ROCK || !M().disc[i]) && !M().mark[i]) { if (M().ore[i] === 6 && !S().runes.lunaplata) { luna = 1; continue; } M().mark[i] = 1; n++; } } if (n) G.B.marks(); return { n, luna }; };
G.unmark = (x0, z0, x1, z1) => { let n = 0; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inMap(x, z)) { const i = idx(x, z); if (M().mark[i] && !(M().room[i] >= 0)) { M().mark[i] = 0; n++; } } if (n) G.B.marks(); return n; };
G.bridgeTiles = (x, z) => { const i = idx(x, z), t = M().type[i]; if (!M().disc[i] || (t !== T.ABYSS && t !== T.WATER && t !== T.LAVA)) return null; let best = null; for (const [a, b] of [[0, 1], [1, 0]]) { const L = [[x, z]]; let ok = 0; for (const s of [-1, 1]) { let X = x + a * s, Z = z + b * s; while (inMap(X, Z) && M().type[idx(X, Z)] === t) { L.push([X, Z]); X += a * s; Z += b * s; } if (inMap(X, Z) && walkable(M(), X, Z) && M().reach[idx(X, Z)]) ok = 1; } if ((ok ? 0 : 50) + L.length < (best ? (best.ok ? 0 : 50) + best.L.length : 1e9)) best = { L, ok }; } return best; };
G.markBridge = L => { L = L.filter(([x, z]) => !M().mark[idx(x, z)]); if (!L.length) return 0; if (!cat('Obras', () => G.pay({ piedra: L.length * 5 }))) return -1; for (const [x, z] of L) M().mark[idx(x, z)] = 2; G.B.marks(); return L.length; };
G.crossed = () => { const c = S().map; for (let x = 0; x < N; x++) for (let z = 0; z < 26; z++) if (c.reach[idx(x, z)]) return true; for (let i = 0; i < N * N; i++) if (c.type[i] === T.BRIDGE && c.under[i] === T.ABYSS && c.reach[i]) { const x = i % N, z = i / N | 0; for (let q = z - 1; q > z - 8 && q > 0; q--) if (c.type[idx(x, q)] === T.FLOOR && c.reach[idx(x, q)]) return true; } return false; };

G.rectT = (x0, z0, x1, z1) => { const t = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inMap(x, z)) t.push(idx(x, z)); return t; };
G.roomCost = (type, t) => sumCost([ROOMS[type].c, t.length], [ROOMS[type].f || {}]);
function joined(t) { const S0 = new Set(t), q = [t[0]]; S0.delete(t[0]); while (q.length) { const i = q.pop(), x = i % N, z = i / N | 0; for (const [a, b] of D4) if (inMap(x + a, z + b)) { const j = idx(x + a, z + b); if (S0.delete(j)) q.push(j); } } return S0.size === 0; }
const badTile = (i, own = -1) => { const x = i % N, z = i / N | 0; if (x < 1 || z < 1 || x > N - 2 || z > N - 3) return 'Demasiado cerca del borde de la montaña'; if (M().room[i] >= 0 && M().room[i] !== own) return 'Pisa otra sala'; if (S().rooms.some(r => r.ext && r.id !== own && r.ext.t.includes(i))) return 'Pisa una ampliación en marcha'; if (M().madre[i]) return 'Hay un filón madre: déjalo a la vista'; const t = M().type[i]; if (t === T.WATER || t === T.LAVA) return M().disc[i] ? 'Hay ' + (t === T.WATER ? 'agua' : 'lava') : 'La roca suena hueca aquí'; if (t === T.ABYSS || t === T.BRIDGE) return M().disc[i] ? 'Es la grieta' : 'La roca suena hueca aquí'; if (M().ore[i] === 6 && !S().runes.lunaplata) return 'Hay lunaplata: falta la runa Pico de luna'; return null; };
G.checkRoom = (type, t, own) => {
  if (!t.length) return 'Marca el hueco'; const q = ROOMS[type]; if (q.uno && own === undefined && S().rooms.some(r => r.type === type)) return 'Con un trono basta, majestad'; for (const i of t) { const e = badTile(i, own); if (e) return e; } if (!joined(t)) return 'Los trozos tienen que tocarse'; if (t.length > 260) return 'Demasiado grande: máximo 260 casillas'; const c = mkCore(t), [x0, z0, x1, z1] = c.k, w = x1 - x0 + 1, d = z1 - z0 + 1; if (Math.min(w, d) < q.min[0] || Math.max(w, d) < q.min[1]) return `Tiene que caber un hueco de ${q.min[0]} × ${q.min[1]}`; if (c.x1 - c.x0 > 23 || c.z1 - c.z0 > 23) return 'Máximo 24 de lado'; return null;
};
G.placeRoom = (type, t) => {
  const er = G.checkRoom(type, t); if (er) return er; if (!cat('Obras', () => G.pay(G.roomCost(type, t)))) return 'Falta material';
  const n = S().rooms.filter(r => r.type === type).length, r = core({ id: S().nid++, type, t: [...t], h: 1, den: 1, ban: 1, st: 'cava', w: 0, wt: 0, on: 1, pri: 0, led: { d: S().day, i: {}, o: {} }, name: ROOMS[type].n + (n ? ' ' + (['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || n + 1) : ''), style: { floor: 0, wall: 0, pillar: 0, light: 0, trim: 0 }, dir: null });
  S().rooms.push(r); for (const i of r.t) { M().room[i] = r.id; if (M().type[i] === T.ROCK || !M().disc[i]) M().mark[i] = 1; }
  const co = autoCorridor(M(), r.t); if (co) for (const i of co) M().mark[i] = 1; r.lost = !co; dugCheck(r); G.B.marks(); G.B.roomTiles(r); return null;
};
G.removeRoom = r => { for (const i of r.t) { M().room[i] = -1; if (M().mark[i] === 1) M().mark[i] = 0; } if (r.ext) for (const i of r.ext.t) if (M().mark[i] === 1) M().mark[i] = 0; const c = G.roomCost(r.type, r.t); cat('Derribos', () => { for (const k in c) G.add(k, Math.floor(c[k] * (r.st === 'cava' ? 1 : .5)), 0); }); S().rooms.splice(S().rooms.indexOf(r), 1); G.B.roomTiles(r); G.B.marks(); for (const d of S().dw) { if (d.task && d.task.r === r) stop(d); if (d.room === r.id) d.room = null; } for (const a of S().an) if (a.room === r.id) { a.room = null; if (a.st === 'corral') a.st = 'suelto'; } G.splendor(); };
const isDug = i => M().type[i] === T.FLOOR && M().disc[i];
function dugCheck(r) { if (r.ext && r.ext.st === 'cava' && r.ext.t.every(isDug)) { r.ext.st = 'obra'; r.ext.wt = 3 + r.ext.t.length * 1.4; r.ext.w = 0; } if (r.st !== 'cava' || !r.t.every(isDug)) return; r.st = 'obra'; r.wt = 6 + area(r) * 1.5; r.w = 0; G.B.roomTiles(r); }
// Ampliar y recortar
G.growCheck = (r, t) => { if (r.ext) return 'Ya hay una ampliación en marcha'; t = t.filter(i => M().room[i] !== r.id); if (!t.length) return 'Marca casillas nuevas pegadas a la sala'; return G.checkRoom(r.type, [...r.t, ...t], r.id); };
G.grow = (r, t) => { const e = G.growCheck(r, t); if (e) return e; t = t.filter(i => M().room[i] !== r.id); if (!cat('Obras', () => G.pay(sumCost([ROOMS[r.type].c, t.length], ...styleUnit(r).map(c => [c, t.length]))))) return 'Falta material'; if (G.free()) { for (const i of t) { if (M().type[i] === T.ROCK || !M().disc[i]) digTile(i); } addTiles(r, t); return null; } r.ext = { t, st: 'cava', w: 0, wt: 1 }; for (const i of t) if (!isDug(i)) M().mark[i] = 1; dugCheck(r); G.B.marks(); return null; };
G.growCost = (r, t) => sumCost([ROOMS[r.type].c, t.filter(i => M().room[i] !== r.id).length], ...styleUnit(r).map(c => [c, t.filter(i => M().room[i] !== r.id).length]));
const styleUnit = r => { const s = r.style, L = [FLOORS[s.floor].c, WALLS[s.wall].c, LIGHTS[s.light].cost, TRIMS[s.trim].cost]; for (let h = 1; h < r.h; h++) L.push(hC(h)); return L; };
const hC = h => { const c = HEIGHTS[h].c; if (!S().runes.coloso) return c; const o = {}; for (const k in c) o[k] = c[k] / 2; return o; }; G.hC = hC;
function addTiles(r, t) { for (const i of t) { M().room[i] = r.id; if (!r.t.includes(i)) r.t.push(i); } r.ext = null; core(r); G.B.roomTiles(r); G.splendor(); }
G.shrink = (r, t) => { const S0 = new Set(t), L = r.t.filter(i => !S0.has(i)); if (L.length === r.t.length) return 'Eso no es de la sala'; const e = G.checkRoom(r.type, L, r.id); if (e) return e; const old = { ...r }; for (const i of r.t) if (S0.has(i)) M().room[i] = -1; r.t = L; core(r); G.B.roomTiles(old); G.B.roomTiles(r); G.splendor(); return null; };
// Volver a poner roca
G.canFill = i => { const x = i % N, z = i / N | 0; if (M().type[i] !== T.FLOOR || !M().disc[i]) return 'Ahí no hay suelo que tapar'; if (z > 60 || M().cave[i] && z > 60) return 'La entrada no se tapa'; if (M().room[i] >= 0) return 'Es parte de una sala: recórtala antes'; if (S().rooms.some(r => r.ext && r.ext.t.includes(i))) return 'Hay una ampliación aquí'; if (S().decor.some(d => d.x === x && d.z === z)) return 'Hay un adorno'; const q = o => Math.floor(o.x / TS) === x && Math.floor(o.z / TS) === z; if (q(G.K) || S().dw.some(q) || S().an.some(q)) return 'Hay alguien ahí'; return null; };
G.fill = i => { const e = G.canFill(i); if (e) return e; if (!cat('Obras', () => G.pay({ piedra: 6 }))) return 'Hacen falta 6 de piedra'; const m = M(); m.type[i] = T.ROCK; m.under[i] = T.ROCK; m.ore[i] = 0; m.cave[i] = 0; m.hard[i] = 1; m.prog[i] = 0; m.mark[i] = 0; computeReach(m); G.B.tile(i); for (const d of S().dw) if (d.path && !(d.task && d.task.k === 'leave')) stop(d); return null; };
// Reformas de diseño: se ven al momento, los canteros las rematan
G.styleCost = (r, nw) => { const a = area(r), o = r.style, L = []; if (nw.floor !== o.floor) L.push([FLOORS[nw.floor].c, a]); if (nw.wall !== o.wall) L.push([WALLS[nw.wall].c, a * .8]); if (nw.pillar !== o.pillar) L.push([PILLARS[nw.pillar].c, a * .6]); if (nw.light !== o.light) L.push([LIGHTS[nw.light].cost, a]); if (nw.trim !== o.trim) L.push([TRIMS[nw.trim].cost, a]); if (nw.h !== r.h && nw.h > r.h) for (let h = r.h; h < nw.h; h++) L.push([hC(h), a]); return sumCost(...L); };
G.applyStyle = (r, nw) => { const c = G.styleCost(r, nw); if (!cat('Reformas', () => G.pay(c))) return false; const up = nw.h > r.h; r.style = { floor: nw.floor, wall: nw.wall, pillar: nw.pillar, light: nw.light, trim: nw.trim }; r.h = nw.h; r.den = nw.den; r.ban = nw.ban; if (Object.keys(c).length) { r.st = 'reforma'; r.wt = 5 + area(r) * (up ? 1.1 : .5); r.w = 0; if (G.free()) { r.st = 'lista'; } } G.B.roomTiles(r); G.splendor(); return true; };
export const layer = d => DECOR[d.k].wall ? 'w' + ((d.r % 4 + 4) % 4) : d.k === 'alfombra' ? 'a' : 'f';
const WD = [[0, -1], [-1, 0], [0, 1], [1, 0]]; // r=0 mira al sur: muro al norte
G.wallFor = (x, z, r) => { for (let q = 0; q < 4; q++) { const k = (r + q) % 4, [a, b] = WD[k]; if (inMap(x + a, z + b)) { const j = idx(x + a, z + b); if (M().type[j] === T.ROCK || !M().disc[j]) return k; } } return -1; };
G.placeDecor = (k, x, z, rot, me) => { const q = DECOR[k], i = idx(x, z); if (!walkable(M(), x, z)) return 'Tiene que ser suelo'; let r = rot; if (q.wall) { r = G.wallFor(x, z, rot); if (r < 0) return 'Necesita una pared al lado'; } const lay = layer({ k, r }); if (S().decor.some(d => d.x === x && d.z === z && layer(d) === lay)) return 'Ya hay un adorno'; if (q.solid && (M().solid && M().solid[i] || (G.B.colliders.get(i) || []).some(c => Math.hypot(c[0] - (x + .5) * TS, c[1] - (z + .5) * TS) < .85))) return 'Ahí ya hay algo'; const rm = S().rooms.find(r => r.id === M().room[i]); if (k === 'coloso' && !(rm && rm.h > 1)) return 'El coloso pide una sala señorial o colosal'; if (rm && !ready(rm)) return 'Espera a que acabe la obra'; if (!cat('Adornos', () => G.pay(q.c))) return 'Falta material'; const d = { k, x, z, r, ok: G.free() || me ? 1 : 0, w: 0 }; S().decor.push(d); if (rm) G.B.room(rm.id); G.B.propsDirty = true; if (d.ok) G.splendor(); return null; };
G.moveThrone = (r, h) => { r.th = h; G.B.room(r.id); G.B.propsDirty = true; const k = G.K, t = G.B.getF(r.id).throne; if (t && (k.sit > 0 || k.goS)) { k.sit = 0; k.goS = 0; k.path = null; k.y = 0; k.x = t.x; k.z = t.z; k.an = 'idle'; } for (const d of S().dw) if (d.task && (d.task.k === 'posta' || d.task.r === r)) stop(d); };
G.removeDecor = d => { S().decor.splice(S().decor.indexOf(d), 1); cat('Adornos', () => { for (const k in DECOR[d.k].c) G.add(k, Math.floor(DECOR[d.k].c[k] * .6), 0); }); const r = M().room[idx(d.x, d.z)]; if (r >= 0) G.B.room(r); G.B.propsDirty = true; G.splendor(); };
export const GATES = [{ n: 'Agujero con vigas', c: {}, s: 0 }, { n: 'Portal de sillares', c: { piedra: 80 }, s: 15 }, { n: 'Puerta de los guardianes', c: { piedra: 260, lingote: 16 }, s: 70 }, { n: 'Pórtico colosal', c: { piedra: 700, oro: 50, plata: 20 }, s: 240 }];
G.upGate = () => { const n = GATES[S().gate + 1]; if (!n || !cat('Obras', () => G.pay(n.c))) return false; S().gate++; emit('gate'); G.splendor(); G.logit(`La entrada del reino luce ya «${n.n}».`); return true; };
G.learn = k => { const q = RUNES[k]; if (S().runes[k] || (q.q && !S().runes[q.q])) return false; if (!G.free()) { if (S().res.saber < q.c) return false; cat('Runas', () => G.pay({ saber: q.c })); } S().runes[k] = 1; if (k === 'oido') { for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (M().reach[idx(x, z)]) for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (inMap(x + a, z + b)) { const j = idx(x + a, z + b); if (M().type[j] === T.ROCK && !M().disc[j] && a * a + b * b < 40) { M().disc[j] = 1; G.B.tile(j); } } } G.logit(`Runa grabada: ${q.n}.`); emit('rune', k); return true; };

// ---------- Excavación ----------
function digTile(i, d) { cat('Minas', () => digTile2(i, d)); }
function digTile2(i, d) {
  const m = M(), x = i % N, z = i / N | 0, o = m.ore[i]; m.type[i] = T.FLOOR; m.under[i] = T.FLOOR; m.mark[i] = 0; m.prog[i] = 0; G.add('piedra', 5 + m.hard[i]); G.nstat('dug');
  if (o) { const q = ORES[o]; G.add(q.id, m.amt[i]); emit('gain', x, z, q.id, m.amt[i]); m.ore[i] = 0; m.amt[i] = 0; }
  const wasHid = !m.disc[i]; m.disc[i] = 1; const f = reveal(m, x, z, S().runes.oido ? 6 : 3); computeReach(m); G.B.tile(i); for (const t of f.tiles) G.B.tile(t);
  if (f.cave) { const c = f.cave, nm = { cristal: 'una caverna de cristales', setas: 'un bosque de setas gigantes', ruina: 'unas ruinas de los antiguos' }[c.kind]; let ex = ''; if (c.kind === 'ruina') { G.add('oro', 20); G.add('saber', 8); ex = ' Dentro había 20 de oro y tablillas con saber.'; } else if (c.kind === 'cristal') { G.add('gema', 5); ex = ' Los mineros vuelven con 5 gemas.'; } else { G.add('seta', 24); ex = ' Hay setas para varias cenas.'; } S().bonus += 12; G.logit(`Tras la roca aparece ${nm}.${ex}`); emit('find', { x: c.x, z: c.z, t: 'cave', txt: `¡${nm[0].toUpperCase() + nm.slice(1)}!`, sub: ex.trim() }); }
  if (f.feat) { const t = f.feat.t, k = t === T.ABYSS ? ['¡La gran grieta!', 'No se ve el fondo. Al otro lado, la roca brilla más.'] : t === T.WATER ? ['¡Un lago subterráneo!', 'Una cisterna junto a la orilla rinde el doble.'] : ['¡Un río de lava!', 'Una fragua cerca trabaja mucho más rápido.']; if (!S().stat['f' + t]) { S().stat['f' + t] = 1; S().bonus += 10; G.logit(k[0].replace(/[¡!]/g, '') + '. ' + k[1]); emit('find', { x: f.feat.x, z: f.feat.z, t: 'feat', txt: k[0], sub: k[1] }); } }
  for (const q of S().rooms) if (q.id === m.room[i] || q.ext && q.ext.t.includes(i)) dugCheck(q); rePath(f.cave || f.feat);
}
function rePath(all) { let n = 0; for (const q of S().rooms) if (q.st === 'cava' && (q.lost || all)) { const co = autoCorridor(M(), q.t), was = q.lost; q.lost = co ? 0 : 1; if (co) for (const j of co) { M().mark[j] = 1; n++; } else if (!was) emit('toast', `No hay camino hasta ${q.name}: hace falta un puente.`); } if (n) G.B.marks(); }
G.digTile = digTile;
G.revealVein = () => { const L = []; for (let i = 0; i < N * N; i++) if (!M().disc[i] && M().ore[i] > 2 && M().ore[i] < 6 && M().type[i] === T.ROCK && (i / N | 0) > 22) L.push(i); if (!L.length) return; const s = pick(L), o = M().ore[s], x = s % N, z = s / N | 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (inMap(x + a, z + b)) { const j = idx(x + a, z + b); if (M().ore[j] === o && !M().disc[j]) { M().disc[j] = 1; G.B.tile(j); } } emit('find', { x, z, t: 'vein', txt: `¡Rumor confirmado: ${ORES[o].n}!`, sub: 'Está marcada en la roca.' }); };

// ---------- Tareas ----------
const tileOf = d => [clamp(Math.floor(d.x / TS), 0, N - 1), clamp(Math.floor(d.z / TS), 0, N - 1)];
export function stop(d) { if (d.lleva && G.suelta) G.suelta(d); d.gp = 1; if (d.task && d.task.occ) for (const k of d.task.occ) if (G.occ.get(k) === d.id) G.occ.delete(k); if (d.task && d.task.k === 'dig') resv.delete(d.id); if (d.task && d.task.k === 'atrapa' && S()) for (const a of S().an) if (a.st === 'atado' && a.by === 'd' && a.to === d.id) { a.st = a.z > W ? 'libre' : 'suelto'; a.esc = S().time; } d.task = null; d.path = null; d.an = 'idle'; d.y = d.z < W ? 0 : gy(d.x, d.z); d.run = 0; d.hide = 0; d.wait = .2 + Math.random() * .4; }
G.stop = stop;
const resv = new Map();
export function goTo(d, tx, tz, fx, fz) { const [x, z] = tileOf(d); if (d.z > W) { d.path = [...(d.z > W + 6 && Math.abs(d.x - 64) > 3 ? [[63 + Math.random() * 2, W + 7]] : []), [(30.6 + Math.random() * 2.3) * TS, W + 1], [(30.6 + Math.random() * 2.3) * TS, W - 1.5]]; d.pi = 0; d.out = { tx, tz, fx, fz }; return true; } const p = findPath(M(), x, z, tx, tz); if (!p) return false; const o = ((d.id * .37) % 1 - .5) * .7, q = ((d.id * .71) % 1 - .5) * .7; d.path = p.map(i => [(i % N + .5) * TS + o, ((i / N | 0) + .5) * TS + q]); if (fx !== undefined) { if (d.path.length) d.path[d.path.length - 1] = [fx, fz]; else d.path.push([fx, fz]); } d.pi = 0; return true; }
function free(k) { return !G.occ.has(k); } const hold = (d, k) => { G.occ.set(k, d.id); (d.task.occ = d.task.occ || []).push(k); };
const near = (d, r) => Math.abs((r.x0 + r.x1) - d.x / TS * 2) + Math.abs((r.z0 + r.z1) - d.z / TS * 2);
const workersIn = r => S().dw.filter(q => q.task && q.task.k === 'prod' && q.task.r === r).length; G.workersIn = workersIn;
function findSpot(d, types, list, flt, work) { const L = []; for (const r of S().rooms) if (types.includes(r.type) && ready(r)) { if (work && (r.on === 0 || (r.max !== undefined && r.max !== null && workersIn(r) >= r.max) || (d.room && d.room !== r.id && S().rooms.some(q => q.id === d.room && ready(q) && q.on !== 0 && pickRecipe(q))) || !pickRecipe(r))) continue; const F = G.B.getF(r.id); (F[list] || []).forEach((s, i) => { const k = r.id + list + i; if (free(k) && (!flt || flt(s, r)) && inMap(s.tx, s.tz) && M().reach[idx(s.tx, s.tz)]) L.push([near(d, r) + Math.random() * 6 - (work ? (r.pri || 0) * 70 + (d.room === r.id ? 200 : 0) : 0), r, s, k]); }); } if (!L.length) return null; L.sort((a, b) => a[0] - b[0]); return L[0]; }
function toSpot(d, sp, task) { d.task = { ...task, r: sp[1], s: sp[2] }; hold(d, sp[3]); if (!goTo(d, sp[2].tx, sp[2].tz, sp[2].x, sp[2].z)) { stop(d); return false; } return true; }
const camp = d => { const a = d.id * 2.4, r = 1.7 + (d.id % 3) * .35; return { x: 61 + Math.sin(a) * r, z: 119 + Math.cos(a) * r, r: a + Math.PI }; };
function toCamp(d, task) { const c = camp(d); d.task = { ...task, s: c }; if (!goTo(d, Math.floor(c.x / TS), Math.floor(c.z / TS), c.x, c.z)) { stop(d); return false; } return true; }

// un filón madre descansa cuando ya no cabe más de lo suyo (salvo que falte piedra)
const llena = o => S().res[ORES[o].id] >= G.cap(ORES[o].id) && S().res.piedra > 60;
function chooseDig(d, help) {
  const m = M(), [x, z] = tileOf(d); let best = null, bs = 1e9; const lle = [0, 1, 2, 3, 4, 5, 6].map(o => o && llena(o)); const rc = new Map(); for (const v of resv.values()) rc.set(v, (rc.get(v) || 0) + 1);
  for (let i = 0; i < N * N; i++) { if (m.mark[i] !== 1 || m.madre[i] && lle[m.ore[i]]) continue; const a = i % N, b = i / N | 0; let ok = 0; for (const [p, q] of D4) if (inMap(a + p, b + q) && m.reach[idx(a + p, b + q)]) { ok = 1; break; } if (!ok) continue; const c = Math.abs(a - x) + Math.abs(b - z) + (rc.get(i) || 0) * 7 + (m.madre[i] ? 25 : 0); if (c < bs) { bs = c; best = i; } }
  if (best === null) return false; const a = best % N, b = best / N | 0; let st = null, sd = 1e9; for (const [p, q] of D4) { const X = a + p, Z = b + q; if (inMap(X, Z) && m.reach[idx(X, Z)]) { const c = Math.abs(X - x) + Math.abs(Z - z) + (G.occ.has('t' + idx(X, Z)) ? 4 : 0); if (c < sd) { sd = c; st = [X, Z, p, q]; } } }
  d.task = { k: 'dig', i: best, help }; resv.set(d.id, best); hold(d, 't' + idx(st[0], st[1])); const off = .42; if (!goTo(d, st[0], st[1], (st[0] + .5) * TS - st[2] * off, (st[1] + .5) * TS - st[3] * off)) { stop(d); return false; } d.task.ry = Math.atan2(-st[2], -st[3]); return true;
}
function chooseBuild(d, help) {
  const L = []; for (const r of S().rooms) if (r.st === 'obra' || r.st === 'reforma' || r.ext && r.ext.st === 'obra') { const n = S().dw.filter(q => q.task && q.task.k === 'build' && q.task.r === r).length; L.push([near(d, r) + n * 8 - (r.pri || 0) * 60, r.st === 'lista' ? { r, ex: 1 } : { r }]); }
  for (const q of S().decor) if (!q.ok && !S().dw.some(e => e.task && e.task.dc === q)) L.push([Math.abs(q.x * 2 - d.x) + Math.abs(q.z * 2 - d.z) + 4, { dc: q }]);
  const m = M(); for (let i = 0; i < N * N; i++) if (m.mark[i] === 2) { const a = i % N, b = i / N | 0; for (const [p, q] of D4) if (inMap(a + p, b + q) && m.reach[idx(a + p, b + q)]) { if (!S().dw.some(e => e.task && e.task.br === i)) L.push([Math.abs(a * 2 - d.x) + Math.abs(b * 2 - d.z) - 10, { br: i, st: [a + p, b + q] }]); break; } }
  L.sort((a, b) => a[0] - b[0]);
  for (const [, o] of L.slice(0, 4)) { let tx, tz; if (o.r) { for (let g = 0; g < 8; g++) { const i = pick(o.ex ? o.r.ext.t : o.r.t); tx = i % N; tz = i / N | 0; if (m.reach[idx(tx, tz)] && !(m.solid && m.solid[idx(tx, tz)])) break; } } else if (o.dc) { for (const [p, q] of D4) if (inMap(o.dc.x + p, o.dc.z + q) && m.reach[idx(o.dc.x + p, o.dc.z + q)]) { tx = o.dc.x + p; tz = o.dc.z + q; break; } } else [tx, tz] = o.st; if (tx === undefined) continue; d.task = { k: 'build', ...o, help }; if (goTo(d, tx, tz)) return true; d.task = null; }
  return false;
}
const WORK = { hortelano: ['huerto'], tabernero: ['taberna'], aguador: ['cisterna'], herrero: ['fragua'], joyero: ['joyas'], escriba: ['biblioteca'], guardia: ['cuartel'], pastor: ['corral'] };
const okRec = x => { const q = S().res; if (G.free()) return true; for (const k in x.in || {}) if (q[k] < x.in[k]) return false; const o = Object.keys(x.out || {}); return !o.length || o.some(k => q[k] < G.cap(k)); };
// Qué receta toca ahora en esta sala (o nada)
export function pickRecipe(r) {
  const L = RECIPES[r.type]; if (!L) return null; const id = L.some(x => x.id === r.prod) ? r.prod : L[0].id, by = k => L.find(x => x.id === k), q = S().res; if (r.type === 'corral' && !inRoom(r).some(a => a.k !== 'tejon')) return null; if (id !== 'auto') return okRec(by(id)) ? by(id) : null; let O = [];
  if (r.type === 'taberna') { O = q.cerveza < q.guiso ? ['cerveza', 'guiso'] : ['guiso', 'cerveza']; if (q.queso >= 8 && q.guiso < q.cerveza + 10) O.unshift('estofado'); }
  if (r.type === 'fragua') { const un = S().dw.filter(e => e.role === 'guardia' && !e.armed).length; O = q.arma < un || (q.lingote > 14 && q.arma < 10) ? ['arma', 'lingote'] : ['lingote']; }
  if (r.type === 'joyas') O = q.gema >= 1 ? ['joya', 'filigrana'] : q.plata >= 12 ? ['filigrana'] : []; for (const k of O) if (okRec(by(k))) return by(k); return null;
}
G.pickRecipe = pickRecipe;
export const canWork = role => { const w = WORK[role]; if (!w) return true; return G.roomsOf(w[0]).some(r => r.on !== 0 && pickRecipe(r)); };
G.canWork = canWork;
function produce(d, r, x) {
  const s = S(), lv = G.lvl(d, d.role), R = s.runes, plus = Math.random() < lv * .05 ? 1 : 0, led = r.led; let g = null;
  cat(ROOMS[r.type].n, () => {
    for (const k in x.in) { G.add(k, -x.in[k]); led.i[k] = (led.i[k] || 0) + x.in[k]; } const out = { ...x.out };
    if (r.type === 'corral') { const c = inRoom(r).filter(a => a.k === 'cabra').length, j = inRoom(r).filter(a => a.k === 'jabali').length; const ov = inRoom(r).filter(a => a.k === 'oveja').length, ga = inRoom(r).filter(a => a.k === 'gallina').length; out.queso = Math.ceil(c / 3); if (c && Math.random() < .25 + c * .04) out.lana = 1; if (ov) out.lana = (out.lana || 0) + Math.ceil(ov / 2); if (ga && Math.random() < .3 + ga * .1) out.guiso = 1; if (j) out.seta = 1 + Math.ceil(j / 2); if (!c) delete out.queso; }
    for (const k in out) { let n = out[k] + plus; if (k === 'seta' && r.type === 'huerto' && R.abono && Math.random() < .8) n++; if (k === 'cerveza' && R.fermento) n++; if (k === 'agua') n = Math.round(n * (R.acuifero ? 1.5 : 1) * (nearType(r, T.WATER, 3) ? 2 : 1)); if (k === 'joya') n = out[k] + (R.orfebre && Math.random() < .5 ? 1 : 0); if (k === 'saber' && lv > 5) n++; if (k === 'lana') n = out[k]; G.add(k, n); led.o[k] = (led.o[k] || 0) + n; if (!g) g = [k, n]; }
  });
  if (x.fama) { s.bonus += x.fama; led.o.fama = (led.o.fama || 0) + x.fama; } if (x.animo && !s.moods.some(m => m.t === 'desfile de la guardia')) G.mood(4, 'desfile de la guardia', .8); if (d.role === 'guardia') d.lv = lv; r.dn = (r.dn || 0) + 1;
  if (g) emit('gain', d.x / TS - .5, d.z / TS - .5, g[0], g[1]);
}
G.assign = (d, r) => { const q = ROOMS[r.type].role; if (!q || d.role === 'crio') return false; if (d.role !== q) G.setRole(d, q); d.room = r.id; stop(d); emit('roles'); return true; };
G.unassign = d => { d.room = null; emit('roles'); };
function nearType(r, t, n) { const k = '_n' + t; if (r[k] !== undefined && r[k + 't'] > G.t - 30) return r[k]; let f = false; for (const i of r.t) { const X = i % N, Z = i / N | 0; for (let b = -n; b <= n && !f; b++) for (let a = -n; a <= n; a++) if (inMap(X + a, Z + b) && M().type[idx(X + a, Z + b)] === t && M().disc[idx(X + a, Z + b)]) { f = true; break; } if (f) break; } r[k] = f; r[k + 't'] = G.t; return f; } G.nearType = nearType;

export const isNight = () => { const h = (S().time % DAY) / DAY; return h > .8 || h < .14; };
// Cada enano tiene su turno de cama: la mina no se para nunca
const turno = d => { const h = (S().time % DAY) / DAY, a = (.6 + ((d.id * .618) % 1) * .34) % 1; let e = h - a; if (e < 0) e += 1; return e < .2; };
function choose(d) {
  if (d.mal > S().time && !(d.eat < 12 || d.drink < 12)) { const sp = findSpot(d, ['dormitorio'], 'beds'); if (sp ? toSpot(d, sp, { k: 'sleep', bed: 1 }) : toCamp(d, { k: 'sleep' })) return; }
  const q = S().res, tav = G.roomsOf('taberna').length;
  if (G.feast > 0 && !d.king) { const sp = findSpot(d, ['salon', 'taberna'], 'seats'); if (sp) return toSpot(d, sp, { k: 'fiesta', t: 0 }); return toCamp(d, { k: 'fiesta', t: 0 }); }
  if (d.eat < 32 && (q.guiso >= 1 || q.seta >= 1 || q.queso >= 1)) { const sp = tav && findSpot(d, ['taberna'], 'seats'); if (sp ? toSpot(d, sp, { k: 'eat', t: 0 }) : toCamp(d, { k: 'eat', t: 0 })) return; }
  if (d.drink < 32 && (q.agua >= 1 || q.cerveza >= 1)) { const beer = q.cerveza >= 1 && d.role !== 'crio' && (d.traits.includes('sediento') || q.agua < 1 || Math.random() < .45); const sp = beer && tav ? findSpot(d, ['taberna'], 'seats') : findSpot(d, ['cisterna'], 'st'); if (sp ? toSpot(d, sp, { k: 'drink', beer, t: 0 }) : toCamp(d, { k: 'drink', beer, t: 0 })) return; }
  if (d.rest < (d.role === 'crio' ? (isNight() ? 60 : 20) : turno(d) ? 55 : 14)) { const sp = findSpot(d, ['dormitorio'], 'beds'); if (sp ? toSpot(d, sp, { k: 'sleep', bed: 1 }) : toCamp(d, { k: 'sleep' })) return; }
  if (G.eligeFuera && G.eligeFuera(d)) return;
  if (d.role === 'crio') return kidChoose(d, { findSpot, toSpot, goTo, wander, night: isNight() });
  if ((d.role === 'pastor' || d.role === 'libre' && Math.random() < .5) && d.eat > 30 && d.rest > 30) { const h = huntable(d); if (h) return startHunt(d, h[0], h[1]); }
  if (d.mood < 22 && Math.random() < .5) return void (d.task = { k: 'enfado', t: 9 });
  const w = WORK[d.role];
  if (d.role === 'minero') { if (chooseDig(d, 0) || chooseBuild(d, 1)) return; } else if (d.role === 'cantero') { if (chooseBuild(d, 0) || chooseDig(d, 1)) return; }
  else if (d.role === 'bardo') { const sp = findSpot(d, ['taberna', 'salon'], 'seats'); if (sp && Math.random() < .8) return toSpot(d, sp, { k: 'cantar', t: 14 + Math.random() * 14 }); }
  else if (d.role === 'guardia' && !d.armed && q.arma >= 1) { cat('Ejército', () => G.add('arma', -1)); d.armed = 1; }
  if (w) { if (d.role === 'guardia' && Math.random() < .5) { const sp = findSpot(d, ['trono'], 'posts'); if (sp) return toSpot(d, sp, { k: 'posta', t: 40 }); if (Math.random() < .5) { const g = [30, 33][d.id % 2]; d.task = { k: 'posta', t: 30, s: { r: 0 } }; if (goTo(d, g, 62, (g + .5) * TS + (g < 31 ? -.6 : .6), 125.4)) return; } } if (canWork(d.role)) { const sp = findSpot(d, [w[0]], 'st', null, 1); if (sp) return toSpot(d, sp, { k: 'prod', t: 0 }); } if (d.role !== 'guardia' && Math.random() < .75 && (chooseDig(d, 1) || chooseBuild(d, 1))) return; }
  if ((d.role === 'libre' || d.role === 'lenador') && (chooseBuild(d, 1) || chooseDig(d, 1))) return;
  // ocio
  const r = Math.random(); if (r < .3) { const sp = findSpot(d, ['taberna', 'salon', 'santuario'], 'seats'); if (sp) return toSpot(d, sp, { k: 'ocio', t: 8 + Math.random() * 10 }); }
  if (r < .55) { const o = S().dw.filter(e => e !== d && (!e.task || e.task.k === 'pasea' || e.task.k === 'ocio') && Math.hypot(e.x - d.x, e.z - d.z) < 9); if (o.length) { const e = pick(o), a = Math.atan2(e.x - d.x, e.z - d.z); d.task = { k: 'charla', t: 6 + Math.random() * 4 }; d.ry = a; if (Math.hypot(e.x - d.x, e.z - d.z) < 3.2) { stop(e); e.task = { k: 'charla', t: 6 }; e.ry = a + Math.PI; } G.say(d, (G.chisme ? G.chisme(d) : pick(SAY.charla)), 3.6); return; } }
  wander(d);
}
function wander(d) { const rs = S().rooms.filter(ready); let tx, tz; if (rs.length && Math.random() < .75) { const i = pick(pick(rs).t); tx = i % N; tz = i / N | 0; } else { tx = 29 + Math.floor(Math.random() * 6); tz = 57 + Math.floor(Math.random() * 5); } d.task = { k: 'pasea', t: 3 + Math.random() * 5 }; if (!(M().solid && M().solid[idx(tx, tz)]) && M().reach[idx(tx, tz)] && goTo(d, tx, tz)) return; d.task = { k: 'pasea', t: 2 }; }

function speedOf(d) { let v = d.run ? (d.role === 'crio' ? 3.1 : 4.2) : d.role === 'crio' ? 1.9 : 2.75; if (d.mood < 30) v *= .85; if (G.rally > 0) v *= 1.3; const [x, z] = tileOf(d), r = M().room[idx(x, z)]; if (r >= 0) v *= 1.1; return v; }
export function workSpeed(d, role, help) { let v = (.95 + .12 * G.lvl(d, role)) * JORNADA[S().jor].w; for (const t of d.traits) { const q = TRAITS[t]; if (q.work) v *= q.work; if (q.dig && role === 'minero') v *= q.dig; if (q.craft && ['cantero', 'herrero', 'joyero'].includes(role)) v *= q.craft; } v *= clamp(.6 + d.mood / 125, .6, 1.4); if (help) v *= .6; if (G.rally > 0 && Math.hypot(d.x - G.K.x, d.z - G.K.z) < 34) v *= 1.45; if (G.free()) v *= 4; return v; }
const xp = (d, r, n) => { const a = G.lvl(d, r); d.sk[r] = (d.sk[r] || 0) + n; const b = G.lvl(d, r); if (b > a && b % 2 === 1) { G.say(d, `¡Ya soy ${rn({ role: r, look: d.look }).toLowerCase()} de nivel ${b}!`, 4); } };

export function move(d, dt) {
  const p = d.path[d.pi]; if (!p) { d.path = null; return true; } const dx = p[0] - d.x, dz = p[1] - d.z, l = Math.hypot(dx, dz), v = speedOf(d) * dt; if (l > .01) { let a = Math.atan2(dx, dz) - d.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); d.ry += a * Math.min(1, dt * 11); } d.ph += v * 3.6; d.an = 'walk';
  if (d.z > W || d.y && !d.king) d.y = gy(d.x, d.z);
  if (l <= v) { d.x = p[0]; d.z = p[1]; d.pi++; if (d.pi >= d.path.length) { d.path = null; if (d.out) { const o = d.out; d.out = null; if (!goTo(d, o.tx, o.tz, o.fx, o.fz)) stop(d); return false; } return true; } } else { d.x += dx / l * v; d.z += dz / l * v; }
  return false;
}
const face = (d, r, dt) => { let a = r - d.ry; a = Math.atan2(Math.sin(a), Math.cos(a)); d.ry += a * Math.min(1, dt * 9); };
function tick(d, dt) {
  if (d.task && d.task.k === 'caravana') { d.wait = 0; return void G.faena(d, d.task, dt); }
  const k = 100 / DAY; let em = 1, sm = 1; for (const t of d.traits) { if (TRAITS[t].eat) em *= TRAITS[t].eat; if (TRAITS[t].sleep) sm *= TRAITS[t].sleep; } const hard = S().mode === 'testarudo' ? 1.2 : S().mode === 'comodo' ? .75 : S().mode === 'libre' ? .3 : 1;
  if (d.role === 'crio') { em *= .5; sm *= 1.2; }
  d.eat = Math.max(0, d.eat - dt * k * .72 * em * hard); d.drink = Math.max(0, d.drink - dt * k * .8 * hard); if (!(d.task && d.task.k === 'sleep')) d.rest = Math.max(0, d.rest - dt * k * .5 * sm * JORNADA[S().jor].r);
  d.mt = (d.mt || 0) - dt; if (d.mt <= 0) { d.mt = 2; d.buffs = d.buffs.filter(b => b.u > S().time); d.mood = d.mood || 0; const m = clamp(moodParts(d).reduce((a, b) => a + b[1], 0), 0, 100); d.mood += clamp(m - d.mood, -2.2, 2.2); if (d.mood < 11 && S().dw.length > 5 && d.role !== 'crio') { d.low = (d.low || 0) + 2; if (d.low > 70) return leave(d); } else d.low = 0; if (Math.random() < .035) chatter(d); }
  if (d.task && d.task.k === 'atrapa') return hunt(d, d.task, dt, move, goTo);
  if (d.task && G.esFaena && G.esFaena(d.task.k)) return void G.faena(d, d.task, dt);
  if (d.path) { if (!move(d, dt)) return; d.an = 'idle'; if (d.task && d.task.k !== 'leave') { /* ha llegado */ } }
  if (d.wait > 0) { d.wait -= dt; d.an = 'idle'; return; } const t = d.task; if (!t) { choose(d); return; } const q = S().res;
  if ((t.k === 'dig' || t.k === 'build' || t.k === 'prod' || t.k === 'posta') && ((d.eat < 12 && (q.guiso >= 1 || q.seta >= 1 || q.queso >= 1)) || (d.drink < 12 && (q.agua >= 1 || q.cerveza >= 1)) || d.rest < 5)) return stop(d);
  if (t.s) face(d, t.s.r, dt);
  switch (t.k) {
    case 'dig': { const m = M(), i = t.i; if (m.mark[i] !== 1 || m.type[i] !== T.ROCK && m.disc[i]) return stop(d); face(d, t.ry, dt); d.an = 'pico'; const pw = workSpeed(d, 'minero', t.help) * (S().runes.puntas ? 1.35 : 1) * dt; m.prog[i] += pw; xp(d, 'minero', dt * .16); d.ht = (d.ht || 0) + dt; if (d.ht > 1.6) { d.ht = 0; const a = t.ry; emit('hit', d.x + Math.sin(a) * .75, .95, d.z + Math.cos(a) * .75, m.ore[i]); } const need = m.madre[i] ? 6 : [0, 3.6, 5.6, 8][m.hard[i]] * (m.ore[i] ? 1.2 : 1); if (m.prog[i] >= need) { if (m.madre[i]) { m.prog[i] = 0; if (m.ore[i] === 6 && !S().runes.lunaplata) return stop(d); cat('Minas', () => { G.add(ORES[m.ore[i]].id, 1); if (Math.random() < .6) G.add('piedra', 1); }); if (llena(m.ore[i])) return stop(d); emit('gain', i % N, i / N | 0, ORES[m.ore[i]].id, 1); } else { digTile(i, d); stop(d); d.wait = .05; if (Math.random() < .06) chatter(d); } } break; }
    case 'build': { d.an = 'martillo'; const pw = workSpeed(d, 'cantero', t.help) * (S().runes.andamios ? 1.4 : 1) * dt; xp(d, 'cantero', dt * .16); d.ht = (d.ht || 0) + dt; if (d.ht > 1.2) { d.ht = 0; emit('hit', d.x + Math.sin(d.ry) * .6, .8, d.z + Math.cos(d.ry) * .6, -1); }
      if (t.ex) { const e = t.r.ext; if (!e || e.st !== 'obra' || !S().rooms.includes(t.r)) return stop(d); e.w += pw; t.t = (t.t || 0) + dt; if (e.w >= e.wt) { addTiles(t.r, e.t); emit('room', t.r, 0, 1); G.logit(`Ampliada: ${t.r.name}.`); stop(d); } else if (t.t > 7) stop(d); break; }
      if (t.r) { if (t.r.st !== 'obra' && t.r.st !== 'reforma') return stop(d); t.r.w += pw; if (d.traits.includes('perfecto')) t.r.fine = Math.min(1, (t.r.fine || 0) + dt * .01); if (t.r.w >= t.r.wt) { const fresh = t.r.st === 'obra'; t.r.st = 'lista'; G.B.roomTiles(t.r); G.splendor(); emit('room', t.r, fresh); if (fresh) G.logit(`Terminada: ${t.r.name}.`); stop(d); } else { t.t = (t.t || 0) + dt; if (t.t > 7) stop(d); } }
      else if (t.dc) { if (!S().decor.includes(t.dc)) return stop(d); face(d, Math.atan2(t.dc.x * 2 + 1 - d.x, t.dc.z * 2 + 1 - d.z), dt); t.dc.w += pw; if (t.dc.w > 3 + DECOR[t.dc.k].s * .25) { t.dc.ok = 1; const r = M().room[idx(t.dc.x, t.dc.z)]; if (r >= 0) G.B.room(r); G.B.propsDirty = true; emit('decor', t.dc); G.splendor(); stop(d); } }
      else { const i = t.br, m = M(); if (m.mark[i] !== 2) return stop(d); face(d, Math.atan2((i % N) * 2 + 1 - d.x, (i / N | 0) * 2 + 1 - d.z), dt); m.prog[i] += pw; if (m.prog[i] > 3.5) { m.prog[i] = 0; m.mark[i] = 0; m.type[i] = T.BRIDGE; computeReach(m); G.nstat('bridge'); G.B.tile(i); G.B.marks(); rePath(); reveal(m, i % N, i / N | 0, 3).tiles.forEach(j => G.B.tile(j)); stop(d); if (!m.mark.includes(2)) { G.logit('El puente está tendido. Nadie quiere ser el primero.'); G.splendor(); emit('bridge', i); } } } break; }
    case 'prod': { const w = WORK[d.role], r = t.r; if (!w || !ready(r) || r.type !== w[0] || r.on === 0 || (r.max !== undefined && r.max !== null && workersIn(r) > r.max)) return stop(d); const x = pickRecipe(r); if (!x) return stop(d); d.an = t.s.an || 'idle'; let v = workSpeed(d, d.role) * dt; if (d.role === 'herrero' && nearType(r, T.LAVA, 4)) v *= 1.6; v *= 1 + stars(r) * .04; t.t += v; t.x = x.id; xp(d, d.role, dt * .16); if (t.s.chispa) { d.ht = (d.ht || 0) + dt; if (d.ht > 1.2) { d.ht = 0; emit('hit', d.x + Math.sin(d.ry) * .6, .95, d.z + Math.cos(d.ry) * .6, -2); } } if (t.t >= x.t) { t.t = 0; produce(d, r, x); t.n = (t.n || 0) + 1; if (t.n > 6) stop(d); } break; }
    case 'clase': d.an = 'leer'; t.t -= dt; if (t.t < 0) { buff(d, 'clase', 'hoy no hubo deberes', 5, DAY); stop(d); } break;
    case 'jugar': d.an = Math.sin(d.id + t.t * 2) > 0 ? 'baile' : 'hablar'; t.t -= dt; if (t.t < 0) { buff(d, 'juego', 'ha jugado hasta cansarse', 8, DAY); d.eat -= 2; stop(d); } break;
    case 'eat': { d.an = 'comer'; if (!t.s.com) d.an = 'comer'; t.t += dt; if (t.t > 5.5) { if (!cat('Comida de los enanos', () => { if (q.queso >= 1 && (q.guiso < 1 || Math.random() < .3)) { G.add('queso', -1); d.food = 'queso'; } else if (q.guiso >= 1) { G.add('guiso', -1); d.food = 'guiso'; } else if (q.seta >= 1) { G.add('seta', -1); d.food = 'seta'; } else return 0; return 1; })) return stop(d); d.eat = 100; if (t.r && q.cerveza >= 1 && d.role !== 'crio') { cat('Bebida', () => G.add('cerveza', -1)); d.drink = 100; d.beer = S().time; } stop(d); } break; }
    case 'drink': { d.an = t.r && t.r.type === 'taberna' ? 'comer' : 'idle'; if (d.an === 'idle') { d.an = 'agachar'; } t.t += dt; if (t.t > 2.6) { if (t.beer && q.cerveza >= 1) { cat('Bebida', () => G.add('cerveza', -1)); d.beer = S().time; } else if (q.agua >= 1) cat('Bebida', () => G.add('agua', -1)); else return stop(d); d.drink = 100; stop(d); } break; }
    case 'sleep': { d.an = 'dormir'; d.y = t.bed ? 0 : -.5; d.rest += dt * (t.bed ? 4.4 : 2.7) * (d.traits.includes('madrugador') ? 1.4 : 1); d.zz = (d.zz || 0) + dt; if (d.mal > S().time && (d.eat < 9 && q.seta + q.guiso + q.queso >= 1 || d.drink < 9 && q.agua + q.cerveza >= 1)) return stop(d); if (d.rest >= 100 && !(d.mal > S().time)) { d.rest = 100; d.bedQ = t.bed ? 1 + stars(t.r) : 0; stop(d); } break; }
    case 'cantar': { d.an = 'cantar'; t.t -= dt; xp(d, 'bardo', dt * .16); d.ht = (d.ht || 0) + dt; if (d.ht > 4) { d.ht = 0; emit('nota', d.x, 1.6, d.z); for (const e of S().dw) if (Math.hypot(e.x - d.x, e.z - d.z) < 16) buff(e, 'song', 'una canción pegadiza', 4 + G.lvl(d, 'bardo') * .6, DAY * .6); } if (t.t < 0) stop(d); break; }
    case 'fiesta': { d.an = t.s && t.s.com && !(d.id % 3) ? 'comer' : 'baile'; if (!(G.feast > 0)) stop(d); break; }
    case 'posta': d.an = 'firme'; xp(d, 'guardia', dt * .05); t.t -= dt; if (t.t < 0) stop(d); break;
    case 'ocio': d.an = t.s.rezo ? 'rezo' : t.s.baile ? 'idle' : 'sentado'; t.t -= dt; if (t.s.rezo && t.t < 1) buff(d, 'rezo', 'paz de los ancestros', 5, DAY); if (t.t < 0) stop(d); break;
    case 'charla': d.an = 'hablar'; t.t -= dt; if (t.t < 0) { buff(d, 'charla', 'buena charla', 2, DAY * .4); stop(d); } break;
    case 'enfado': d.an = 'enfado'; t.t -= dt; if (t.t < 0) stop(d); break;
    case 'oye': d.an = 'idle'; t.t -= dt; if (t.t < 0) stop(d); break;
    case 'leave': S().dw.splice(S().dw.indexOf(d), 1); break;
    default: d.an = 'idle'; t.t -= dt; if (t.t < 0) stop(d);
  }
}
export const buff = (d, id, t, v, dur) => { d.buffs = d.buffs.filter(b => b.id !== id); d.buffs.push({ id, t, v, u: S().time + dur }); };
function leave(d) { stop(d); d.low = 0; G.say(d, 'Me voy a Barbahúmeda. Al menos allí gotea para todos.', 5); G.logit(`${d.name} ha hecho el petate y se ha marchado, dando un portazo a una cueva sin puerta.`); emit('warn', `${d.name} se marcha del reino`); d.task = { k: 'leave' }; const [x, z] = tileOf(d), p = findPath(M(), x, z, 31, 63) || []; d.path = [...p.map(i => [(i % N + .5) * TS, ((i / N | 0) + .5) * TS]), [62, W + 40]]; d.pi = 0; d.out = null; }

// ---------- Ánimo ----------
export function moodParts(d) {
  const s = S(), L = [['Enano estándar', 43]], q = s.res, has = t => G.roomsOf(t).length;
  if (d.eat < 8) L.push(['muere de hambre', -35]); else if (d.eat < 25) L.push(['tiene hambre', -14]); if (d.drink < 8) L.push(['muere de sed', -35]); else if (d.drink < 25) L.push(['tiene sed', -14]); if (d.rest < 14) L.push(['está agotado', -12]);
  if (d.food === 'queso') L.push(['queso de casa', 9]); else if (d.food === 'guiso') L.push(['guiso caliente', 7]); else L.push(['setas crudas, otra vez', s.day > 2 ? -5 : 0]); const b = d.beer && s.time - d.beer < DAY * 1.2, sed = d.traits.includes('sediento'); if (b) L.push(['cerveza reciente', sed ? 14 : 6]); else if (sed) L.push(['ni gota de cerveza', -12]);
  if (d.bedQ) L.push([d.bedQ > 3 ? 'duerme como un rey' : 'tiene cama', 4 + d.bedQ * 1.6]); else if (s.day > 2) L.push(['duerme en el suelo', -9]); if (!has('taberna') && s.day > 3) L.push(['no hay taberna', -7]); if (has('salon')) L.push(['hay gran salón', 4]);
  L.push(['esplendor del reino', Math.min(18, Math.sqrt(s.spl) * .42)]);
  if (d.role === 'crio') { L.push(['es un crío: todo es nuevo', 16]); return L.filter(l => Math.abs(l[1]) >= .5).concat(d.buffs.map(b => [b.t, b.v])); }
  if (d.par) { const p = whoIs(d.par); if (p) L.push([`${p.look.f ? 'casado' : 'casado'} con ${p.name.split(' ')[0]}`.replace('casado', d.look.f ? 'casada' : 'casado'), 5]); const k = kidsOf(d).length; if (k) L.push([k > 1 ? 'orgullo de sus críos' : 'orgullo de su crío', Math.min(8, 3 + k * 1.5)]); } const ex = s.mode === 'libre' ? 0 : Math.min(15, Math.max(0, s.day - 5) * .8) * (s.mode === 'comodo' ? .4 : 1); if (ex >= .5) L.push(['se acostumbra a lo bueno', -ex]); const jo = JORNADA[s.jor]; if (jo.m) L.push([jo.m > 0 ? 'jornada tranquila' : 'jornada a destajo', jo.m]); if (d.mal > s.time) L.push([d.mq === 'fiebre' ? 'tiene fiebre' : 'está herido', -8]); const tx = TAXES[s.tax]; if (tx.m) L.push([tx.m > 0 ? 'no hay diezmo' : 'el diezmo', tx.m]);
  if (s.dw.length > 9) L.push(['demasiadas barbas en el pasillo', -Math.min(17, (s.dw.length - 9) * .6)]); if (has('santuario')) L.push(['los ancestros velan', 4]);
  for (const t of d.traits) { if (TRAITS[t].mood) L.push(['es así', TRAITS[t].mood]); if (t === 'codicioso') L.push([q.oro > 40 ? 'ver oro le calma' : 'poco oro a la vista', q.oro > 40 ? Math.min(12, q.oro / 14) : -4]); if (t === 'supersticioso') L.push(has('santuario') ? ['santuario cerca', 10] : ['sin santuario', s.day > 3 ? -6 : 0]); if (t === 'nostalgico') L.push(s.spl > 400 ? ['ya ni recuerda la mina vieja', 6] : ['echa de menos la mina vieja', -6]); if (t === 'vanidoso') { const n = s.decor.filter(e => ['ancestro', 'rey', 'coloso'].includes(e.k)).length; L.push([n ? 'estatuas que admirar' : 'faltan estatuas', n ? Math.min(12, 3 + n * 2) : -4]); } }
  if (s.dw.some(e => e.traits.includes('cantarin'))) L.push(['alguien canturrea', 2]); if (d.chg && s.time - d.chg < DAY * .7 && d.traits.includes('tozudo')) L.push(['le han cambiado de oficio', -9]);
  for (const m of s.moods) L.push([m.t, m.v]); for (const m of d.buffs) L.push([m.t, m.v]); if (s.mode === 'comodo' || s.mode === 'libre') L.push(['buen talante', 6]); return L.filter(l => Math.abs(l[1]) >= .5);
}
G.avgMood = () => S().dw.length ? S().dw.reduce((a, d) => a + d.mood, 0) / S().dw.length : 50;
G.mood = (v, t, days = 2) => { S().moods.push({ v, t, u: S().time + days * DAY }); };
G.bonus = n => { S().bonus = Math.max(-50, S().bonus + n); G.splendor(); };
G.pet = () => { S().stat.tejon = 1; const r = G.freeCorral(); const a = spawn('tejon', { st: 'casa', x: 64, z: 121 }); if (r) G.putAnimal(a, r); };
G.gift = () => { const d = G.newDwarf(); d.x = 62; d.z = W + 26; S().dw.push(d); emit('pop'); return d.name; };
G.say = (d, t, s = 3.5) => { d.say = { t, u: performance.now() + s * 1000 }; };
function chatter(d) { if (d.task && ['sleep', 'herido', 'perdido'].includes(d.task.k)) return; if (d.mal > S().time) return G.say(d, pick(d.mq === 'fiebre' ? SAY.fiebre : SAY.herido)); const L = []; if (d.eat < 25) L.push(...SAY.hambre); if (d.drink < 25) L.push(...SAY.sed); if (d.rest < 18) L.push(...SAY.sueno); if (!L.length) { if (d.mood > 72) L.push(...SAY.feliz); if (d.role === 'crio') return G.say(d, pick(SAY.crio)); if (d.mood < 38) L.push(...SAY.triste, ...SAY.triste); L.push(...SAY[d.role]); for (const t of d.traits) if (SAY[t]) L.push(...SAY[t]); } G.say(d, pick(L)); }
G.chatter = chatter;
G.setRole = (d, r) => { if (d.role === r || d.role === 'crio') return; d.room = null; if (d.role === 'guardia' && d.armed) { G.add('arma', 1, 0); d.armed = 0; } d.role = r; d.chg = S().time; stop(d); if (d.traits.includes('tozudo')) G.say(d, '¿Otra vez? ¡Que yo ya tenía un oficio!', 4); emit('roles'); };
G.shiftRole = (r, n) => { if (n > 0) { const c = S().dw.filter(d => d.role === 'libre').sort((a, b) => (b.sk[r] || 0) - (a.sk[r] || 0))[0]; if (!c) return false; G.setRole(c, r); } else { const c = S().dw.filter(d => d.role === r).sort((a, b) => (a.sk[r] || 0) - (b.sk[r] || 0))[0]; if (!c) return false; G.setRole(c, 'libre'); } return true; };
G.praise = d => { if (d.pr && S().time - d.pr < DAY * .5) { G.say(d, 'Majestad, ya me ha elogiado hoy. Me voy a poner tonto.', 4); return; } d.pr = S().time; buff(d, 'elogio', 'el rey le ha elogiado', 9, DAY * 1.2); G.say(d, pick(SAY.elogio), 4); };
G.startFeast = () => { const n = S().dw.length; if (G.feast > 0 || S().time < S().feastT) return 'Aún se recogen los platos del último'; if (!G.roomsOf('salon').length && !G.roomsOf('taberna').length) return 'Hace falta taberna o gran salón'; if (!cat('Banquetes', () => G.pay({ guiso: n, cerveza: n }))) return `Hacen falta ${n} guisos y ${n} cervezas`; G.feast = 26; S().feastT = S().time + DAY * 2; for (const d of S().dw) { if (!(d.task && d.task.k === 'leave')) stop(d); d.eat = 100; d.drink = 100; d.beer = S().time; } G.mood(12, 'gran banquete', 2.5); G.bonus(6); G.logit('¡Banquete! Se rompen tres taburetes y un récord.'); emit('feast'); return null; };
G.arenga = () => { if (G.rally > 0 || (G.rallyCd || 0) > 0) return false; { const c = G.rel && G.rel('cuerno') ? 2 : 1; G.rally = 25 * c; G.rallyCd = 45 + 25 * c; } for (const d of S().dw) if (Math.hypot(d.x - G.K.x, d.z - G.K.z) < 18 && Math.random() < .5) G.say(d, pick(SAY.arenga), 3); emit('arenga'); return true; };

// ---------- Esplendor ----------
export const TIER = r => { const s = r.style; return FLOORS[s.floor].t + WALLS[s.wall].t + PILLARS[s.pillar].t * .8 + LIGHTS[s.light].t * .6 + TRIMS[s.trim].t * .7; };
export const roomValue = r => { if (!ready(r)) return 0; const a = area(r); let v = Math.pow(a, .85) * (.45 + TIER(r) * .17) * [1, 1.55, 2.4][r.h - 1] * ROOMS[r.type].k; if (r.st === 'reforma') v *= .7; v *= 1 + (r.fine || 0) * .12; let dc = 0; const kinds = new Set(); for (const d of S().decor) if (d.ok && M().room[idx(d.x, d.z)] === r.id) { dc += DECOR[d.k].s * (kinds.has(d.k) ? .55 : 1); kinds.add(d.k); } let view = 0; if (hasVoid(r)) view = v * .15; return v + dc + view; };
function hasVoid(r) { return nearType(r, T.ABYSS, 1) || nearType(r, T.WATER, 1) || nearType(r, T.LAVA, 1); }
export const stars = r => { if (!ready(r)) return 0; const dc = S().decor.filter(d => d.ok && M().room[idx(d.x, d.z)] === r.id).reduce((a, d) => a + DECOR[d.k].s, 0); const q = TIER(r) * .27 + (r.h - 1) * 1.05 + Math.min(1.3, dc / area(r) * 1.4) + (area(r) >= 40 ? .5 : 0) + (hasVoid(r) ? .4 : 0); return clamp(Math.floor(q + .5), 0, 5); };
export const STARW = ['Cueva con pretensiones', 'Decente', 'Digna de visita', 'Digna de canción', 'Digna de envidia', 'Digna de leyenda'];
G.splParts = () => { const s = S(), q = s.res, P = []; P.push(['Salas', s.rooms.reduce((a, r) => a + roomValue(r), 0)]); P.push(['Adornos en túneles', s.decor.reduce((a, d) => a + (d.ok && M().room[idx(d.x, d.z)] < 0 ? DECOR[d.k].s * .8 : 0), 0)]); P.push(['Tesoro', Math.sqrt(q.oro * 2 + q.plata + q.gema * 5 + q.luna * 14) * (G.free() ? 0 : 1.7) + (G.free() ? 0 : q.joya * 4)]); const gd = s.dw.filter(d => d.role === 'guardia'); P.push(['Ejército', gd.reduce((a, d) => a + (d.armed ? 5 + G.lvl(d, 'guardia') * 2.2 : 1), 0) * (s.runes.acero ? 1.6 : 1)]); P.push(['Habitantes', s.dw.length * 2]); P.push(['Corral', s.an.filter(a => a.st === 'corral').length * 1.5]); P.push(['Puerta', GATES[s.gate].s]); P.push(['Puentes', Math.min(80, (s.stat.bridge || 0) * 2)]); if (s.pb) P.push(['Amistad del valle', Object.values(s.pb).reduce((a, p) => a + Math.max(0, p.t - 20) * .6, 0)]); P.push(['Fama', s.bonus]); return P; };
G.splendor = () => { const s = S(); s.spl = Math.max(0, Math.round(G.splParts().reduce((a, b) => a + b[1], 0))); return s.spl; };
G.beds = () => G.roomsOf('dormitorio').reduce((a, r) => a + G.B.getF(r.id).beds.length, 0);

// ---------- Tiempo ----------
let acc = 0, sec = 0;
G.update = real => { const s = S(); if (!s || G.speed === 0 || G.busy) return; acc = Math.min(acc + real * G.speed, .6); while (acc >= .05) { acc -= .05; step(.05); } };
function step(dt) {
  const s = S(); G.t += dt; s.time += dt; if (G.rally > 0) G.rally -= dt; if (G.rallyCd > 0) G.rallyCd -= dt; if (G.feast > 0) { G.feast -= dt; if (G.feast <= 0) for (const d of s.dw) if (d.task && d.task.k === 'fiesta') stop(d); }
  for (const d of [...s.dw]) tick(d, dt); animalsTick(dt); G.hTick && G.hTick(dt); if (!G.walking) kingAI(dt); const day = Math.floor(s.time / DAY) + 1; if (day !== s.day) { s.day = day; dawn(); } sec += dt; if (sec > 1) { sec = 0; everySec(); }
}
function everySec() {
  const s = S(); s.moods = s.moods.filter(m => m.u > s.time); G.splendor(); const ci = G.roomsOf('cisterna').length; if (ci && Math.random() < .25 * ci) cat('Goteo de la cisterna', () => G.add('agua', 1, 0)); escapes(); G.hSeg && G.hSeg();
  if (s.dw.some(d => d.role === 'minero') && !M().mark.includes(1)) { G.idleM = (G.idleM || 0) + 1; if (G.idleM === 45) emit('toast', 'Los mineros no tienen qué picar. Marca roca o vetas con Excavar.'); if (G.idleM > 260) G.idleM = 0; } else G.idleM = 0;
  const Q = QUESTS[s.quest]; if (Q) { const [a, b] = Q.f(G); if (a >= b) { s.quest++; if (G.enCajas) G.enCajas('Encargos', () => { for (const k in Q.r) G.add(k, Q.r[k], 0); }); G.logit(`Encargo cumplido: ${Q.n}.`); emit('quest', Q); } }
  const R = RIVALS[s.beaten]; if (R) { if (s.spl >= R.s) { s.beaten++; s.letters[R.n] = 2; if (G.enCajas) G.enCajas('Rivales envidiosos', () => G.add('oro', 10 + s.beaten * 12, 0)); G.logit(`Superado en esplendor: ${R.n}. ${R.r} manda oro y rabia.`); emit('letter', R, 'b', 10 + s.beaten * 12); } else if (s.spl >= R.s * .45 && !s.letters[R.n]) { s.letters[R.n] = 1; emit('letter', R, 'a'); } }
  if (s.time > s.evT && !G.busy) { const has = G.roomsOf('trono').length; s.evT = s.time + DAY * (has ? 1.5 : 2.1) * (.8 + Math.random() * .5); const e = G.audiencia(); if (e) { const A = s.dw.filter(d => d.role !== 'crio'); if (A.length) emit('event', e, pick(A).name); } }
}
export const TR = { queso: 2.2, lana: 2.6, seta: 1, agua: .5, guiso: 1.4, cerveza: 1.6, piedra: .25, carbon: 1, hierro: 1.4, lingote: 2.6, plata: 3, gema: 7, arma: 6, joya: 17, madera: 1.1, remedio: 5 };
const f13 = () => .8 + Math.random() * .5;
G.mkTrader = (n, d) => { const ks = Object.keys(TR).sort(() => Math.random() - .5), sell = ks.filter(k => !['joya', 'arma', 'piedra'].includes(k)).slice(0, 5).map(k => ({ k, p: Math.max(1, Math.round(TR[k] * 5 * 1.35 * f13())), n: k === 'remedio' || k === 'gema' ? 1 : 2 + Math.floor(Math.random() * 3) })), buy = ['joya', 'arma', 'cerveza', 'queso', 'lana', 'piedra', 'lingote', 'plata', 'carbon', 'madera'].sort(() => Math.random() - .5).filter(k => !sell.some(q => q.k === k)).slice(0, 5).map(k => { const u = k === 'joya' || k === 'arma' ? 1 : k === 'piedra' ? 20 : 5; return { k, u, p: Math.max(1, Math.round(TR[k] * u * .9 * f13())), n: 2 + Math.floor(Math.random() * 4) }; }); return { n, d, sell, buy }; };
G.trade = (t, side, o) => cat('Mercaderes', () => { if (o.n <= 0) return false; if (side === 'sell') { if (!G.pay({ oro: o.p })) return false; G.add(o.k, 5, 0); } else { if (!G.pay({ [o.k]: o.u })) return false; G.add('oro', o.p, 0); } o.n--; return true; });
// Cierre del día: diezmo, soldadas, mantenimiento y libro
function books() {
  const s = S(), A = s.dw.filter(d => d.role !== 'crio'); if (!G.free()) {
    const g = TAXES[s.tax].g * A.length; if (g) cat('Diezmo', () => G.add('oro', Math.round(g * 10) / 10, 0)); for (const r in PAY) { const L = A.filter(d => d.role === r); if (!L.length) continue; const c = Math.round(L.length * PAY[r] * 10) / 10; if (s.res.oro >= c) cat('Soldadas: ' + ROLES[r].n.toLowerCase() + (r === 'pastor' ? 'es' : 's'), () => G.add('oro', -c)); else for (const d of L) buff(d, 'paga', 'no ha cobrado la soldada', -9, DAY * 1.5); }
    const up = Math.floor(s.rooms.reduce((a, r) => a + (ready(r) ? area(r) : 0), 0) * .02); const uq = Math.min(up, Math.floor(Math.max(0, s.res.piedra - 20))); if (uq) cat('Mantenimiento de salas', () => G.add('piedra', -uq));
    for (const r of G.roomsOf('mercado')) if (r.auto !== 0 && r.on !== 0) for (const k of ['seta', 'agua', 'guiso', 'cerveza', 'queso', 'lana', 'carbon', 'hierro', 'lingote', 'piedra']) { const c = G.cap(k), q = Math.floor(Math.min(s.res[k] - c * .7, 24)); if (q >= 4) { const o = Math.round(q * TR[k] * .45 * 10) / 10; cat('Venta de excedentes', () => { G.add(k, -q); G.add('oro', o, 0); }); r.led.i[k] = (r.led.i[k] || 0) + q; r.led.o.oro = (r.led.o.oro || 0) + o; } }
  }
  G.closeDay(s.day - 1); for (const r of s.rooms) { r.ly = r.led; r.led = { d: s.day, i: {}, o: {} }; }
}
function dawn() {
  books(); familyDay(); animalsDay(); G.hDia && G.hDia();
  const s = S(), pop = s.dw.filter(d => d.role !== 'crio').length, target = 9 + Math.sqrt(s.spl) * 1.2 + G.count('bardo'), av = G.avgMood(), beds = G.beds(); let n = Math.round((target - pop) * .45); n = clamp(n, 0, 3 + (s.runes.heraldos ? 2 : 0)); n = Math.min(n, Math.max(0, beds + 3 - s.dw.length)); if (av < 38) n = 0; if (pop >= 110) n = 0; emit('dawn', s.day);
  if (n > 0) { const L = []; for (let i = 0; i < n; i++) L.push(G.newDwarf()); emit('arrivals', L); } else if (s.day > 2 && pop < target - 1) emit('noarr', av < 38 ? 'Nadie nuevo hoy: corre la voz de que aquí se gruñe demasiado.' : 'Unos enanos han pasado de largo: no quedaban camas.');
  if (YR(s.day).d === 1 && s.day > 1) G.logit(`Empieza el año ${YR(s.day).y} del reino. Se brinda, se canta y se rompe algo.`); if (s.day % 5 === 0) G.logit(`Día ${s.day}. ${pop} enanos, ${s.spl} de esplendor y ninguna columna suficiente.`);
}
G.accept = L => { L.forEach((d, i) => { d.x = 60 + (i % 3) * 1.6; d.z = W + 24 + i * 1.8; d.ry = Math.PI; d.wait = 0; S().dw.push(d); d.task = null; }); G.logit(L.length > 1 ? `Llegan ${L.length} enanos nuevos.` : `Llega ${L[0].name}.`); emit('pop'); };

// El rey pasea solo cuando no lo llevas tú
function kingAI(dt) { const k = G.K; if (k.path) { if (!move(k, dt)) return; k.path = null; } if (k.sit > 0) { k.sit -= dt; k.an = 'sentado'; if (k.sit <= 0) { k.y = 0; const t = G.B.throne; if (t) { k.x = t.x; k.z = t.z; } } return; } if (k.goS) { k.goS = 0; const t = G.B.throne; if (t) { k.x = t.sx; k.z = t.sz; k.y = t.y - .28; k.ry = t.r; k.sit = 30 + Math.random() * 30; return; } } k.y = 0; k.an = 'idle'; k.wait -= dt; if (k.wait > 0) return; k.wait = 4 + Math.random() * 6; const t = G.B.throne; k.id = 3; if (t && Math.random() < .55) { if (goTo(k, Math.floor(t.x / TS), Math.floor(t.z / TS), t.x, t.z)) { k.goS = 1; return; } } const o = k.task; wander(k); k.task = o; }
G.pathKing = (tx, tz) => goTo(G.K, tx, tz);
G.isReady = ready;

// ---------- Consejo: qué va mal y cómo se arregla ----------
G.advice = () => {
  const s = S(), q = s.res, L = [], n = s.dw.length, ad = s.dw.filter(d => d.role !== 'crio'), A = (lv, t, d, go) => L.push({ lv, t, d, go }), has = t => G.roomsOf(t).length, food = q.seta + q.guiso + q.queso, fdays = food / Math.max(1, n * .82), wdays = (q.agua + q.cerveza) / Math.max(1, n * 1.1);
  if (fdays < 1.5) A(3, `Comida para ${fdays < .5 ? 'medio día' : 'un día'}`, !has('huerto') ? 'Construye un huerto de setas.' : !G.count('hortelano') ? 'Nombra un hortelano.' : 'Hacen falta más hortelanos, o la receta de cosecha forzada.', has('huerto') ? 'gente' : 'salas');
  if (wdays < 1.5) A(3, 'El agua se acaba', !has('cisterna') ? 'Construye una cisterna.' : !G.count('aguador') ? 'Nombra un aguador.' : 'Pon otro aguador o graba la runa Bomba de manivela.', has('cisterna') ? 'gente' : 'salas');
  const beds = G.beds(); if (beds < n && s.day > 1) A(2, `Faltan ${n - beds} camas`, 'Construye o amplía un dormitorio. Sin camas no llegan enanos ni nacen críos.', 'salas'); if (!has('taberna') && s.day > 2) A(2, 'No hay taberna', 'Sin ella comen setas crudas junto a la hoguera. Y lo cuentan.', 'salas');
  for (const r of s.rooms) { if (r.lost && r.st === 'cava') A(2, `No hay camino hasta ${r.name}`, 'Excava un túnel o tiende un puente.', r); if (!ready(r)) continue; const w = ROOMS[r.type].role; if (w && r.on === 0) { A(1, `${r.name} está cerrada`, 'Ábrela en Gestión cuando quieras.', r); continue; } if (w && !G.count(w)) A(1, `${r.name} no tiene quien trabaje`, `Nombra ${ROLES[w].n.toLowerCase()} en Gente.`, 'gente'); else if (w && r.type !== 'cuartel' && !pickRecipe(r)) A(1, `${r.name} está parada`, r.type === 'corral' ? 'No hay animales que ordeñar: atrapa cabras fuera.' : 'Falta material o el almacén está lleno.', r); }
  if (q.piedra < 25 && !G.free()) A(2, 'Casi no queda piedra', 'Marca roca corriente con Excavar: cada casilla da unas cuantas.', 'excavar'); const full = ['piedra', 'seta', 'guiso', 'cerveza', 'hierro', 'carbon', 'oro', 'plata'].filter(k => q[k] >= G.cap(k)); if (full.length && !G.free()) A(1, `Almacén lleno: ${full.map(k => RES[k].n.toLowerCase()).join(', ')}`, full.some(k => RES[k].cap === 2) ? 'Una cámara del tesoro guarda más oro, plata y gemas.' : 'Construye o amplía un almacén, gasta, o pon un mercado que venda lo que sobra.', 'salas');
  const sad = ad.filter(d => d.mood < 28); if (sad.length) A(3, sad.length > 1 ? `${sad.length} enanos a punto de irse` : `${sad[0].name} está a punto de irse`, 'Toca para ver qué le pasa. Un elogio ayuda, y un banquete más.', sad[0]);
  const en = ad.filter(d => d.mal > s.time); if (en.length) A(2, en.length > 1 ? `${en.length} enanos en cama` : `${en[0].name} está en cama`, q.remedio >= 1 ? 'Se curan solos con los remedios que tienes.' : 'Un remedio los cura al momento. Los venden en Los Carrizos.', 'mundo');
  if (s.caj && s.caj.length > 5) A(1, `${s.caj.length} cajas sin recoger en el portón`, 'No cuentan hasta que alguien las mete dentro. Los enanos sin oficio van primero.', 'gente'); if (s.day > 4 && !s.dw.some(d => d.role === 'guardia' && d.armed) && !G.free()) A(1, 'Nadie defiende el portón', 'Los trasgos bajan a robar. Con un cuartel, armas y dos guardias se lo piensan.', 'salas');
  if (has('taberna') && q.madera < 5 && !G.count('lenador') && s.day > 3) A(0, 'No hay leñador', 'La madera sirve para armas, tablones y para vender en los pueblos.', 'gente');
  const su = s.an.filter(a => a.st === 'suelto'); if (su.length) A(2, su.length > 1 ? `${su.length} animales sueltos por los túneles` : `${su[0].name} anda suelta por los túneles`, has('corral') ? 'Manda a alguien, o ve tú con el lazo.' : 'Sin corral no hay dónde meterla.', su[0]);
  if (G.count('libre') > 2) A(1, `${G.count('libre')} enanos sin oficio`, 'Trabajan a medio gas. Dales oficio en Gente.', 'gente'); if (!M().mark.includes(1) && G.count('minero')) A(1, 'Los mineros no tienen qué picar', 'Marca vetas con Excavar. Un filón madre les da faena para siempre.', 'excavar');
  if (!G.free() && s.res.oro < 5 && s.day > 3) A(1, 'Las arcas suenan a hueco', 'Sube el diezmo, vende en el mercado o busca vetas de oro.', 'cuentas'); if (s.runes && s.res.saber >= 8) { const k = Object.keys(RUNES).find(k => !s.runes[k] && s.res.saber >= RUNES[k].c && !(RUNES[k].q && !s.runes[RUNES[k].q])); if (k) A(0, `Puedes grabar una runa: ${RUNES[k].n}`, RUNES[k].d, 'runas'); } const g = GATES[s.gate + 1]; if (g && G.can(g.c) && s.day > 3) A(0, `Puedes mejorar la puerta: ${g.n}`, `Da ${g.s - GATES[s.gate].s} de esplendor.`, 'obras');
  return L.sort((a, b) => b.lv - a.lv);
};
G.YR = YR;
