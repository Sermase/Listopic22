// Pasear en persona: el rey anda, pica, coloca, echa el lazo, manda y se sienta
import * as THREE from './lib/three.module.min.js';
import { TS, W, N, T, RH, HT, clamp, lerp, idx, inMap, emit, pick, D4 } from './util.js';
import { G, stop, layer, cat } from './sim.js';
import { walkable, computeReach, reveal } from './world.js';
import { groundH } from './render.js';
import { ORES, SAY, DECOR, ANIMALS, rn } from './data.js';
import { matGhost } from './materials.js';
import { get } from './models.js';

export const Walk = { on: false, yaw: Math.PI, pitch: .12, fp: true, jx: 0, jy: 0, run: false, keys: {}, act: 0, ctx: null, cd: 3.7, slot: 0, sw: 1, hold: false, at: null, tg: null, bob: 0 };
export const BAR = ['pico', 'roca', 'antorcha', 'lazo', 'brasero', 'columna', 'alfombra', 'ancestro', 'fuente'];
const K = () => G.K; export const bar = () => (G.S.bar && G.S.bar.length === 9 ? G.S.bar : G.S.bar = [...BAR]); export const item = () => bar()[Walk.slot]; const isDec = k => !!DECOR[k];
export function floorY(x, z) { if (z > W) return groundH(x, z) * clamp((z - W) / 10); let y = 0; for (const s of G.B.steps || []) if (Math.abs(s[0] - x) < 1 && Math.abs(s[1] - z) < 1) y = Math.max(y, s[2]); return y; }
function okAt(x, z) { if (z > W - .1) { if (z < W + 2.2) return x > 60.5 && x < 67.5; return Math.abs(x - 64) < 36 && z < 198; } return walkable(G.M, Math.floor(x / TS), Math.floor(z / TS)); }
const can = (x, z, r = .46) => okAt(x + r, z) && okAt(x - r, z) && okAt(x, z + r) && okAt(x, z - r);

