// El rey pelea: armas con carácter, escudo, aguante, esquiva, armadura por piezas y reliquias
import { W, clamp, pick, emit } from './util.js';
import { ARMAS, EQUIPO, RELIQUIAS } from './data.js';
import { G } from './estado.js';
import { MON, golpea } from './monstruos.js';
import { suelta } from './bloques.js';

const rey = () => G.S.rey, say = (t, s) => emit('toast', t, s);
export const Lu = { ag: 100, cub: 0, cubT: 0, cubK: 0, roto: 0, esq: 0, ex: 0, ez: 0, combo: 0, cT: 0, zoom: 0, relT: {}, pide: 0 };

// ---------- Armadura y mejoras ----------
export const METAL = ['', 'de hierro', 'de acero', 'de lunaplata'];
const DEF = { coraza: [0, .34, .42, .5], yelmo: [0, .07, .1, .13], grebas: [0, .05, .08, .11] };
export const PIEZAS = ['yelmo', 'coraza', 'grebas', 'escudo'];
export const defensa = () => { const r = rey(); let d = 0; for (const k in DEF) d += DEF[k][r[k] || 0]; return Math.min(.86, (d => G.efecto && G.efecto('corteza') ? 1 - (1 - d) * .5 : d)(Math.min(.78, d + (G.rel('escama') ? .12 : 0)))); };
export const parada = () => [0, .65, .76, .86][rey().escudo || 0];
export const costePieza = (k, n) => { const b = EQUIPO[k].c, m = n === 1 ? 1 : n === 2 ? 1.8 : 1, c = {}; for (const q in b) c[q] = Math.ceil(b[q] * m); if (n === 2) c.carbon = 8; if (n === 3) c.luna = { yelmo: 3, coraza: 6, grebas: 3, escudo: 4 }[k]; return c; };
export const costeFilo = (k, n) => n === 1 ? { lingote: 4, carbon: 4 } : n === 2 ? { lingote: 8, plata: 4, gema: 1 } : { lingote: 8, luna: 3, gema: 3 };
export const danoArma = k => ARMAS[k].d * (1 + .25 * ((rey().niv || {})[k] || 0)) * (k === 'hacha' && G.rel('abuela') ? 1.35 : 1);

// ---------- Reliquias ----------
G.rel = k => G.S && G.S.rel && G.S.rel.pues.includes(k) ? 1 : 0;
G.ganaRel = k => { const r = G.S.rel; if (r.list.includes(k)) return; r.list.push(k); if (r.pues.length < 3) r.pues.push(k); emit('reliquia', k); };
export const activa = () => G.S.rel.pues.find(k => RELIQUIAS[k].cd);
export function usaRel(Walk) {
  const k = activa(); if (!k) return say('No llevas ninguna reliquia que se use', 'Se consiguen en aventuras y se eligen en la Bolsa.'); const q = RELIQUIAS[k], t = Lu.relT[k] || 0; if (t > 0) return say(`${q.n}: aún descansa`, `Faltan ${Math.ceil(t)} segundos.`);
  const c = G.K, V = G.mon.filter(m => m.st !== 'muere' && !m.hondo); Lu.relT[k] = q.cd; Walk.act = 0;
  if (k === 'trueno') { const fx = Math.sin(Walk.yaw), fz = Math.cos(Walk.yaw), L = V.filter(m => { const x = m.x - c.x, z = m.z - c.z, l = Math.hypot(x, z); return l < 17 && (x * fx + z * fz) / (l || 1) > .7; }).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, 5); emit('rayo', c, L); for (const m of L) { golpea(m, 14, c, 1.4); m.atur = MON[m.m].peso === 0 ? 0 : 1; } }
  if (k === 'escarcha') { let n = 0; for (const m of V) if (Math.hypot(m.x - c.x, m.z - c.z) < 11) { m.atur = MON[m.m].peso === 0 ? 1 : 4.5; m.hielo = 4.5; n++; } emit('escarcha', c, n); }
  if (k === 'farolito') { rey().hp = Math.min(20, rey().hp + 9); for (const d of G.S.dw) if (Math.hypot(d.x - c.x, d.z - c.z) < 12) { d.hp = 30; if (d.mq === 'herida') d.mal = 0; } emit('cura', c); }
  Walk.sw = 0;
}

// ---------- Cubrirse y esquivar ----------
const FILO = ['pico', 'hacha', 'espada', 'maza', 'lanza']; // con estas en la mano, el escudo va en la otra
export const cubrible = it => rey().escudo > 0 && FILO.includes(it);
export function esquiva(Walk, mx, my) {
  if (Lu.esq > 0 || Lu.ag < 22 || Walk.sit || !Walk.sue) return; const s = Math.sin(Walk.yaw), c = Math.cos(Walk.yaw), l = Math.hypot(mx, my); if (l < .2) { mx = 0; my = 1; } else { mx /= l; my /= l; }
  Lu.ex = -my * s - mx * c; Lu.ez = -my * c + mx * s; Lu.esq = .3; Lu.ag -= 22; Lu.agT = .7; emit('esquiva');
}
export function luchaTick(Walk, it, dt) {
  Lu.cT = Math.max(0, Lu.cT - dt); if (Lu.cT <= 0) Lu.combo = 0; Lu.esq = Math.max(0, Lu.esq - dt); Lu.roto = Math.max(0, Lu.roto - dt); Lu.agT = Math.max(0, (Lu.agT || 0) - dt); for (const k in Lu.relT) Lu.relT[k] = Math.max(0, Lu.relT[k] - dt);
  const on = (Lu.pide || Walk.keys.c) && cubrible(it) && Lu.roto <= 0 && !Walk.sit; if (on) Lu.cubT += dt; else Lu.cubT = 0; Lu.cub = on ? 1 : 0; Lu.cubK = clamp(Lu.cubK + (on ? dt : -dt) * 8);
  if (Lu.agT <= 0) Lu.ag = Math.min(100, Lu.ag + dt * (on ? 9 : 26) * (G.efecto('liebre') ? 2.2 : 1)); Lu.zoom = clamp(Lu.zoom + ((Lu.pide || Walk.keys.c) && it === 'ballesta' ? dt : -dt) * 6);
  const k = G.K; k.esc0 = rey().escudo && FILO.includes(it) ? 1 : 0; k.arm = rey().coraza || 0;
}

