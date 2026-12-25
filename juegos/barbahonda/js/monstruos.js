// Monstruos del valle, combate, heridas y las faenas que se hacen fuera de la mina
import { N, TS, W, T, idx, inMap, clamp, lerp, pick, emit, rnd } from './util.js';
import { SAY, ARMAS } from './data.js';
import { G, DAY } from './estado.js';
import { goTo, move, stop, isNight, workSpeed, buff } from './sim.js';
import { findPath, walkable } from './world.js';
import { groundH, okOut, SITIOS, ARB, cerca, troncoR, lugarDe, enAgua } from './valle.js';
import { empuja, tabla, LUCES } from './pueblos.js';
import { suelta } from './bloques.js';
import { newLook } from './dwarves.js';

const S = () => G.S, M = () => G.M;
export const MON = {
  trasgo: { n: 'Trasgo', hp: 9, v: 3.3, d: 2, al: 1.5, cad: 1.2, h: 1.2, r: .5, ve: 15, x: 'Gorro rojo, manos largas. Roban primero y corren después.', cry: ['¡Kikikí!', '¡Mío!', '¡Barbas!'] },
  lobo: { n: 'Lobo', hp: 11, v: 5.1, d: 3, al: 1.7, cad: 1.3, h: 1, r: .6, ve: 19, x: 'Salen de noche. La luz de los faroles los espanta.', cry: ['¡Auuuu!', 'Grrr…'] },
  ojo: { n: 'Ojáncano', hp: 75, v: 2.6, d: 6, al: 3.3, cad: 2.1, h: 3.6, r: 1.2, ve: 26, x: 'Un ojo, muy mal genio y la fuerza de diez canteros.', cry: ['¡GRROOOAR!', '¡PIEDRA! ¡PIEDRA!'] },
  arquero: { n: 'Arquero trasgo', un: 'un arquero trasgo', hp: 8, v: 3.1, d: 3, al: 19, cad: 2.7, h: 1.2, r: .5, ve: 27, tiro: 1, x: 'Tiran de lejos y corren de cerca. Cúbrete con el escudo o acércate en zigzag.', cry: ['¡Pincho!', '¡Kikikí!'] },
  cabo: { n: 'Cabo trasgo', un: 'un cabo trasgo', hp: 38, v: 3.2, d: 5, al: 1.9, cad: 1.6, h: 1.7, r: .6, ve: 24, peso: .5, x: 'Manda porque es el que más grita. Y el que lleva casco.', cry: ['¡A por el rey!', '¡Inútiles! ¡Todos!'] },
  callado: { n: 'Callado', un: 'un Callado', hp: 15, v: 2.7, d: 4, al: 1.8, cad: 1.5, h: 1.6, r: .5, ve: 17, x: 'Un enano que no se quedó en su tumba. No habla. Se agradece.', cry: ['…', '(Cruje.)', '(Te mira sin ojos.)'] },
  arana: { n: 'Araña de mina', un: 'una araña de mina', hp: 13, v: 4.5, d: 3, al: 1.9, cad: 1.3, h: 1.1, r: .75, ve: 19, x: 'Ocho patas, ocho ojos y ninguna educación.', cry: ['Tss, tss…'] },
  oso: { n: 'Oso', un: 'un oso', hp: 44, v: 4.8, d: 6, al: 2.1, cad: 1.8, h: 1.5, r: .85, ve: 15, peso: .35, x: 'No quiere problemas. Tú tampoco deberías.', cry: ['¡GRUAAA!', 'Grmf.'] },
  bandido: { n: 'Salteador', un: 'un salteador', hp: 22, v: 3.7, d: 4, al: 1.8, cad: 1.3, h: 1.9, r: .5, ve: 20, x: 'Gente alta con prisa y espada ajena.', cry: ['¡La bolsa!', '¡Es bajito! ¡Es nuestro!'] },
  sierpe: { n: 'La Sierpe Blanca', un: 'la Sierpe Blanca', hp: 230, v: 4.4, d: 7, al: 3.6, cad: 2.4, h: 3.4, r: 1.7, ve: 60, peso: 0, x: 'Lleva aquí desde antes que el frío. El frío es suyo.', cry: ['¡SSSHHHRRAAA!'] },
  rata: { n: 'Rata', hp: 3, v: 2.6, d: 1, al: .9, cad: 1.4, h: .5, r: .45, ve: 0, x: 'Se come lo del almacén. Pisotón o tejón.', cry: ['¡Iiic!'] },
};
G.mon = []; let nid = 1; const oscuro = () => { const h = (S().time % DAY) / DAY; return h > .83 || h < .16; };
export function nace(k, x, z, o = {}) { const q = MON[k], m = { id: nid++, m: k, k: ['lobo', 'rata', 'oso', 'arana', 'sierpe'].includes(k) ? k : undefined, x, z, y: z > W ? groundH(x, z) : 0, ry: Math.random() * 6, ph: 0, an: 'idle', hp: q.hp, st: 'ronda', hx: x, hz: z, cd: 1, w: Math.random() * 3, sz: k === 'lobo' ? 1.05 : k === 'oso' ? 1.15 : 1, traits: [], mood: 20, gp: 1, ...o }; if (k === 'trasgo' || k === 'arquero') { const L = newLook(rnd); Object.assign(m, { role: 'trasgo', look: { ...L, beard: 7, hair: 0, f: 0, s: 1, w: .78 }, cab: 'headT', piel: pick(['#7d9a55', '#8aa36a', '#6f8a5c']), esc: .8, gorro: '#b3241c', cl: pick(['#8a3a2a', '#5a4a6a', '#6a5a2a']) }); } if (k === 'ojo') Object.assign(m, { role: 'ojo', look: { ...newLook(rnd), beard: 7, hair: 0, f: 0, s: 1, w: 1.2 }, cab: 'headO', piel: '#b98a6a', esc: 2.35, cl: '#5a4a38' }); if (k === 'arquero') { m.tool = 'arco'; m.gorro = '#4a5a2a'; }
  if (k === 'cabo') Object.assign(m, { role: 'cabo', look: { ...newLook(rnd), beard: 7, hair: 0, f: 0, s: 1, w: 1.05 }, cab: 'headT', piel: '#5f7a48', esc: 1.12, gorro: '#8a2a20', cl: '#6a3026' }); if (k === 'callado') Object.assign(m, { role: 'callado', look: { ...newLook(rnd), beard: 7, hair: 0, f: 0, s: 1, w: .82 }, cab: 'headS', piel: '#dcd3bd', cl: pick(['#5f7a6a', '#6a6a72', '#7a6248']) });
  if (k === 'bandido') { const L = newLook(rnd); Object.assign(m, { role: 'vecino', look: { ...L, f: 0, beard: pick([7, 5, 3]), s: 1, w: .82 }, esc: 1.2, tool: 'espada', gorro: '#2a2a30', cl: pick(['#4a4038', '#5a3a3a', '#3a4650']) }); }
  if (o.vida) m.hp *= o.vida; m.hm = m.hp; G.mon.push(m); return m; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), gira = (a, r, dt, k = 8) => { let e = r - a.ry; e = Math.atan2(Math.sin(e), Math.cos(e)); a.ry += e * Math.min(1, dt * k); };