// ---------- Rayo: qué hay en esa dirección ----------
const WD = [[0, -1], [-1, 0], [0, 1], [1, 0]];
export function cast(ox, oy, oz, dx, dy, dz, max) {
  let hit = null, px = Math.floor(ox / TS), pz = Math.floor(oz / TS); const M = G.M;
  for (let s = .1; s < max; s += .07) {
    const x = ox + dx * s, y = oy + dy * s, z = oz + dz * s; if (z > W) { if (y < groundH(x, z) * clamp((z - W) / 10) + .02) { hit = { k: 'suelo', out: 1, d: s, x, z }; break; } px = Math.floor(x / TS); pz = Math.floor(z / TS); continue; }
    const tx = Math.floor(x / TS), tz = Math.floor(z / TS); if (!inMap(tx, tz)) break; const i = idx(tx, tz);
    if (M.type[i] === T.ROCK || !M.disc[i]) { let fx = px - tx, fz = pz - tz; if (Math.abs(fx) + Math.abs(fz) !== 1) { fx = Math.abs(dx) > Math.abs(dz) ? -Math.sign(dx) : 0; fz = fx ? 0 : -Math.sign(dz); } hit = { k: 'roca', x: tx, z: tz, i, fx, fz, d: s, wx: x, wy: y, wz: z }; break; }
    const v = M.type[i]; if (v === T.FLOOR || v === T.BRIDGE) { if (y < .03) { hit = { k: 'suelo', x: tx, z: tz, i, d: s, wx: x, wz: z }; break; } } else if (y < -.25) { hit = { k: 'vacio', x: tx, z: tz, i, d: s, wx: x, wz: z }; break; } if (y > G.B.ceil(x, z) + .3) break; px = tx; pz = tz;
  }
  const lim = hit ? hit.d : max, thing = (o, r, h, y0) => { const ex = o[0] - ox, ez = o[1] - oz, h2 = dx * dx + dz * dz; if (h2 < 1e-4) return 0; const t = (ex * dx + ez * dz) / h2; if (t < .15 || t > lim + .5) return 0; if (Math.hypot(ox + dx * t - o[0], oz + dz * t - o[1]) > r) return 0; const y = oy + dy * t - y0; return y > -.35 && y < h ? t : 0; };
  let best = null, bt = 1e9; const see = (t, o) => { if (t && t < bt) { bt = t; best = { ...o, d: t }; } };
  for (const d of G.S.dw) see(thing([d.x, d.z], .5, 1.65, d.y || 0), { k: 'enano', o: d }); for (const a of G.S.an) see(thing([a.x, a.z], a.k === 'tejon' ? .5 : .65, a.k === 'tejon' ? .7 : 1.4, a.y || 0), { k: 'animal', o: a });
  for (const q of G.S.decor) { const w = DECOR[q.k].wall ? WD[q.r % 4] : null, cx = (q.x + .5) * TS + (w ? w[0] * .85 : 0), cz = (q.z + .5) * TS + (w ? w[1] * .85 : 0); if (q.k === 'alfombra') { if (hit && hit.k === 'suelo' && hit.x === q.x && hit.z === q.z && Walk.keys.shift) see(hit.d - .02, { k: 'adorno', o: q }); continue; } see(thing([cx, cz], w ? .42 : .62, w ? 3 : 2.3, 0), { k: 'adorno', o: q }); }
  return best || hit;
}
const dir = new THREE.Vector3(), REACH = 6.2;
export function look(cam, sx, sy) { // objetivo bajo la cruz (o bajo el dedo)
  if (sx === undefined || sx === null) dir.set(0, 0, -1).applyQuaternion(cam.quaternion); else dir.set(sx * 2 - 1, -(sy * 2 - 1), .5).unproject(cam).sub(cam.position).normalize(); const o = cam.position, back = Walk.fp ? 0 : Walk.ct || 3, h = cast(o.x, o.y, o.z, dir.x, dir.y, dir.z, REACH + back + (item() === 'lazo' ? 6 : 0)); if (!h) return null; const k = K(), tx = h.o ? h.o.k && h.k === 'adorno' ? (h.o.x + .5) * TS : h.o.x : h.out ? h.x : (h.x + .5) * TS, tz = h.o ? h.o.k && h.k === 'adorno' ? (h.o.z + .5) * TS : h.o.z : h.out ? h.z : (h.z + .5) * TS; h.r = h.wx !== undefined ? Math.hypot(h.wx - k.x, h.wz - k.z) : Math.hypot(tx - k.x, tz - k.z); h.far = h.r > (h.k === 'animal' && item() === 'lazo' ? 9 : REACH); return h;
}

