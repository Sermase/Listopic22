// Ponis: cuadra, montar, silbar y prestar lomo a la caballería
import { W, TS, N, idx, pick, emit, clamp } from './util.js';
import { ANIMALS } from './data.js';
import { G } from './estado.js';
import { groundH, okOut, enAgua } from './valle.js';
import { empuja } from './pueblos.js';
import { spawn, capOf, inRoom } from './fauna.js';
import { UI } from './ui.js';
import { Walk } from './king.js';
import { sfxPlay } from './audio.js';

const S = () => G.S, NP = ['Levadura', 'Terrón', 'Nabo', 'Castaña', 'Barril', 'Yunque', 'Tozudo', 'Canela', 'Pedernal', 'Trufa', 'Migajas', 'Sombrero'];
ANIMALS.poni = { n: 'Poni', v: 1.3, run: 7, d: 'Corre más que tú y lo sabe. Vive en la cuadra.', cry: ['Brrr.', 'Iiiih.', '(Te mira el bolsillo.)'], salvaje: 1 };
export const cuadras = () => G.roomsOf('cuadra'), ponis = () => S().an.filter(a => a.k === 'poni' && a.st !== 'pueblo' && !a.libreP), libreC = () => cuadras().find(r => inRoom(r).length < capOf(r));
G.freeCuadra = libreC; G.ponis = ponis;
export const compraPoni = nombre => { const r = libreC(), u = new Set(S().an.map(a => a.name)), a = spawn('poni', { x: 62, z: W - 4, st: r ? 'vuelve' : 'espera', sz: .95 + Math.random() * .12, name: nombre || NP.find(n => !u.has(n)) || pick(NP) }); if (!r) { a.x = 58; a.z = W + 9; a.y = groundH(a.x, a.z); } if (!S().monta) S().monta = a.id; G.nstat('ponis'); return a; };
G.compraPoni = compraPoni; G.regalaPoni = n => { const a = compraPoni(n); UI.toast(`${a.name}, poni, es tuyo`, 'Paseando fuera de la mina, pulsa G para llamarlo y montar.'); };
export const mio = () => S().an.find(a => a.id === S().monta && a.k === 'poni') || ponis()[0];
export function silba() {
  if (!UI.app.walking || Walk.sit) return; if (Walk.monta) return baja(); const a = mio(), k = G.K; if (!a) return UI.toast('No tienes poni', 'En Vado Largo los venden. O gánate uno.'); if (k.z < W + 2) return UI.toast('Dentro de la mina no', 'Techos bajos, reyes doloridos. Sal al valle y silba.'); if (a.sz < .8) return UI.toast(`${a.name} aún es un potrillo`);
  S().monta = a.id; if (a.st === 'llama' || a.z > W && Math.hypot(a.x - k.x, a.z - k.z) < 3.4) return sube(a); sfxPlay('silba'); a.st = 'llama'; a.path = null; a.to = null; let p = null; for (let i = 0; i < 16; i++) { const t = Walk.yaw + Math.PI + (i % 2 ? 1 : -1) * i * .22, x = k.x + Math.sin(t) * 20, z = k.z + Math.cos(t) * 20; if (okOut(x, z) && !enAgua(x, z)) { p = [x, z]; break; } } if (p) [a.x, a.z] = p; else { a.x = k.x + 1.5; a.z = k.z + 1.5; } a.y = groundH(a.x, a.z); UI.flota('¡Fiuuu!');
}
function sube(a) { a.st = 'monta'; Walk.monta = a; G.K.mont = 1; sfxPlay('halla', .5); UI.app.pista1 && UI.app.pista1('monta', 'A lomos de ' + a.name, 'Mayúsculas para galopar. G para bajar. Desde arriba se pega más fuerte.'); }
export function baja(casa) { const a = Walk.monta; if (!a) return; Walk.monta = null; G.K.mont = 0; a.mv = 0; if (casa) { a.st = libreC() ? 'vuelve' : 'espera'; a.x = 58; a.z = W + 9; if (a.st === 'vuelve') { a.x = 62; a.z = W - 3; } } else { a.st = 'espera'; a.x = G.K.x + .9; a.z = G.K.z + .4; } a.y = a.z > W ? groundH(a.x, a.z) : 0; a.path = null; }
G.alTic.push(dt => {
  const k = G.K, m = Walk.monta; if (m) { if (!G.walking || !S().an.includes(m)) return baja(1); if (k.z < W + 1.5) { baja(1); return UI.toast(`${m.name} te espera en la cuadra`); } const d = Math.hypot(k.x - m.x, k.z - m.z); m.x = k.x; m.z = k.z; m.y = k.y; let e = k.ry - m.ry; e = Math.atan2(Math.sin(e), Math.cos(e)); m.ry += e * Math.min(1, dt * 10); m.mv = d > .01 ? 1 : 0; m.run = k.run; m.ph += d * 2.6; }
  for (const a of S().an) if (a.k === 'poni') { if (a.st === 'llama') { const dx = k.x - a.x, dz = k.z - a.z, d = Math.hypot(dx, dz); if (!G.walking || k.z < W || d > 60) { a.st = 'espera'; continue; } if (d < 2.4) { sube(a); continue; } const s = Math.min(d, 11 * dt); [a.x, a.z] = empuja(a.x + dx / d * s, a.z + dz / d * s, .5); a.y = groundH(a.x, a.z); a.ry = Math.atan2(dx, dz); a.mv = 1; a.run = 1; a.ph += s * 2.6; } if (a.st === 'espera' && !a.libreP) { a.mv = 0; a.eat = (S().time + a.id) % 12 > 5; if (a.z > W) a.y = groundH(a.x, a.z); if (!G.walking && libreC() || Math.hypot(k.x - a.x, k.z - a.z) > 70 && libreC()) { a.x = 62; a.z = W - 3; a.y = 0; a.st = 'vuelve'; a.path = null; } } }
});
G.alIni.push(() => { Walk.monta = null; G.K.mont = 0; if (!S().fauP) { S().fauP = 1; for (let i = 0; i < 3; i++) spawn('poni', { st: 'pueblo', x: 166 + i * 2, z: 246, hx: 168, hz: 247, name: 'Poni de Vado Largo' }); } for (const a of S().an) if (a.k === 'poni') { if (['monta', 'llama', 'espera', 'libre', 'suelto'].includes(a.st)) { a.st = 'espera'; if (!a.libreP) a.x = 58 + (a.id % 5) * 1.3; if (!a.libreP) a.z = W + 9 + (a.id % 3); a.y = groundH(a.x, a.z); } } });
G.alDia.push(() => { for (const r of cuadras()) { const L = inRoom(r), Q = L.filter(a => a.sz >= .9); if (Q.length > 1 && L.length < capOf(r) && Math.random() < .12) { const p = pick(Q), a = spawn('poni', { x: p.x, z: p.z, st: 'corral', room: r.id, sz: .5, name: pick(NP) + ' el Chico' }); a.sm = 1; a.ed = 0; a.tx = a.x; a.tz = a.z; emit('cria', a, p); } } });
G.alCtx.push((L, k) => { if (Walk.monta) { if (!L.length) L.push({ k: 'poni', n: 'Bajar del poni', i: 'poni' }); return; } const a = S().an.find(a => a.k === 'poni' && a.st === 'espera' && Math.hypot(a.x - k.x, a.z - k.z) < 3); if (a) L.push({ k: 'poni', n: 'Montar a ' + a.name, a, i: 'poni' }); else if (k.z > W + 2 && UI.app.coarse && mio() && L.length < 2) L.push({ k: 'poni', n: 'Llamar al poni', i: 'poni' }); });
export function montaPonis() { const a = UI.app; a.tecla.g = silba; a.haz.poni = q => { if (q.a && !Walk.monta) { S().monta = q.a.id; sube(q.a); } else silba(); }; }