const alt = (x, z) => { if (z <= W) return 0; const t = tabla(x, z), g = groundH(x, z); return t !== null && t > g ? t : g; };
export function anda(m, x, z, v, dt) { // en línea recta, rodeando casas y árboles
  const dx = x - m.x, dz = z - m.z, l = Math.hypot(dx, dz); if (l < .12) { m.mv = 0; return true; } const s = Math.min(l, v * dt); let nx = m.x + dx / l * s, nz = m.z + dz / l * s;
  if (m.z > W + 1) { [nx, nz] = empuja(nx, nz, .4); cerca(nx, nz, .7, t => { const a = nx - t.x, b = nz - t.z, d = Math.hypot(a, b) || .01, R = troncoR(t) + .35; if (d < R) { nx = t.x + a / d * R + b / d * s * .8; nz = t.z + b / d * R - a / d * s * .8; } }); if (!okOut(nx, nz) && nz > W + .6) { nx = m.x + (Math.random() - .5) * .4; nz = m.z + (Math.random() - .5) * .4; m.at = (m.at || 0) + dt; } }
  m.x = nx; m.z = nz; m.ph += s * (m.k ? (m.k === 'rata' ? 14 : 4.6) : 3.4 / (m.esc || 1)); m.mv = 1; if (m.an !== undefined) m.an = 'walk'; gira(m, Math.atan2(dx, dz), dt); m.y = alt(m.x, m.z); return l - s < .15;
}
export function muere(m, por) { if (m.st === 'muere') return; m.st = 'muere'; m.t = 0; m.cae = 0; m.hp = 0; G.nstat('mon'); G.nstat('mon_' + m.m); emit('monMuere', m); if (m.lleva) { G.caja(m.lleva.k, m.lleva.n, m.x, m.z, 'Botín recuperado'); m.lleva = null; } if (por === 'k') { const o = { trasgo: 2, arquero: 3, cabo: 14, bandido: 9, callado: 3 }[m.m]; if (o && Math.random() < .7) { G.cat('Botín de monstruos', () => G.add('oro', o, 0)); suelta(m.x, m.y + .7, m.z, '#f2b632', 3); } if (m.m === 'lobo') { G.cat('Botín de monstruos', () => G.add('lana', 1, 0)); suelta(m.x, m.y + .6, m.z, '#efe8da', 3); } } if (m.m === 'ojo') { S().tor = { d: S().day }; G.bonus(35); G.regala({ oro: 60, gema: 8, luna: 3, arma: 3 }, 'Tesoro de la Torre Rota'); G.logit('Ha caído el Ojáncano de la Torre Rota. Su tesoro viene de camino.'); emit('ojancano'); } }
export function golpea(m, d, de, k = 1) { if (m.st === 'muere' || m.hondo) return; if (m.atur > 0) d *= 1.6; m.hp -= d; m.visto = 6; m.her = .25; m.cd = Math.max(m.cd, .35); if (de) { const dx = m.x - de.x, dz = m.z - de.z, l = Math.hypot(dx, dz) || 1, f = (m.m === 'ojo' ? .15 : MON[m.m].peso ?? 1) * k; m.kx = dx / l * 5 * f; m.kz = dz / l * 5 * f; m.tg = de; m.st = m.st === 'roba' || m.st === 'huye' ? m.st : 'caza'; } emit('monDano', m, d); if (m.hp <= 0) muere(m, de && de.king ? 'k' : 'd'); }