Walk.look = look;
// ---------- Entrar, salir, andar ----------
Walk.enter = () => { const k = K(); Walk.on = G.walking = true; k.path = null; k.sit = 0; k.goS = 0; if (k.y) { const t = G.B.throne; if (t) { k.x = t.x; k.z = t.z; } } k.y = 0; Walk.yaw = k.ry; Walk.pitch = .1; Walk.sit = false; Walk.hold = false; Walk.sw = 1; for (let i = 0; i < 40 && !can(k.x, k.z); i++) { k.x += (Math.random() - .5) * 2; k.z += (Math.random() - .5) * 2; if (i === 39) { k.x = 61; k.z = 116; } } };
Walk.leave = () => { Walk.on = G.walking = false; Walk.hold = false; const k = K(); k.y = 0; k.an = 'idle'; k.wait = 5; k.tool = undefined; k.hide = 0; G.lasso = false; Walk.tg = null; FX.hide(); if (k.z > W - 1) { k.x = 62; k.z = W - 3; } let n = 0; for (const a of G.S.an) if (a.st === 'atado' && a.by === 'k') { const r = G.freeCorral(); if (r) { a.st = 'vuelve'; n++; if (a.z > W) { a.x = 61 + n; a.z = W - 3; } a.path = null; } else { a.st = a.z > W ? 'libre' : 'suelto'; a.esc = G.S.time; } a.to = null; } if (n) emit('toast', n > 1 ? 'Los animales atados van solos al corral. Conocen el camino.' : 'El animal atado va solo al corral. Conoce el camino.'); };
Walk.update = (dt, cam) => {
  const k = K(), ky = Walk.keys; let mx = Walk.jx, my = Walk.jy; if (ky.w || ky.arrowup) my -= 1; if (ky.s || ky.arrowdown) my += 1; if (ky.a || ky.arrowleft) mx -= 1; if (ky.d || ky.arrowright) mx += 1; const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  G.lasso = item() === 'lazo'; k.tool = { pico: 'pico', lazo: 'lazo', roca: 'bloque' }[item()] || 'martillo'; k.mood = 70; if (Walk.sw < 1) Walk.sw = Math.min(1, Walk.sw + dt * 3.1);
  if (Walk.sit) { k.an = 'sentado'; k.tool = undefined; if (l > .3) { Walk.sit = false; const t = G.B.throne; k.x = t.x; k.z = t.z; k.y = 0; } }
  else if (Walk.act > 0) { Walk.act -= dt; k.an = Walk.actAn; }
  else if (l > .12) {
    const run = Walk.run || ky.shift || l > .93 && Walk.touch, sp = (run ? 6.4 : 3.4) * Math.min(1, l * 1.1), s = Math.sin(Walk.yaw), c = Math.cos(Walk.yaw); const dx = (-my * s - mx * c) * sp * dt, dz = (-my * c + mx * s) * sp * dt; let nx = k.x + dx, nz = k.z + dz;
    const cx = Math.floor(nx / TS), cz = Math.floor(nz / TS); for (const [a, b, r] of G.B.colliders.get(cz * N + cx) || []) { const X = nx - a, Z = nz - b, d = Math.hypot(X, Z), R = r + .28; if (d < R && d > .01) { nx = a + X / d * R; nz = b + Z / d * R; } }
    if (can(nx, k.z)) k.x = nx; if (can(k.x, nz)) k.z = nz; const a = Math.atan2(dx, dz); let e = a - k.ry; e = Math.atan2(Math.sin(e), Math.cos(e)); k.ry += e * Math.min(1, dt * 12); k.ph += sp * dt * (run ? 2.9 : 3.5); k.run = run; k.an = 'walk'; const st = Math.floor(k.ph / Math.PI); if (st !== Walk.st) { Walk.st = st; emit('step', k.z > W); }
  } else { k.an = Walk.sw < 1 && !Walk.fp ? 'pico' : 'idle'; k.run = false; if (Walk.fp || Walk.sw < 1) k.ry = Walk.yaw; }
  if (!Walk.sit) k.y = lerp(k.y, floorY(k.x, k.z), Math.min(1, dt * 12));
  const cp = Math.cos(Walk.pitch), sp = Math.sin(Walk.pitch), fx = Math.sin(Walk.yaw) * cp, fz = Math.cos(Walk.yaw) * cp; k.hide = Walk.fp && !Walk.sit ? 1 : 0;
  if (Walk.fp && !Walk.sit) { const b = k.an === 'walk' ? Math.sin(k.ph * 2) * .03 : 0; cam.position.set(k.x, k.y + 1.56 + b, k.z); cam.lookAt(k.x + fx, k.y + 1.56 + b - sp, k.z + fz); }
  else {
    const hy = k.y + 1.62, D = Walk.cd, ox = -Math.cos(Walk.yaw) * .38, oz = Math.sin(Walk.yaw) * .38; let t = D; for (let s = .4; s <= D; s += .2) { const x = k.x + ox * Math.min(1, s) - fx * s, z = k.z + oz * Math.min(1, s) - fz * s, y = hy + sp * s; if (z < W) { const tx = Math.floor(x / TS), tz = Math.floor(z / TS); if (!inMap(tx, tz) || G.M.type[idx(tx, tz)] === T.ROCK || !G.M.disc[idx(tx, tz)] || y > G.B.ceil(x, z) - .2 || y < .15) { t = Math.max(.5, s - .35); break; } } else if (y < groundH(x, z) + .3) { t = Math.max(.5, s - .3); break; } }
    Walk.ct = lerp(Walk.ct ?? t, t, t < (Walk.ct ?? t) ? .5 : Math.min(1, dt * 3)); const d = Walk.ct, x = k.x + ox - fx * d, z = k.z + oz - fz * d; cam.position.set(x, hy + sp * d, z); cam.lookAt(k.x + ox + fx * 4, hy - sp * 4, k.z + oz + fz * 4);
  }
  cam.updateMatrixWorld(); Walk.tg = Walk.sit ? null : look(cam); Walk.cam = cam;
  if (Walk.hold && !Walk.sit) { Walk.ht = (Walk.ht || 0) - dt; if (Walk.ht <= 0) { Walk.ht = .36; const h = Walk.at ? look(cam, Walk.at[0], Walk.at[1]) : Walk.tg; hit(h, true); } }
  FX.update(Walk.tg); context();
};

