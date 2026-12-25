// Pueblos del valle: casas, vecinos, comercio, confianza, encargos y carretas
import { W, clamp, lerp, pick, emit, rnd, hash3 } from './util.js';
import { RES } from './data.js';
import { G, DAY } from './estado.js';
import { groundH, SITIOS, CAMINOS, CAMPOS, HUELLAS, camino, largo, WL, roadD, RIOP, PARAJES } from './valle.js';
import './modelos_parajes.js';
import { newLook } from './dwarves.js';

const S = () => G.S;
// v: lo que venden (existencias que reponen), c: lo que quieren (y cuánto les cabe). El precio sube si escasea
export const PUEBLOS = {
  vado: { n: 'Vado Largo', g: 'Gente alta y molinos', jefe: 'Benita la Molinera', d: 'Humanos. Viven del trigo y de cobrar por cruzar el río.', v: { seta: 40, guiso: 26, cerveza: 22, lana: 14, madera: 30 }, c: { queso: 26, lingote: 24, arma: 8, joya: 4, piedra: 160, carbon: 40 }, col: '#c96a3a', hum: 1, hola: ['¡Un rey enano! Cuidado con las vigas, que son… bah, da igual.', 'Buen queso el vuestro. ¿Queda?', 'Anoche oímos aullar cerca del vado.', 'El molino no para. Mi marido, sí.'] },
  marti: { n: 'Martillejo', g: 'Enanos libres', jefe: 'Ulfa Sinrey', d: 'Enanos que nunca quisieron rey. Metal bueno y opiniones, gratis.', v: { lingote: 26, hierro: 40, carbon: 40, arma: 9, plata: 14 }, c: { cerveza: 30, guiso: 30, gema: 10, joya: 5, lana: 20, madera: 30 }, col: '#4b5f86', hum: 0, hola: ['Aquí no nos inclinamos. Por la espalda, más que nada.', '¿Buscas brazos? Alguno hay con ganas de techo.', 'Esa barba la ha peinado alguien, ¿eh?', 'La forja no descansa. Nosotros, a ratos.'] },
  carri: { n: 'Los Carrizos', g: 'Pescadores sobre estacas', jefe: 'Nela Tresredes', d: 'Humanos del lago. Pescado, juncos y remedios que huelen fatal y funcionan.', v: { guiso: 34, remedio: 10, agua: 60, seta: 20, gema: 3 }, c: { lana: 26, hierro: 24, madera: 34, cerveza: 24, carbon: 30, queso: 18 }, col: '#3f7f86', hum: 1, hola: ['No pises esa red. Esa tampoco.', 'El lago habla de noche. Sobre todo se queja.', 'Para la fiebre, remedio de junco. Para el sabor, nada.', '¿Sabes nadar? Ya, eso pensaba.'] },
};
export const VIEJO = { torre: { n: 'Torre Rota', d: 'Fue una torre de vigía. Ahora duermen en ella los trasgos y algo más grande.' } };