// ---------- Heridas ----------
export function hiere(d, n, m) { if (d.king) return G.danoRey && G.danoRey(n, m); if (d.hp === undefined) d.hp = 30; d.hp -= n * (d.role === 'guardia' && d.armed ? .6 : 1); d.hT = S().time; emit('enanoDano', d); if (d.hp <= 0 && G.caeEnano && G.caeEnano(d, m)) return; if (d.hp <= 0 && !(d.task && d.task.k === 'herido')) { const c = d.task && d.task.k === 'caravana' ? d.task : null; if (!c) stop(d); d.hp = 1; d.mal = S().time + DAY * .8; d.mq = 'herida'; if (!c) d.task = { k: 'herido', t: 7 }; buff(d, 'herida', 'le han dado una paliza', -10, DAY * 2); G.logit(`${d.name} vuelve a casa con vendas y una historia que mejora cada vez.`); emit('toast', `${d.name.split(' ')[0]} está herido. Necesita cama o un remedio.`); } }
G.hiere = hiere;

// ---------- Aparición ----------
let nT = 4; const luzCerca = (x, z) => LUCES.some(l => Math.hypot(l.x - x, l.z - z) < 15) || Math.hypot(x - 64, z - W - 4) < 20 || G.vivas && G.vivas.some(l => Math.hypot(l.x - x, l.z - z) < 11);
function aparecer(dt) {
  const s = S(), k = G.K; nT -= dt; if (nT > 0) return; nT = 3 + Math.random() * 5; const tq = SITIOS.torre, dt2 = Math.hypot(k.x - tq.x, k.z - tq.z), viva = !(s.tor && s.day - s.tor.d < 10);
  if (viva && G.walking && dt2 < 120 && !G.mon.some(m => m.den)) { for (let i = 0; i < 6; i++) nace('trasgo', tq.x + (Math.random() - .5) * 22, tq.z + (Math.random() - .5) * 22, { den: 1 }); nace('ojo', tq.x - 6, tq.z + 5, { den: 1 }); } if (dt2 > 170) G.mon = G.mon.filter(m => !m.den);
  if (!G.walking || k.z < W + 4 || G.enParaje && G.enParaje() || s.mode === 'libre' && Math.random() < .5) return; const noche = oscuro(), n = G.mon.filter(m => !m.den && !m.rd && m.st !== 'muere').length, enB = !noche && cerca3(k.x, k.z) > 9; if (!(noche ? n < 4 : enB && n < 1 && Math.random() < .25)) return; if (lugarDe(k.x, k.z) && lugarDe(k.x, k.z) !== 'torre') return;
  for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, r = 24 + Math.random() * 16, x = k.x + Math.sin(a) * r, z = k.z + Math.cos(a) * r; if (!okOut(x, z) || enAgua(x, z) || luzCerca(x, z) || lugarDe(x, z)) continue; const q = noche && Math.random() < .5 ? s.day > 6 && Math.random() < .3 ? 'arquero' : 'trasgo' : s.day > 8 && Math.random() < .14 ? 'oso' : cerca3(x, z) > 11 && s.day > 5 && Math.random() < .3 ? 'arana' : 'lobo'; nace(q, x, z); if (q === 'lobo' && noche && Math.random() < .4) nace('lobo', x + 2, z + 1); break; }
}
const cerca3 = (x, z) => { let n = 0; cerca(x, z, 16, () => n++); return n; };