// ---------- Golpear, colocar, lazo ----------
const say = t => emit('toast', t);
function swing(d) { Walk.sw = 0; const k = K(); if (d) k.ry = Math.atan2(d[0] - k.x, d[1] - k.z); }
export function hit(h, cont) {
  const k = K(), M = G.M; if (item() === 'lazo') { if (!cont) lasso(h); return; } swing(h && h.k !== 'enano' ? h.o ? null : [(h.x + .5) * TS, (h.z + .5) * TS] : null); if (!h || h.far) { emit('swing'); return; }
  if (h.k === 'enano') { if (!cont) emit('talk', h.o); Walk.sw = 1; return; }
  if (h.k === 'animal') { if (!cont) { G.say(h.o, pick(ANIMALS[h.o.k].cry), 2.6); emit('cry', h.o); if (h.o.st === 'atado') say(`${h.o.name} te sigue. Llévala al corral.`); else say(`${h.o.name}, ${ANIMALS[h.o.k].n.toLowerCase()}. ${h.o.st === 'libre' || h.o.st === 'suelto' ? 'Con el lazo la atrapas.' : 'Se deja acariciar.'}`); } Walk.sw = 1; return; }
  if (h.k === 'adorno') { const q = h.o; q.hp = (q.hp || 0) + 1; emit('hit', (q.x + .5) * TS, 1, (q.z + .5) * TS, -1, 1); if (q.hp >= 3) { G.removeDecor(q); emit('broke', q.x, q.z); say(`${DECOR[q.k].n}: recogido. Recuperas parte del material.`); } return; }
  if (h.k !== 'roca') { emit('swing'); return; }
  if (h.x < 1 || h.z < 1 || h.x > N - 2 || (h.z > 61 && (h.x < 29 || h.x > 34)) || h.z > 62) { if (!cont) say('Esta roca sostiene la montaña. Mejor no.'); return; }
  const i = h.i, o = M.ore[i]; emit('hit', (h.x + .5) * TS + h.fx * 1.02, clamp(h.wy || 1.2, .4, 2.6), (h.z + .5) * TS + h.fz * 1.02, o, 1); if (o === 6 && !G.S.runes.lunaplata) { if (!cont) say('La lunaplata mella el pico. Falta la runa Pico de luna.'); return; } M.prog[i] += G.free() ? 9 : 1.7;
  if (M.madre[i]) { if (M.prog[i] >= 6) { M.prog[i] = 0; cat('Minas', () => G.add(ORES[o].id, 1)); emit('gain', h.x, h.z, ORES[o].id, 1); } return; }
  if (M.prog[i] >= [0, 3.6, 5.6, 8][M.hard[i]]) { for (const d of G.S.dw) if (d.task && d.task.i === i) stop(d); G.digTile(i); G.B.marks(); emit('broke', h.x, h.z); }
}
const rotTo = (x, z) => { const k = K(), a = Math.atan2(k.x - (x + .5) * TS, k.z - (z + .5) * TS); return ((Math.round(a / (Math.PI / 2)) % 4) + 4) % 4; };
export function spot(h, it = item()) { // dónde caería lo que llevas; {x,z,r,m,e}
  if (!h || h.far || h.out || !it || it === 'pico' || it === 'lazo') return null; if (h.k === 'enano' || h.k === 'animal') return null; const q = DECOR[it];
  if (it === 'roca') { if (h.k === 'vacio') { if (!D4.some(([a, b]) => inMap(h.x + a, h.z + b) && walkable(G.M, h.x + a, h.z + b) && G.M.reach[idx(h.x + a, h.z + b)])) return null; return { x: h.x, z: h.z, m: 'puente', e: null }; } const x = h.k === 'roca' ? h.x + h.fx : h.k === 'adorno' ? -1 : h.x, z = h.k === 'roca' ? h.z + h.fz : h.z; if (x < 0 || !inMap(x, z)) return null; return { x, z, m: 'roca', e: G.canFill(idx(x, z)) }; }
  if (q.wall) { let x, z, r; if (h.k === 'roca') { x = h.x + h.fx; z = h.z + h.fz; r = WD.findIndex(w => w[0] === -h.fx && w[1] === -h.fz); } else if (h.k === 'suelo') { x = h.x; z = h.z; r = G.wallFor(x, z, (rotTo(x, z)) % 4); if (r < 0) return { x, z, r: 0, m: it, e: 'Necesita una pared al lado' }; } else return null; return { x, z, r, m: it, e: check(it, x, z, r) }; }
  let x = h.x, z = h.z; if (h.k === 'roca') { x += h.fx; z += h.fz; } else if (h.k !== 'suelo') return null; const r = rotTo(x, z); return { x, z, r, m: it, e: check(it, x, z, r) };
}
const check = (k, x, z, r) => { if (!walkable(G.M, x, z)) return 'Tiene que ser suelo'; const L = layer({ k, r }); if (G.S.decor.some(d => d.x === x && d.z === z && layer(d) === L)) return 'Ya hay un adorno'; if (DECOR[k].solid) { if (G.M.solid && G.M.solid[idx(x, z)] || (G.B.colliders.get(idx(x, z)) || []).some(c => Math.hypot(c[0] - (x + .5) * TS, c[1] - (z + .5) * TS) < .85)) return 'Ahí ya hay algo'; if (Math.floor(K().x / TS) === x && Math.floor(K().z / TS) === z) return 'Estás tú encima'; } if (DECOR[k].rune && !G.S.runes[DECOR[k].rune]) return 'Falta una runa'; return G.can(DECOR[k].c) ? null : 'Falta material'; };
export function place(h) {
  const it = item(); if (it === 'pico') return order(h); if (it === 'lazo') return lasso(h); const p = spot(h); if (!p) { if (h && h.k === 'enano') return emit('talk', h.o); return say(h && h.out ? 'Fuera no se construye: se congela el mortero.' : 'Apunta al suelo o a una pared que tengas cerca.'); } if (p.e) { emit('nope'); return say(p.e); } swing([(p.x + .5) * TS, (p.z + .5) * TS]); const i = idx(p.x, p.z);
  if (p.m === 'puente') { if (!cat('Obras', () => G.pay({ piedra: 5 }))) { emit('nope'); return say('Un tramo de puente cuesta 5 de piedra.'); } const m = G.M; m.type[i] = T.BRIDGE; m.mark[i] = 0; computeReach(m); G.nstat('bridge'); G.B.tile(i); G.B.marks(); reveal(m, p.x, p.z, 3).tiles.forEach(j => G.B.tile(j)); emit('placed', p.x, p.z); return; }
  if (p.m === 'roca') { const e = G.fill(i); if (e) { emit('nope'); return say(e); } emit('placed', p.x, p.z); return; }
  const e = G.placeDecor(p.m, p.x, p.z, p.r, 1); if (e) { emit('nope'); return say(e); } emit('placed', p.x, p.z);
}
export function order(h) { if (!h || h.k !== 'roca' || h.x < 1 || h.z < 1 || h.x > N - 2 || h.z > 61) return; if (G.M.mark[h.i]) { if (G.M.room[h.i] < 0) G.unmark(h.x, h.z, h.x, h.z); } else { const o = G.markDig(h.x, h.z, h.x, h.z); if (o.luna) return say('Es lunaplata. Falta la runa Pico de luna.'); Walk.act = .8; Walk.actAn = 'arenga'; const d = G.S.dw.find(q => q.role === 'minero' && Math.hypot(q.x - K().x, q.z - K().z) < 16); if (d) G.say(d, '¡Voy, majestad!', 3); } }
export function lasso(h) {
  swing(); emit('lasso'); let a = h && h.k === 'animal' ? h.o : null; const k = K(), fx = Math.sin(Walk.yaw), fz = Math.cos(Walk.yaw); if (!a) { let bs = .93; for (const q of G.S.an) { const x = q.x - k.x, z = q.z - k.z, l = Math.hypot(x, z); if (l > 9 || l < .3 || q.st === 'atado') continue; const c = (x * fx + z * fz) / l; if (c > bs) { bs = c; a = q; } } }
  if (!a) return; if (a.st === 'atado' && a.by === 'k') { a.st = a.z > W ? 'libre' : 'suelto'; a.esc = G.S.time; a.to = null; return say(`${a.name} queda suelta.`); } if (a.st === 'corral' || a.st === 'casa') { a.st = 'atado'; a.by = 'k'; a.to = 'k'; a.tr = null; a.room = null; return say(`Sacas a ${a.name} a pasear.`); } if (a.st === 'atado') return;
  if (!G.roomsOf('corral').length) return say('Sin corral no hay dónde meterla. Construye uno en Salas.'); const d = Math.hypot(a.x - k.x, a.z - k.z); FX.throwAt(a); if (d < 9 && Math.random() < clamp(1.02 - d * .07 - (a.run && a.fl < 3 ? .18 : 0), .15, .97)) { a.st = 'atado'; a.by = 'k'; a.to = 'k'; a.tr = null; a.fl = 0; emit('tied', a); say(`¡${a.name} atrapada! Llévala al corral.`); } else { a.w = 0; a.fl = (a.fl || 0) + .8; G.say(a, pick(ANIMALS[a.k].cry), 2); emit('cry', a); }
}