// ---------- Recibir ----------
G.danoRey = (n, m) => {
  const r = rey(), k = G.K, Walk = G.Walk; if (!G.walking || k.inv > 0 || r.hp <= 0) return; if (Lu.esq > 0 && m) { emit('esquivado', m); k.inv = .25; return; } Lu.calma = 0;
  if (m && Lu.cub) {
    const a = Math.atan2(m.x - k.x, m.z - k.z) - Walk.yaw; if (Math.cos(a) > .1) {
      const g = MON[m.m] && MON[m.m].peso === 0; if (Lu.cubT < .34 && !g) { m.atur = 1.7; m.gp = 1; m.pega = 0; Lu.ag = Math.min(100, Lu.ag + 12); Lu.combo = 2; Lu.cT = 2.2; k.inv = .3; emit('parada', m, 1); return; }
      Lu.ag -= n * (7 - r.escudo * 1.4); Lu.agT = .9; n *= 1 - parada(); emit('parada', m, 0); if (Lu.ag <= 0) { Lu.ag = 0; Lu.roto = 1.8; emit('guardaRota'); } if (n < .8) { k.inv = .25; return; }
    }
  }
  n = Math.max(.5, n * (1 - defensa())); r.hp = Math.max(0, r.hp - n); k.inv = .5; Walk.sh = .35;
  if (m) { const a = Math.atan2(k.x - m.x, k.z - m.z), big = m.m === 'ojo' || m.m === 'oso' || m.m === 'sierpe'; Walk.empuja(Math.sin(a) * (big ? 1.6 : .45), Math.cos(a) * (big ? 1.6 : .45), big); }
  emit('reyDano', n, m); if (r.hp <= 0 && G.rel('anillo') && !(Lu.relT.anillo > 0)) { r.hp = 6; Lu.relT.anillo = 300; k.inv = 2; emit('revive'); return; } if (r.hp <= 0) emit('reyCae', m);
};

// ---------- Pegar ----------
export function tajoA(Walk, it, m0) { // golpea al objetivo y a quien pille el barrido
  const a = ARMAS[it] || { d: 1, t: .4, al: 2.6 }, k = G.K; if (Walk.cdg > 0) return; Lu.combo = Lu.cT > 0 ? Lu.combo + 1 : 1; Lu.cT = a.t + .75; const fin = Lu.combo >= 3; if (fin) Lu.combo = 0; Walk.cdg = a.t * (fin ? 1.25 : .92); Walk.gira = Lu.combo % 2 ? 1 : -1;
  const salto = Walk.vy < -1, corre = k.an === 'walk' && k.run, cr = salto || fin; let d = danoArma(it) * (salto ? 1.5 : 1) * (fin ? 1.6 : 1) * (it === 'lanza' && corre ? 1.7 : 1) * (Walk.monta ? 1.25 : 1) * (G.free() ? 2.5 : 1) * (G.pocion > 0 ? 1.4 : 1);
  const fx = Math.sin(Walk.yaw), fz = Math.cos(Walk.yaw), L = [m0]; if (a.max) for (const m of G.mon) { if (m === m0 || m.st === 'muere' || m.hondo || L.length >= a.max + (fin ? 1 : 0)) continue; const x = m.x - k.x, z = m.z - k.z, l = Math.hypot(x, z); if (l < a.al + MON[m.m].r && Math.abs(m.y - k.y) < 2 && (x * fx + z * fz) / (l || 1) > (a.arco ?? .3)) L.push(m); }
  L.forEach((m, i) => { golpea(m, d * (i ? .6 : 1), k, it === 'maza' ? 1.9 : fin ? 1.5 : 1); if (it === 'maza' && m.st !== 'muere' && MON[m.m].peso !== 0 && (fin || Math.random() < .45)) m.atur = Math.max(m.atur || 0, m.m === 'ojo' ? .5 : 1.1); if (G.rel('colmillo') && m.st !== 'muere' && Math.random() < .16) { m.atur = MON[m.m].peso === 0 ? .4 : 1.8; m.hielo = 1.8; } suelta(m.x, m.y + MON[m.m].h * .6, m.z, m.m === 'callado' ? '#dcd3bd' : '#8a2a20', cr ? 5 : 2, .07); }); emit('golpe', m0, cr, fin);
}
export function cuida(dt) { const r = rey(), k = G.K; if (k.inv > 0) k.inv -= dt; Lu.calma = (Lu.calma || 0) + dt; if (G.pocion > 0) G.pocion -= dt; if (Lu.calma > 9 && r.hp > 0 && r.hp < 20) r.hp = Math.min(20, r.hp + dt * (G.rel('broche') ? 1.1 : .45)); }
export function luchaInit() { const s = G.S; s.rey.niv = s.rey.niv || {}; for (const k of [...PIEZAS, 'espada', 'lanza']) s.rey[k] = s.rey[k] || 0; s.rel = s.rel || { list: [], pues: [] }; s.rel.list = s.rel.list.filter(k => RELIQUIAS[k]); s.rel.pues = s.rel.pues.filter(k => RELIQUIAS[k]); Lu.ag = 100; Lu.relT = {}; Lu.pide = 0; G.pocion = 0; G.fle = []; }