// ---------- Cabeza de monstruo ----------
const vivos = () => S().dw.filter(d => d.z > W + 1 && d.role !== 'crio' && !(d.task && d.task.k === 'herido'));
function objetivo(m) { const q = MON[m.m]; let b = null, bd = q.ve; const ver = (o, k = 1) => { const d = dist(m, o) * k; if (d < bd) { bd = d; b = o; } }; if (G.walking && G.K.z > W + .5 && !(G.K.inv > 0) && (S().rey.hp > 0)) ver(G.K, .9); for (const d of vivos()) if (!lugarDe(d.x, d.z)) ver(d); return b; }
function tick(m, dt) {
  const q = MON[m.m], s = S(); m.her = Math.max(0, (m.her || 0) - dt); if (m.kx || m.kz) { const nx = m.x + m.kx * dt, nz = m.z + m.kz * dt; if (m.z > W + 1 ? okOut(nx, nz) : walkable(M(), Math.floor(nx / TS), Math.floor(nz / TS))) { m.x = nx; m.z = nz; } m.kx *= 1 - Math.min(1, dt * 7); m.kz *= 1 - Math.min(1, dt * 7); if (Math.abs(m.kx) + Math.abs(m.kz) < .1) m.kx = m.kz = 0; m.y = alt(m.x, m.z); }
  if (m.st === 'muere') { m.t += dt; m.cae = Math.min(.45, m.t); m.mv = 0; m.an = 'idle'; if (m.t > 1.6) { G.mon.splice(G.mon.indexOf(m), 1); emit('monPuf', m); } return; }
  m.visto = Math.max(0, (m.visto || 0) - dt); if (m.m === 'sierpe') return sierpe(m, q, dt); if (m.atur > 0) { m.atur -= dt; m.mv = 0; m.gp = 1; if (!m.k) m.an = 'agachar'; return; }
  m.cd -= dt; if (m.gp < 1) { const a = m.gp; m.gp = Math.min(1, m.gp + dt * (a < .5 ? m.m === 'ojo' || m.m === 'oso' ? .95 : m.m === 'cabo' ? 1.15 : 1.5 : 3)); if (q.tiro) { m.an = 'apunta'; m.mv = 0; if (m.tg) gira(m, Math.atan2(m.tg.x - m.x, m.tg.z - m.z), dt, 9); if (a < .7 && m.gp >= .7 && m.pega && m.tg) { m.pega = 0; flecha(m, m.tg, q.d); } return; } if (a < .5 && m.gp >= .5 && m.tg && m.pega) { m.pega = 0; const t = m.tg; if (dist(m, t) < q.al + .7 && Math.abs((t.y || 0) - m.y) < 2.2) { if (t.cart) G.danoCar(t, q.d); else hiere(t, q.d, m); if (m.m === 'ojo') emit('pisoton', m); } } m.mv = 0; if (!m.k) m.an = 'ataque'; return; }
  if (Math.random() < dt * .06 && m.st !== 'ronda') G.say(m, pick(q.cry), 2);
  if (m.st === 'rata') return rata(m, q, dt);
  if (m.rd) return asalto(m, q, dt);
  if (m.st === 'huye') { const a = Math.atan2(m.x - G.K.x, m.z - G.K.z); anda(m, m.x + Math.sin(a) * 5, m.z + Math.cos(a) * 5, q.v * 1.2, dt); if (dist(m, G.K) > 60 || (m.t2 = (m.t2 || 0) + dt) > 14) G.mon.splice(G.mon.indexOf(m), 1); return; }
  if (!m.den && !m.fijo && !m.car && !oscuro() && m.m !== 'ojo' && Math.random() < dt * (m.m === 'trasgo' ? .5 : .08)) { m.st = 'huye'; return; }
  m.vT = (m.vT || 0) - dt; if (m.vT <= 0) { m.vT = .5; if (!(m.car && m.tg && m.tg.cart && m.tg.hp > 0)) { const o = objetivo(m); m.tg = o || (m.car ? G.carretaCerca(m) : null); } if (m.tg && !m.tg.cart && dist(m, m.tg) > q.ve * 1.7) m.tg = null; if (m.tg && (m.den || m.fijo) && Math.hypot(m.x - m.hx, m.z - m.hz) > 45) { m.tg = null; m.cansa = 5; } }
  const t = (m.cansa = Math.max(0, (m.cansa || 0) - dt)) ? null : m.tg; if (t) { const d = dist(m, t); m.visto = 3; if (q.tiro && d < 5.5 && m.cd > 0) { const a = Math.atan2(m.x - t.x, m.z - t.z); anda(m, m.x + Math.sin(a) * 4, m.z + Math.cos(a) * 4, q.v, dt); return; } if (d < q.al) { m.mv = 0; if (!m.k) m.an = 'idle'; gira(m, Math.atan2(t.x - m.x, t.z - m.z), dt, 10); if (m.cd <= 0) { m.cd = q.cad; m.gp = 0; m.pega = 1; emit('monAtaca', m); } } else { m.run = 1; if (m.m === 'lobo' && luzCerca(m.x, m.z) && !m.den && !m.fijo) { m.st = 'huye'; return; } anda(m, t.x, t.z, q.v * (m.m === 'lobo' && d > 7 ? 1.15 : 1), dt); } if (dist(m, G.K) > 95 && !m.den && !m.fijo && !m.car) G.mon.splice(G.mon.indexOf(m), 1); return; }
  m.run = 0; if (m.w > 0) { m.w -= dt; m.mv = 0; if (!m.k) m.an = 'idle'; } else if (anda(m, m.tx ?? m.x, m.tz ?? m.z, q.v * .38, dt)) { m.w = 1 + Math.random() * 5; const r = m.den ? 13 : m.fijo ? 6 : 18; m.tx = m.hx + (Math.random() - .5) * r * 2; m.tz = m.hz + (Math.random() - .5) * r * 2; if (!okOut(m.tx, m.tz)) { m.tx = m.hx; m.tz = m.hz; } }
  if (dist(m, G.K) > 95 && !m.den && !m.fijo && !m.car) G.mon.splice(G.mon.indexOf(m), 1);
}
// Flechas de trasgo: parábola hacia donde estás
G.fle = []; export function flecha(m, t, d) {
  const y0 = m.y + .95, dx = t.x - m.x, dz = t.z - m.z, l = Math.hypot(dx, dz) || 1, v = 21, tt = l / v, dy = (t.y || 0) + 1 - y0, e = (Math.random() - .5) * .07 * l;
  G.fle.push({ x: m.x + dx / l * .5, y: y0, z: m.z + dz / l * .5, vx: dx / l * v + e * dz / l, vz: dz / l * v - e * dx / l, vy: dy / tt + 4.5 * tt, t: 0, d, de: m }); emit('flecha', m);
}
function flechas(dt) {
  for (let i = G.fle.length - 1; i >= 0; i--) {
    const f = G.fle[i]; f.t += dt; if (f.fijo) { if (f.t > 5) G.fle.splice(i, 1); continue; } f.vy -= 9 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    const L = G.walking ? [G.K, ...vivos()] : vivos(), o = L.find(o => Math.hypot(o.x - f.x, o.z - f.z) < .55 && f.y > (o.y || 0) && f.y < (o.y || 0) + 1.75); if (o) { hiere(o, f.d, f.de); G.fle.splice(i, 1); continue; }
    if (f.y < alt(f.x, f.z) + .03 || f.t > 4) { f.fijo = 1; f.t = 0; }
  }
}
// La Sierpe: persigue, muerde, sopla hielo y, cuando le va mal, se hunde y sale bajo tus pies
function sierpe(m, q, dt) {
  const k = G.K, d = dist(m, k), lucha = G.walking && k.z > W && S().rey.hp > 0 && Math.hypot(k.x - m.hx, k.z - m.hz) < 52; m.kx = m.kz = 0; m.cd -= dt; m.f = (m.f || 0) - dt; m.gp = Math.min(1, (m.gp ?? 1) + dt * 1.7);
  if (!m.tr) { m.tr = []; for (let i = 0; i < 60; i++) m.tr.push([m.hx + Math.sin(i * .22) * 3.4 * (1 - i / 90), m.hz - 1 + Math.cos(i * .22) * 3.4 * (1 - i / 90)]); m.e = 'duerme'; m.al = .1; }
  const cola = () => { const t = m.tr[0]; if (Math.hypot(t[0] - m.x, t[1] - m.z) > .22) { m.tr.unshift([m.x, m.z]); if (m.tr.length > 90) m.tr.pop(); } m.seg = []; let u = 0, j = 0, px = m.x, pz = m.z; for (let n = 1; n <= 11; n++) { const L = n * 1.02; while (j < m.tr.length && u + Math.hypot(m.tr[j][0] - px, m.tr[j][1] - pz) < L) { u += Math.hypot(m.tr[j][0] - px, m.tr[j][1] - pz); [px, pz] = m.tr[j]; j++; } const s = j < m.tr.length ? m.tr[j] : [px, pz], a = m.seg[n - 2] || m; m.seg.push({ x: s[0], z: s[1], y: alt(s[0], s[1]) - (m.hondo ? 3 : 0), ry: Math.atan2(a.x - s[0], a.z - s[1]) }); } };
  if (m.e === 'duerme') { m.mv = 0; cola(); if (lucha && (d < 13 || m.hp < m.hm)) { m.e = 'caza'; m.f = 6; emit('ruge', m); } return; }
  if (!lucha) { m.hp = Math.min(m.hm, m.hp + dt * 8); m.hondo = 0; m.sopla = 0; if (anda(m, m.hx, m.hz, q.v, dt)) { m.e = 'duerme'; m.al = .1; } else m.e = 'caza'; cola(); return; }
  m.visto = 5; m.tg = k; m.al = lerp(m.al, m.e === 'sopla' ? 2.4 : 1.5, Math.min(1, dt * 3)); const A = Math.atan2(k.x - m.x, k.z - m.z);
  if (m.e === 'sopla') { gira(m, A, dt, 1.5); m.mv = 0; m.sopla = 1; if (m.f < 1.7) { emit('aliento', m); m.ht = (m.ht || 0) - dt; const e = Math.atan2(Math.sin(A - m.ry), Math.cos(A - m.ry)); if (m.ht < 0 && d < 12.5 && Math.abs(e) < .38) { m.ht = .42; hiere(k, S().av && S().av.pers.caldo ? 1.4 : 3, m); } } if (m.f < 0) { m.e = 'caza'; m.sopla = 0; m.f = m.hp < m.hm * .5 ? 4.5 : 6.5; } cola(); return; }
  if (m.e === 'hunde') { if (m.f > 1) { m.hondo = 1; m.x = lerp(m.x, k.x, Math.min(1, dt * 2.6)); m.z = lerp(m.z, k.z, Math.min(1, dt * 2.6)); m.y = alt(m.x, m.z) - 4; if (Math.random() < dt * 14) emit('temblor', m); } else if (m.hondo) { m.hondo = 0; m.y = alt(m.x, m.z); emit('pisoton', m); if (d < 3) hiere(k, 7, m); } if (m.f < 0) { m.e = 'caza'; m.f = 6; } cola(); return; }
  if (m.gp < .5 && m.pega && m.gp + dt * 1.7 >= .5) { m.pega = 0; if (d < q.al + 1 && Math.cos(A - m.ry) > .5) { hiere(k, q.d, m); emit('pisoton', m); } }
  if (m.f < 0) { m.ht = 0; if (m.hp < m.hm * .55 && Math.random() < .5) { m.e = 'hunde'; m.f = 3; emit('ruge', m); } else if (d < 14) { m.e = 'sopla'; m.f = 2.6; emit('ruge', m); } else m.f = 1; }
  if (d < q.al) { gira(m, A, dt, 4); m.mv = 0; if (m.cd <= 0) { m.cd = q.cad; m.gp = 0; m.pega = 1; emit('monAtaca', m); } } else { const o = Math.sin(U0 += dt * 1.6) * .55; anda(m, m.x + Math.sin(A + o) * 4, m.z + Math.cos(A + o) * 4, q.v * (m.hp < m.hm * .5 ? 1.25 : 1), dt); } cola();
} let U0 = 0;
// Seguir un camino por dentro de la mina
function camina(m, v, dt) { const p = m.path[0]; if (!p) return true; if (anda(m, p[0], p[1], v, dt)) m.path.shift(); m.y = 0; return !m.path.length; }
const ruta = (m, tx, tz) => { const p = findPath(M(), clamp(Math.floor(m.x / TS), 0, N - 1), clamp(Math.floor(m.z / TS), 0, N - 1), tx, tz); m.path = p ? p.map(i => [(i % N + .3 + (m.id % 3) * .2) * TS, ((i / N | 0) + .5) * TS]) : null; return !!p; };
function asalto(m, q, dt) { // baja al portón, entra, roba y se va
  const g = S().dw.find(d => d.task && d.task.k === 'lucha' && dist(d, m) < 2.2) || (G.walking && dist(G.K, m) < 2.4 ? G.K : null); if (g && !m.lleva || g && Math.random() < .3) { m.tg = g; gira(m, Math.atan2(g.x - m.x, g.z - m.z), dt, 10); m.an = 'idle'; m.mv = 0; if (dist(m, g) > q.al) anda(m, g.x, g.z, q.v * .8, dt); if (m.cd <= 0) { m.cd = q.cad; m.gp = 0; m.pega = 1; emit('monAtaca', m); } return; }
  if (m.fase === 0) { if (anda(m, 62 + m.id % 4, W + 3, q.v * .8, dt)) m.fase = 1; return; }
  if (m.fase === 1) { m.z = Math.min(m.z, W - 1); m.y = 0; const r = G.roomsOf('almacen')[0] || G.roomsOf('tesoro')[0] || G.roomsOf('huerto')[0], i = r ? pick(r.t) : idx(31, 58); if (!ruta(m, i % N, i / N | 0)) ruta(m, 31, 58); m.fase = 2; m.path = m.path || [[62, 118]]; return; }
  if (m.fase === 2) { if (camina(m, q.v * .85, dt)) { m.fase = 3; m.w = 2.2; } return; }
  if (m.fase === 3) { m.w -= dt; m.an = 'agachar'; m.mv = 0; if (m.w < 0) { const s = S().res, L = ['oro', 'queso', 'guiso', 'cerveza', 'gema', 'lana', 'lingote'].filter(k => s[k] >= 3), k = L.length ? pick(L) : 'seta', n = Math.min(Math.floor(s[k]), k === 'gema' ? 2 : 5 + Math.floor(Math.random() * 6)); if (n > 0) { G.cat('Robos de trasgos', () => G.add(k, -n)); m.lleva = { k, n }; m.carga = 1; emit('robo', m, k, n); } if (!ruta(m, 31, 63)) m.path = [[62, W - 1]]; m.path.push([63, W + 3]); m.fase = 4; } return; }
  if (m.fase === 4) { if (camina(m, q.v * 1.02, dt)) m.fase = 5; return; }
  if (anda(m, m.hx, m.hz, q.v * 1.05, dt) || m.z > W + 105) { G.mon.splice(G.mon.indexOf(m), 1); emit('escapa', m); }
}
function rata(m, q, dt) { const k = G.K; if (G.walking && dist(m, k) < 2.2 && !m.path) m.w = 0; if (m.path && m.path.length) { camina(m, q.v * (m.sus ? 1.5 : 1), dt); return; } m.path = null; m.mv = 0; m.w -= dt; if (m.w < 0) { m.w = 1 + Math.random() * 3; const r = S().rooms.find(r => r.id === m.sala), i = r ? pick(r.t) : idx(31, 59); ruta(m, i % N, i / N | 0); } }