// ---------- Qué se puede hacer aquí ----------
function context() {
  const k = K(), L = [], h = Walk.tg; let bd = h && h.k === 'enano' && h.r < 4 ? h.o : null; if (!bd) { const fx = Math.sin(Walk.yaw), fz = Math.cos(Walk.yaw); let bs = 2.6; for (const d of G.S.dw) { const x = d.x - k.x, z = d.z - k.z, l = Math.hypot(x, z); if (l < bs && (l < .9 || (x * fx + z * fz) / l > .75)) { bs = l; bd = d; } } }
  if (bd) { L.push({ k: 'hablar', n: 'Hablar con ' + bd.name.split(' ')[0], d: bd }); const a = Math.atan2(k.x - bd.x, k.z - bd.z) - bd.ry; bd.hy = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -.9, .9); } if (Walk.last && Walk.last !== bd) Walk.last.hy = 0; Walk.last = bd;
  if (h && h.k === 'animal' && !h.far) L.push({ k: 'animal', n: 'Ver a ' + h.o.name, a: h.o });
  if (k.z < W) { const t = G.B.throne; if (t && !Walk.sit && Math.hypot(t.x - k.x, t.z - k.z) < 2.6) L.unshift({ k: 'trono', n: 'Sentarse en el trono' }); if (h && h.k === 'roca' && !h.far && h.x > 0 && h.z > 0 && h.x < N - 1 && h.z < 62) L.push({ k: 'orden', n: G.M.mark[h.i] ? 'Anular orden' : '¡Picad aquí!', h }); const r = G.M.room[idx(clamp(Math.floor(k.x / TS), 0, N - 1), clamp(Math.floor(k.z / TS), 0, N - 1))], rm = r >= 0 && G.S.rooms.find(q => q.id === r); if (rm && G.isReady(rm)) L.push({ k: 'sala', n: 'Gestionar sala', r: rm }); }
  Walk.ctx = L; const it = item(); let t = ''; if (h && !h.far) { if (h.k === 'roca') { const o = G.M.ore[h.i]; t = o ? ORES[o].n[0].toUpperCase() + ORES[o].n.slice(1) + (G.M.madre[h.i] ? ' (filón madre)' : '') : ''; } else if (h.k === 'adorno') t = DECOR[h.o.k].n; else if (h.k === 'enano') t = `${h.o.name}, ${rn(h.o).toLowerCase()}`; else if (h.k === 'animal') t = `${h.o.name}, ${ANIMALS[h.o.k].n.toLowerCase()}`; } Walk.label = t;
}
Walk.sitDown = () => { const t = G.B.throne, k = K(); if (!t) return; Walk.sit = true; k.x = t.sx; k.z = t.sz; k.y = t.y - .28; k.ry = t.r; Walk.yaw = t.r + Math.PI; Walk.pitch = .05; Walk.ct = 3; };
Walk.arenga = () => { if (G.arenga()) { Walk.act = 1.8; Walk.actAn = 'arenga'; return true; } return false; };