// ---------- Trazado de casas ----------
export const CASAS = [], MUROS = []; const luces = []; export const MOLINO = [];
const pon = (m, x, z, r = 0, s = 1, o = {}) => { CASAS.push({ m, x, z, r, s, ...o }); if (o.box) { const [w, d] = o.box; MUROS.push({ x, z, r, w: w * s / 2, d: d * s / 2, R: Math.hypot(w, d) * s / 2 }); HUELLAS.push({ x, z, w: w * s, d: d * s, r }); } if (o.rad) MUROS.push({ x, z, c: o.rad * s, R: o.rad * s }); };
const casaA = (k, x, z, r) => { const D = { v_casa: [4.9, 5.9, 3.6, 4.4], v_casa2: [5.3, 8.7, 4.2, 5], v_granero: [6.5, 8.9, 4.8, 5.4], v_molino: [5.7, 6.7, 4.2, 6.4] }[k]; pon(k, x, z, r, 1, { box: [D[0], D[1]], som: [D[2], D[3]] }); }, farol = (x, z, r = 0) => { pon('farol', x, z, r, 1.05, { c: [1, .46, .1], rad: .2 }); luces.push({ x, y: groundH(x, z) + 2.35, z, i: 1.9 }); };
const hacia = (x, z, a, b) => Math.atan2(a - x, b - z);
{ // Vado Largo
  const { x: X, z: Z } = SITIOS.vado, A = (dx, dz) => hacia(X + dx, Z + dz, X, Z); for (const [k, dx, dz, r] of [['v_casa', -14, -9], ['v_casa2', -17, 5], ['v_casa', -8, 15], ['v_casa', 4, 17, 3], ['v_casa2', 6, -16], ['v_casa', -5, -18], ['v_granero', 20, -9, -1.35]]) casaA(k, X + dx, Z + dz, r ?? A(dx, dz)); { let b = null; for (let k = 0; k < 60; k++) { const p = RIOP[k * 2 % RIOP.length], d = Math.hypot(p[0] - X - 15, p[1] - Z - 14); if (!b || d < b[2]) b = [p[0], p[1], d]; } const dx = X + 14 - b[0], dz = Z + 12 - b[1], l = Math.hypot(dx, dz), mx = b[0] + dx / l * 10.5, mz = b[1] + dz / l * 10.5, r = Math.atan2(dz, -dx); casaA('v_molino', mx, mz, r); MOLINO.push(b[0] + dx / l * 6.9, WL + 1.75, b[1] + dz / l * 6.9, r); }
  pon('v_pozo', X, Z, .3, 1, { rad: 1 }); for (const [dx, dz] of [[-5, -4.5], [5, -5], [5.5, 5], [-6, 6]]) farol(X + dx, Z + dz); for (const [dx, dz, r, c] of [[7, 0, -1.57, '#c96a3a'], [6, 9, -2.2, '#4f8a5b'], [-1, -9, .1, '#b98a2a']]) pon('puesto', X + dx, Z + dz, r, 1, { c, rad: 1.1 }); pon('v_senal', X - 13, Z - 2.5, .4, 1, { rad: .3 }); for (const [dx, dz, m] of [[9, -1.5, 'saco'], [9.4, -.3, 'barril'], [-10, 10, 'fardo'], [15, -3, 'fardo'], [16.4, -2, 'fardo'], [8, 11, 'caja'], [-12, 12, 'barril']]) pon(m, X + dx, Z + dz, dx, 1, { rad: .5 });
  for (const [a, b, w, d, r] of CAMPOS.slice(0, 3)) { const c = Math.cos(r), s = Math.sin(r); for (const [sx, sz, L, ry] of [[0, -1, w, 0], [0, 1, w, 0], [-1, 0, d, 1], [1, 0, d, 1]]) for (let k = -L / 2 + 1; k < L / 2; k += 2.05) { if (sz === 1 && Math.abs(k) < 2) continue; const lx = ry ? sx * w / 2 : k, lz = ry ? k : sz * d / 2; pon('v_valla', a + lx * c + lz * s, b - lx * s + lz * c, r + (ry ? 1.571 : 0)); } pon('v_espanta', a, b, r + .4, 1, { rad: .3 }); }
}
{ // Martillejo
  const { x: X, z: Z } = SITIOS.marti; for (const [dx, dz, s] of [[-13, -8, 1], [-15, 5, 1.05], [-4, 14, .95], [7, 13, 1], [-3, -15, 1.05]]) pon('d_casa', X + dx, Z + dz, hacia(X + dx, Z + dz, X, Z), s, { rad: 3.4, som: [3.4, 3.4] }); pon('d_torre', X + 13, Z - 9, -1, 1, { rad: 2.2, som: [2.1, 7.5] }); pon('d_forja', X + 9, Z + 2, -1.57, 1, { box: [4.8, 4], som: [2.6, 3] }); luces.push({ x: X + 8, y: 7, z: Z + 2, i: 2.4, dia: 1 }); pon('est_ancestro', X, Z, 1.2, 2.2, { c: '#8f8b84', rad: .5 }); pon('ped_grande', X, Z, 0, 1.1, { c: '#7d7972' }); for (const [dx, dz] of [[-5, -3], [4, -5], [3, 7]]) farol(X + dx, Z + dz); for (const [dx, dz, m] of [[5, 6, 'caja'], [6.2, 5.4, 'barril'], [-7, 1, 'carretilla'], [13, 4, 'caja'], [12, 6, 'barril']]) pon(m, X + dx, Z + dz, dx, 1, { rad: .5 }); pon('puesto', X - 3, Z + 6, 2.8, 1, { c: '#4b5f86', rad: 1.1 }); for (const c of CAMPOS.slice(3)) pon('v_espanta', c[0], c[1], .5, 1, { rad: .3 });
}
{ // Los Carrizos: media aldea sobre el agua
  const { x: X, z: Z } = SITIOS.carri; const agua = { y: WL }; for (const [dx, dz, r] of [[-13, 15, .5], [-3, 21, 0], [9, 18, -.3], [18, 11, -.8]]) { pon('p_choza', X + dx, Z + dz, Math.PI + r, 1, { ...agua }); luces.push({ x: X + dx, y: WL + 2.6, z: Z + dz - 3, i: 1.5 }); } pon('p_choza', X - 12, Z - 4, 1.1, 1, { y: groundH(X - 12, Z - 4) - 1, rad: 2.6 }); pon('p_choza', X + 13, Z - 7, -1.3, 1, { y: groundH(X + 13, Z - 7) - 1, rad: 2.6 });
  for (let k = 0; k < 4; k++) pon('p_muelle', X - 1 + k * .1, Z + 9.5 + k * 3.7, 0, 1, agua); for (let k = 0; k < 3; k++) pon('p_muelle', X + 3.4 + k * 3.7, Z + 15.6, 1.571, 1, agua); for (let k = 0; k < 2; k++) pon('p_muelle', X - 4.6 - k * 3.7, Z + 14.4, 1.571, 1, agua); for (const [dx, dz, r] of [[3, 12, .1], [-5, 19, 1.2], [14, 22, 2.4]]) pon('p_barca', X + dx, Z + dz, r, 1, { y: WL - .25 }); for (const [dx, dz, r] of [[-7, 2, .3], [8, 1, -.4]]) pon('p_red', X + dx, Z + dz, r, 1, { rad: .7 }); for (const [dx, dz, r] of [[-5, -6, .2], [4, -8, 1.4]]) pon('p_peces', X + dx, Z + dz, r, 1, { rad: .6 }); for (const [dx, dz] of [[-3, -1], [4, 3]]) farol(X + dx, Z + dz); pon('puesto', X + 5, Z - 3, -1, 1, { c: '#3f7f86', rad: 1.1 });
}
{ // Torre Rota
  const { x: X, z: Z } = SITIOS.torre; pon('t_torre', X + 4, Z + 4, -2.4, 1, { som: [4.6, 9] }); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283 - 2.4; if (Math.abs(k) < 1) continue; MUROS.push({ x: X + 4 + Math.sin(a) * 4.2, z: Z + 4 + Math.cos(a) * 4.2, c: 1, R: 1 }); } for (const [dx, dz, r] of [[-10, 3, .4], [-7, 12, 2], [9, -9, 1.2], [-4, -12, 2.8]]) pon('t_tienda', X + dx, Z + dz, hacia(X + dx, Z + dz, X - 3, Z), 1.1, { rad: 1.7, som: [1.6, 2.3] }); for (const [dx, dz, r] of [[14, 6, 1], [-14, -5, .3], [2, 15, 1.7]]) pon('t_muro', X + dx, Z + dz, r, 1, { rad: 1.6 }); for (const [dx, dz] of [[-12, -10], [-3, -17], [12, -4]]) pon('t_totem', X + dx, Z + dz, dx * .2, 1, { rad: .3 }); pon('hoguera', X - 3, Z, 0, 1.2, { rad: .8 }); luces.push({ x: X - 3, y: 9.2, z: Z, i: 3, dia: 1 });
}
pon('v_senal', 74.5, 224, .3, 1.1, { rad: .3 }); farol(66, 222); { const [x, z] = [152, 274]; pon('v_senal', x, z, -1.2, 1, { rad: .3 }); }
// ---------- Parajes de aventura ----------
{ // La Barba Colgante, posada
  const { x: X, z: Z } = PARAJES.posada; casaA('v_casa2', X - 1, Z - 7, 0); casaA('v_granero', X + 9, Z - 4, -1.2); pon('cartel', X + 3.6, Z - 1.2, .5, 1, { rad: .3 }); pon('tablon', X - 5.4, Z - .6, .35, 1, { rad: .8 }); for (const [a, b] of [[-3.4, 1.4], [4.6, 4.4], [-8.5, -3]]) farol(X + a, Z + b); for (const [a, b, m] of [[1.8, -2.2, 'barril'], [2.7, -2.5, 'barril'], [-4.4, -3.2, 'caja'], [6.2, 1.2, 'fardo'], [7.3, 1.9, 'fardo']]) pon(m, X + a, Z + b, a, 1, { rad: .5 }); pon('puesto', X - 8, Z + 3, 1.1, 1, { c: '#8b3a2a', rad: 1.1 });
}
{ // Torre torcida de Brumelda
  const { x: X, z: Z } = PARAJES.maga; pon('m_torre', X, Z - 4, 0, 1, { rad: 2.7, som: [2.6, 8] }); pon('caldero', X + 3.6, Z + 1.6, 0, 1, { rad: .7 }); luces.push({ x: X + 3.6, y: groundH(X + 3.6, Z + 1.6) + 1, z: Z + 1.6, i: 1.6 }); luces.push({ x: X, y: groundH(X, Z) + 5, z: Z - 1, i: 1.6 }); for (const [a, b, r] of [[-5, 1, .4], [-3.8, 3.6, 1.4]]) pon('menhir', X + a, Z + b, r, .5, { rad: .4 }); farol(X - 2.6, Z + .4);
}
{ // Túmulos de los Callados
  const { x: X, z: Z } = PARAJES.tumulos; for (const [a, b, s] of [[-8, -5, 1], [7, -8, 1.15], [9, 5, .95], [-6, 8, 1.05]]) pon('tumulo', X + a, Z + b, hacia(X + a, Z + b, X, Z), s, { rad: 2.6, som: [3, 3] }); for (let k = 0; k < 9; k++) { const a = k * .7 + .3, r = 4.5 + (k % 3) * 2.2; pon('lapida', X + Math.sin(a) * r, Z + Math.cos(a) * r, a + 3, .9 + (k % 3) * .12, { rad: .3 }); } pon('huesos', X + 2, Z + 2.5, 1); pon('altarP', X, Z, .4, .9, { rad: 1 });
}
{ // Círculo de piedras
  const { x: X, z: Z } = PARAJES.circulo; for (let k = 0; k < 9; k++) { const a = k * .698; if (k === 0) continue; pon('menhir', X + Math.sin(a) * 7.4, Z + Math.cos(a) * 7.4, a + 3.14, .85 + (k % 3) * .14, { rad: .8, som: [.9, 3] }); } pon('altarP', X, Z, 0, 1, { rad: 1.1 });
}
{ // Cubil helado
  const { x: X, z: Z } = PARAJES.cubil; pon('guarida', X + 5, Z - 11, hacia(X + 5, Z - 11, X, Z), 1.3, { rad: 3.4 }); for (const [a, b, r] of [[-6, 3, 1], [4, 7, 2.2], [-9, -6, .3], [8, 1, 1.7]]) pon('huesos', X + a, Z + b, r, 1.2); for (const [a, b, s] of [[-12, 2, .8], [11, 9, .7], [-7, 11, .6]]) pon('menhir', X + a, Z + b, a, s, { rad: .7 });
}
{ // Campamento de guerra
  const { x: X, z: Z } = PARAJES.campa; for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; if (k === 11 || k === 12) continue; pon('empalizada', X + Math.sin(a) * 15.5, Z + Math.cos(a) * 15.5, a, 1.12, { rad: 1.7 }); } for (const [a, b] of [[-8, -7], [8, -8], [10, 3], [-9, 6], [2, 10]]) pon('t_tienda', X + a, Z + b, hacia(X + a, Z + b, X, Z), 1.05, { rad: 1.6, som: [1.5, 2.2] }); pon('trono_t', X + 1, Z - 9.5, 0, 1, { rad: 1.2 }); pon('hoguera', X, Z, 0, 1.1, { rad: .8 }); luces.push({ x: X, y: groundH(X, Z) + 1.6, z: Z, i: 2.8 }); for (const [a, b] of [[-3, -9], [5, -10]]) pon('t_totem', X + a, Z + b, a * .2, 1, { rad: .3 });
}
{ // Boca de la mina Barbahúmeda
  const { x: X, z: Z } = PARAJES.barba; pon('bocamina', X - 6, Z - 5, hacia(X - 6, Z - 5, X + 2, Z + 1), 1.2, { rad: 3 }); farol(X - 1, Z - 3.6); farol(X - 6.5, Z + 1); for (const [a, b, m] of [[1, -5, 'carretilla'], [-8, 2, 'caja'], [-7, 3, 'barril'], [3, 2.5, 'caja']]) pon(m, X + a, Z + b, a, 1, { rad: .5 }); pon('d_casa', X + 7, Z - 4, hacia(X + 7, Z - 4, X, Z), .85, { rad: 3, som: [3, 3] });
}
export const LUCES = luces;
// Choque contra casas y muros: empuja fuera
const cel = new Map(), CC = 10; for (const m of MUROS) for (let a = Math.floor((m.x - m.R - 1) / CC); a <= Math.floor((m.x + m.R + 1) / CC); a++) for (let b = Math.floor((m.z - m.R - 1) / CC); b <= Math.floor((m.z + m.R + 1) / CC); b++) { const k = a * 1000 + b; (cel.get(k) || cel.set(k, []).get(k)).push(m); }
export function empuja(x, z, r = .35) { for (const m of cel.get(Math.floor(x / CC) * 1000 + Math.floor(z / CC)) || []) { const dx = x - m.x, dz = z - m.z; if (m.c) { const d = Math.hypot(dx, dz), R = m.c + r; if (d < R && d > .001) { x = m.x + dx / d * R; z = m.z + dz / d * R; } continue; } const c = Math.cos(m.r), s = Math.sin(m.r), u = dx * c - dz * s, v = dx * s + dz * c, U = m.w + r, V = m.d + r; if (Math.abs(u) < U && Math.abs(v) < V) { let a = u, b = v; if (U - Math.abs(u) < V - Math.abs(v)) a = Math.sign(u) * U; else b = Math.sign(v) * V; x = m.x + a * c + b * s; z = m.z - a * s + b * c; } } return [x, z]; }
// Pasarelas de Los Carrizos: se anda por encima del agua
const PAS = CASAS.filter(c => c.m === 'p_muelle').map(c => ({ x: c.x, z: c.z, w: c.r ? 1.95 : 1.05, d: c.r ? 1.05 : 1.95 })), CHO = CASAS.filter(c => c.m === 'p_choza'); export const tabla = (x, z) => { for (const p of PAS) if (Math.abs(x - p.x) < p.w && Math.abs(z - p.z) < p.d) return WL + 1.22; for (const c of CHO) if (Math.abs(x - c.x) < 2.4 && Math.abs(z - c.z) < 2.5) return (c.y ?? 0) + 1.22; return null; };