// ---------- Virotes ----------
G.vir = []; export function dispara(o, dx, dy, dz) { G.vir.push({ x: o.x + dx * .6, y: o.y + dy * .6 - .08, z: o.z + dz * .6, vx: dx * 38, vy: dy * 38 + 1.2, vz: dz * 38, t: 0 }); emit('dispara'); }
export function virotes(dt) { for (let i = G.vir.length - 1; i >= 0; i--) { const v = G.vir[i]; v.t += dt; if (v.fijo) { if (v.t > 6) G.vir.splice(i, 1); continue; } v.vy -= 9 * dt; for (let k = 0; k < 4; k++) { v.x += v.vx * dt / 4; v.y += v.vy * dt / 4; v.z += v.vz * dt / 4; for (const m of G.mon) { const q = MON[m.m]; if (m.st !== 'muere' && Math.hypot(m.x - v.x, m.z - v.z) < q.r && v.y > m.y - .1 && v.y < m.y + q.h) { golpea(m, ARMAS.ballesta.d * (v.y > m.y + q.h * .72 ? 1.5 : 1), G.K, .6); suelta(m.x, v.y, m.z, '#8a2a20', 2, .08); G.vir.splice(i, 1); v.fuera = 1; break; } } if (v.fuera) break; let cho = 0; if (v.z > W) { cho = v.y < groundH(v.x, v.z); cerca(v.x, v.z, .4, (t, d) => { if (d < troncoR(t) && v.y < t.y + 5) cho = 1; }); } else { const x = Math.floor(v.x / TS), z = Math.floor(v.z / TS); cho = v.y < 0 || v.y > 12 || !inMap(x, z) || M().type[idx(x, z)] === T.ROCK || !M().disc[idx(x, z)]; } if (cho) { v.fijo = 1; v.t = 0; emit('clava', v); break; } } if (!v.fuera && v.t > 5) G.vir.splice(i, 1); } }