// ---------- Lo que se ve: marco, grietas, fantasma y cuerda ----------
export const FX = {
  init(scene) {
    const eg = new THREE.EdgesGeometry(new THREE.BoxGeometry(TS + .03, RH, TS + .03)); this.box = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false })); this.sq = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(TS - .08, .02, TS - .08)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false }));
    this.cr = new THREE.Mesh(new THREE.BoxGeometry(TS + .05, RH + .02, TS + .05), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { p: { value: 0 } }, vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vP; uniform float p; vec2 h(vec2 q){return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5);} void main(){ vec3 n=abs(normalize(cross(dFdx(vP),dFdy(vP)))); vec2 u=n.x>.5?vP.zy:n.z>.5?vP.xy:vP.xz; u*=1.7; vec2 g=floor(u),f=fract(u); float a=9.,b=9.; for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 o=vec2(float(i),float(j)); vec2 r=o+h(g+o)-f; float d=dot(r,r); if(d<a){b=a;a=d;}else if(d<b)b=d;} float e=sqrt(b)-sqrt(a); float w=.015+p*.085; float s=smoothstep(w,w*.3,e)*step(h(g+7.).x,p*1.25+.1); gl_FragColor=vec4(.02,.015,.01,s*.85); }` })); this.gh = new THREE.Group(); this.rope = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xc9a266 })); this.rope.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 14 * 6), 3)); this.rope.frustumCulled = false; for (const o of [this.box, this.sq, this.cr, this.gh, this.rope]) { o.visible = false; o.renderOrder = 7; scene.add(o); }
  },
  hide() { if (this.box) for (const o of [this.box, this.sq, this.cr, this.gh]) o.visible = false; },
  throwAt(a) { this.th = { a, t: .35 }; },
  ghost(k, x, z, r, m) { const key = [k, x, z, r].join(); if (this.gk === key) { this.gh.visible = true; return; } this.gk = key; for (const c of [...this.gh.children]) { this.gh.remove(c); } if (m === 'roca') { const b = new THREE.Mesh(this.cr.geometry, matGhost); b.position.set((x + .5) * TS, RH / 2, (z + .5) * TS); this.gh.add(b); } else for (const p of m === 'puente' ? [{ m: 'puente', x: (x + .5) * TS, y: 0, z: (z + .5) * TS, r: 0, s: 1 }] : G.B.decorOf({ k, x, z, r }).props) { if (p.cloth) continue; let g; try { g = get(p.m); } catch { continue; } const b = new THREE.Mesh(g, matGhost); b.position.set(p.x, p.y, p.z); b.rotation.y = p.r || 0; b.scale.set(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.s ?? 1); this.gh.add(b); } this.gh.visible = true; },
  update(h) {
    this.hide(); if (h && !h.far && h.k === 'roca') { this.box.visible = true; this.box.position.set((h.x + .5) * TS, RH / 2 + .01, (h.z + .5) * TS); const p = G.M.prog[h.i] / (G.M.madre[h.i] ? 6 : [1, 3.6, 5.6, 8][G.M.hard[h.i]] || 4); if (p > .02) { this.cr.visible = true; this.cr.position.copy(this.box.position); this.cr.material.uniforms.p.value = clamp(p); } }
    const s = spot(h); if (s) { this.ghost(s.m, s.x, s.z, s.r || 0, s.m); matGhost.uniforms.uC.value.set(s.e ? '#ff6a55' : '#9dffb8'); if (!this.box.visible) { this.sq.visible = true; this.sq.position.set((s.x + .5) * TS, .05, (s.z + .5) * TS); } }
  },
  ropes(dt) { const P = this.rope.geometry.attributes.position.array; let n = 0; const seg = (x0, y0, z0, x1, y1, z1, sag) => { if (n > 7) return; for (let i = 0; i < 14; i++) for (let e = 0; e < 2; e++) { const t = (i + e) / 14, j = (n * 28 + i * 2 + e) * 3; P[j] = lerp(x0, x1, t); P[j + 1] = lerp(y0, y1, t) - Math.sin(t * Math.PI) * sag; P[j + 2] = lerp(z0, z1, t); } n++; }; const hand = o => [o.x + Math.cos(o.ry) * -.3 + Math.sin(o.ry) * .25, (o.y || 0) + .85, o.z + Math.sin(o.ry) * .3 + Math.cos(o.ry) * .25]; const kh = () => { const c = Walk.cam; if (Walk.fp && Walk.on && c) { dir.set(.22, -.3, -.6).applyQuaternion(c.quaternion).add(c.position); return [dir.x, dir.y, dir.z]; } return hand(G.K); }; for (const a of G.S.an) if (a.st === 'atado') { const h = a.by === 'k' ? G.K : G.S.dw.find(d => d.id === a.to); if (!h) continue; const q = a.by === 'k' ? kh() : hand(h), d = Math.hypot(h.x - a.x, h.z - a.z); if (d < 14) seg(...q, a.x + Math.sin(a.ry) * .35, a.y + (a.k === 'tejon' ? .3 : .85), a.z + Math.cos(a.ry) * .35, clamp(.7 - d * .15, .03, .6)); } if (this.th) { this.th.t -= dt; if (this.th.t <= 0) this.th = null; else { const a = this.th.a, u = 1 - this.th.t / .35, q = kh(); seg(...q, lerp(q[0], a.x, u), lerp(q[1], a.y + .8, u) + Math.sin(u * 3.1) * .7, lerp(q[2], a.z, u), .1); } } this.rope.visible = n > 0; this.rope.geometry.setDrawRange(0, n * 28); this.rope.geometry.attributes.position.needsUpdate = true; },
};