// ---------- Guardias a la carga ----------
const amenaza = m => m.st !== 'muere' && (m.rd || m.st === 'rata' && m.z < W || m.tg && m.tg !== G.K && m.z < W + 75 || G.walking && m.tg === G.K && m.z < W + 60);
export function alarma() { const L = G.mon.filter(amenaza); if (!L.length) return; const A = S().dw.filter(d => (d.role === 'guardia' && d.armed || L.some(m => m.st === 'rata') && ['pastor', 'libre'].includes(d.role)) && !d.guardaCama && !(d.mal > S().time) && (d.hp ?? 30) > 9 && !(d.task && ['lucha', 'herido', 'caravana', 'leave', 'atrapa'].includes(d.task.k))); for (const d of A) { const C = L.filter(m => m.st !== 'rata' || S().dw.filter(e => e.task && e.task.k === 'lucha' && e.task.m === m.id).length < 1).sort((a, b) => dist(a, d) - dist(b, d)); if (!C.length) continue; stop(d); d.wait = 0; d.task = { k: 'lucha', m: C[0].id }; if (Math.random() < .5) G.say(d, pick(SAY.pelea), 2.5); } }
export function andaFuera(d, x, z, dt, v = 3.4) { if (d.z <= W + .2) { if (!d.path) { if (!goTo(d, 31 + d.id % 2, 62)) { stop(d); return false; } d.path.push([63 + d.id % 3, W + 3]); } move(d, dt); return false; } d.path = null; const r = anda(d, x, z, v * (G.rally > 0 ? 1.3 : 1), dt); d.z = Math.max(W + .5, d.z); if (r) d.an = 'idle'; return r; }

// ---------- Faenas de fuera ----------
export const FAENAS = {
  lucha(d, t, dt) { const m = G.mon.find(q => q.id === t.m); if (!m || m.st === 'muere' || m.z > W + 95) { if (d.z > W) { d.task = null; d.path = null; } else stop(d); d.gp = 1; alarma(); return; } d.run = 1; t.t = (t.t || 0) + dt; if (t.t > 70) return stop(d); d.cdp = (d.cdp || 0) - dt; if (d.gp < 1) { const a = d.gp; d.gp = Math.min(1, d.gp + dt * 2.4); d.an = 'ataque'; if (a < .5 && d.gp >= .5 && dist(d, m) < 2.6) golpea(m, (3 + G.lvl(d, 'guardia') * .7) * (S().runes.acero ? 1.5 : 1), d, .5); return; } const l = dist(d, m); if (l < 1.7 + (m.m === 'ojo' ? 1 : 0)) { gira(d, Math.atan2(m.x - d.x, m.z - d.z), dt, 10); d.an = 'idle'; if (d.cdp <= 0) { d.cdp = 1.05; d.gp = 0; d.sk.guardia = (d.sk.guardia || 0) + .6; emit('hit', d.x, 1, d.z, -2); } return; }
    if (m.z > W) { andaFuera(d, m.x, m.z, dt, 5); return; } if (d.z > W) { if (anda(d, 63, W - 1.2, 5, dt)) d.z = W - 1.2; d.y = d.z > W ? d.y : 0; return; } t.rp = (t.rp || 0) - dt; if (!d.path || t.rp < 0) { t.rp = .7; if (!goTo(d, clamp(Math.floor(m.x / TS), 0, N - 1), clamp(Math.floor(m.z / TS), 0, N - 1), m.x, m.z)) { d.path = null; t.t += 5; } } if (d.path) move(d, dt); },
  herido(d, t, dt) { d.an = 'dormir'; d.y = (d.z > W ? alt(d.x, d.z) : 0) - .5; t.t -= dt; if (t.t < 0) { d.y = d.z > W ? alt(d.x, d.z) : 0; stop(d); } },
  tala(d, t, dt) { const a = ARB[t.a], pel = G.mon.some(m => m.st !== 'muere' && dist(m, d) < 15); if (t.ph === 'casa') { if (d.path) { if (!move(d, dt)) { if (d.lleva) d.an = d.an === 'walk' ? 'cargar' : d.an; return; } } if (d.z > W) return void goTo(d, ...t.al); if (d.lleva) { const l = d.lleva; d.lleva = null; d.carga = null; G.cat('Leñadores', () => { G.add(l.k, l.n); emit('gain', d.x / TS - .5, d.z / TS - .5, l.k, l.n); }); } return stop(d); }
    if (pel || isNight() && !t.c) { t.ph = 'casa'; if (pel) { G.say(d, '¡Lobos! ¡A casa!', 3); d.run = 1; } t.al = almacen(d); if (!goTo(d, ...t.al)) stop(d); return; } if (!a || G.V.tal[t.a] !== undefined && !t.c) return stop(d); if (!andaFuera(d, a.x + Math.sin(d.id) * .95, a.z + Math.cos(d.id) * .95, dt)) return; gira(d, Math.atan2(a.x - d.x, a.z - d.z), dt); d.an = 'pico'; t.c = (t.c || 0) + workSpeed(d, 'lenador') * dt; d.sk.lenador = (d.sk.lenador || 0) + dt * .16; d.ht = (d.ht || 0) + dt; if (d.ht > 1.6) { d.ht = 0; emit('tajo', a.x, a.y + 1, a.z); } if (t.c > 9) { G.corta(t.a); d.lleva = { k: 'madera', n: 5 + Math.floor(G.lvl(d, 'lenador') / 2) }; d.carga = '#b07a45'; t.ph = 'casa'; t.al = almacen(d); d.an = 'idle'; if (!goTo(d, ...t.al)) stop(d); } },
  acarrea(d, t, dt) { const c = t.c, s = S(); if (t.ph === 'casa') { if (d.path) { if (!move(d, dt)) { d.an = 'cargar'; return; } } if (d.z > W) return void goTo(d, ...t.al); if (d.lleva) { const l = d.lleva; d.lleva = null; d.carga = null; G.cat(l.de || 'Cajas', () => { G.add(l.k, l.n, 0); emit('gain', d.x / TS - .5, d.z / TS - .5, l.k, l.n); }); } return stop(d); }
    if (!s.caj.includes(c)) return stop(d); if (c.z > W) { if (!andaFuera(d, c.x, c.z + .5, dt)) return; } else { if (!t.go) { t.go = 1; if (!goTo(d, clamp(Math.floor(c.x / TS), 0, N - 1), clamp(Math.floor(c.z / TS), 0, N - 1), c.x + .5, c.z)) return stop(d); } if (d.path && !move(d, dt)) return; } d.an = 'agachar'; t.w = (t.w || 0) + dt; if (t.w < .8) return; s.caj.splice(s.caj.indexOf(c), 1); d.lleva = { k: c.k, n: c.n, de: c.de }; d.carga = G.colRes(c.k); t.ph = 'casa'; t.al = almacen(d); if (!goTo(d, ...t.al)) stop(d); },
  perdido(d, t, dt) { d.an = 'rezo'; d.y = alt(d.x, d.z); },
  caravana(d, t, dt) { G.enCaravana(d, t, dt); },
  apaga(d, t, dt) { const f = G.fuego; if (!f || f.r !== t.r) return stop(d); if (!t.go) { t.go = 1; const i = pick(t.r.t); if (!goTo(d, i % N, i / N | 0)) return stop(d); d.run = 1; } if (d.path && !move(d, dt)) return; d.an = 'agachar'; t.w = (t.w || 0) + dt; if (t.w > 1.4) { t.w = 0; const q = S().res; if (q.agua >= 1) { G.cat('Apagar incendios', () => G.add('agua', -1)); f.v -= 1.6; } else f.v -= .5; emit('chof', d.x, d.z); } },
};
export const almacen = d => { const r = G.roomsOf('almacen').sort((a, b) => Math.abs(a.x0 * 2 - d.x) - Math.abs(b.x0 * 2 - d.x))[0]; if (r) for (let k = 0; k < 10; k++) { const i = pick(r.t); if (!(M().solid && M().solid[i]) && M().reach[i]) return [i % N, i / N | 0]; } return [30 + Math.floor(Math.random() * 3), 58]; };
G.faena = (d, t, dt) => { if (FAENAS[t.k]) { FAENAS[t.k](d, t, dt); return true; } return false; };
G.esFaena = k => !!FAENAS[k]; G.suelta = d => { if (d.lleva) { const l = d.lleva; d.lleva = null; d.carga = null; G.caja(l.k, l.n, d.x, d.z, l.de || 'Caja caída'); } };
// Lo que un enano puede hacer fuera antes de ponerse a su oficio
G.eligeFuera = d => { const s = S(); if (d.role === 'crio') return false;
  if (s.caj.length && (d.role === 'libre' || d.role !== 'guardia' && Math.random() < .3)) { const oc = new Set(s.dw.map(e => e.task && e.task.k === 'acarrea' && e.task.c)), L = s.caj.filter(c => !oc.has(c) && (c.z < W + 14 || !isNight())); if (L.length) { d.task = { k: 'acarrea', c: L.sort((a, b) => dist(a, d) - dist(b, d))[0], ph: 'ir' }; return true; } }
  if (d.role === 'lenador' && !isNight() && d.eat > 28 && d.drink > 28) { const oc = new Set(s.dw.map(e => e.task && e.task.k === 'tala' ? e.task.a : -1)); let b = null, bs = 1e9; for (const t of ARB) { if (!t.t || G.V.tal[t.i] !== undefined || oc.has(t.i) || t.z > W + 95) continue; const q = Math.hypot(t.x - 64, t.z - W - 14) + ((t.i * 7 + d.id * 13) % 23); if (q < bs) { bs = q; b = t; } } if (b) { d.task = { k: 'tala', a: b.i, ph: 'ir' }; return true; } }
  return false; };
G.corta = i => { const s = S(); s.tal[i] = s.day; G.V.tal[i] = 0; G.V.dirty = 1; const a = ARB[i]; emit('arbol', a); G.nstat('tala'); };
G.talar = () => { for (const k in G.V.tal) delete G.V.tal[k]; for (const i in S().tal) { const e = S().day - S().tal[i]; if (e > 11) delete S().tal[i]; else G.V.tal[i] = e; } G.V.dirty = 1; };
export function monstruosTick(dt) { flechas(dt); aparecer(dt); for (const m of [...G.mon]) tick(m, dt); virotes(dt); for (const d of S().dw) if (d.hp < 30 && S().time - (d.hT || 0) > 12) d.hp = Math.min(30, d.hp + dt * (d.task && d.task.k === 'sleep' ? 1.2 : .3)); }
