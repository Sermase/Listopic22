// Gente con nombre: quién es, dónde está y cómo se habla con ella
import { W, TS, N, idx, clamp, pick, emit, rnd, esc } from './util.js';
import { G, DAY } from './estado.js';
import { VEC } from './comarca.js';
import { PARAJES, SITIOS, groundH } from './valle.js';
import { PUEBLOS, tabla } from './pueblos.js';
import { walkable } from './world.js';
import { newLook } from './dwarves.js';
import { UI, $, click, bind, cost } from './ui.js';
import { sfxPlay } from './audio.js';
import { ic } from './icons.js';

const S = () => G.S, rand = { f: Math.random, i: (a, b) => a + Math.floor(Math.random() * (b - a + 1)), r: (a, b) => a + Math.random() * (b - a), pick, chance: p => Math.random() < p };
// hum: gente alta. en: paraje y desplazamiento. si: cuándo se la ve
export const PER = {
  groa: { n: 'Groa Cejabrava', q: 'Consejera y aguafiestas', f: 1, dentro: 1, kit: 'escriba', cl: '#5a4a6a', hair: 5, hc: 6, cano: .8, hola: ['Majestad. Hay cosas que hacer y tú vas en zapatillas.', 'He visto reyes peores. Dos.', 'Habla. Que lo apunto y luego lo niego.'] },
  mila: { n: 'Mila Dosjarras', q: 'Posadera de La Barba Colgante', f: 1, en: ['posada', -1, -1.4], kit: 'tabernero', cl: '#9a4a36', hair: 4, hc: 1, hola: ['Pasa, que se enfría. La puerta, digo. El guiso ya está frío.', 'Aquí se sabe todo. Y lo que no, se inventa con cariño.', '¿Cama, cena o cotilleo? El tercero va incluido.'] },
  runa: { n: 'Runa Colmillo', q: 'Cazadora', f: 1, en: ['posada', 6.4, 5.4], kit: 'cazadora', cl: '#4f6a3a', hair: 6, hc: 3, tool: 'ballesta', hola: ['Habla bajo. Espantas la cena.', 'He seguido huellas más grandes que tú. No es difícil.', 'El bosque no es malo. Solo tiene hambre.'] },
  maga: { n: 'Brumelda Tresnieblas', q: 'Maga, dice ella', f: 1, en: ['maga', 1.9, 1.2], kit: 'maga', cl: '#4a3d78', hair: 8, hc: 6, cano: 1, hola: ['Te esperaba ayer. O mañana. El tiempo es un muelle flojo.', 'No toques el caldero. No por ti: por él, que es tímido.', 'La magia es cocina con más explosiones.'] },
  osorio: { n: 'Osorio Hablapoco', q: 'Guarda de los Túmulos', f: 0, en: ['tumulos', 2.6, 6.6], kit: 'escriba', cl: '#6a6a72', beard: 0, hc: 6, cano: 1, tool: 'farol', hola: ['¡Por fin alguien vivo! Siéntate, que tengo once años de conversación atrasada.', 'Ellos no contestan. Yo les hablo igual. Es lo educado.', 'Aquí descansan los Callados. Bueno, descansaban.'] },
  grik: { n: 'Grik', q: 'Trasgo que sabe leer', f: 0, en: ['circulo', 2.4, 1.6], kit: 'trasgo', cl: '#5a4a6a', trasgo: 1, si: () => paso('grik') !== null || hecha('molino') && !hecha('grik'), hola: ['¡No pegues! ¡Grik lee! ¡Lee MUCHO!', '«Tra-ta-do de se-tas». ¡Final muy triste!', 'Barbas grandes, corazón grande. ¿No? Bueno. Barbas grandes.'] },
  tello: { n: 'Tello Zurrapa', q: 'El marido del molino', f: 0, hum: 1, en: ['circulo', -1.6, 1.8], kit: 'vecino', cl: '#8a6a4a', beard: 5, si: () => ['molino'].some(k => paso(k) !== null && paso(k) >= 1 && paso(k) <= 3), hola: ['¿Se han ido? ¿Seguro que se han ido?', 'Yo solo quería una noche de silencio. Una.'] },
  dorin: { n: 'Dorin Goteras', q: 'Último de Barbahúmeda', f: 0, en: ['barba', 1, 1], kit: 'minero', cl: '#4a6a7a', beard: 2, hc: 5, cano: .5, hola: ['Cuidado con el charco. Y con ese. Todo esto era una mina.', 'Cavamos hondo. Cavamos mal. Encontramos el lago. Desde abajo.'] },
  brisa: { n: 'Brisa Goteras', q: 'Heredera de Barbahúmeda', f: 1, en: ['posada', -3.2, 3.4], kit: 'joyero', cl: '#2f6f7a', hair: 7, hc: 2, si: () => paso('heredera') !== null && paso('heredera') >= 3, hola: ['Friego jarras. No soy nadie. Deja de mirarme el anillo.', 'Una mina ahogada no necesita reina. Necesita un tapón.'] },
  fermin: { n: 'Fermín Remolargo', q: 'Barquero', f: 0, hum: 1, en: [null, SITIOS.carri.x + 1.4, SITIOS.carri.z + 7.4], kit: 'pescador', cl: '#3f6a70', beard: 3, hola: ['Cruzo gente. Enanos, cobro doble: pesáis triple.', 'El lago tiene días. Hoy tiene uno de esos.'] },
};
for (const id in PER) PER[id].id = id;
const paso = k => G.paso ? G.paso(k) : null, hecha = k => G.hecha ? G.hecha(k) : false;
export const JEFE = { vado: 'benita', marti: 'ulfa', carri: 'nela' }, TIT = { benita: 'Molinera y alcaldesa de Vado Largo', ulfa: 'Portavoz de Martillejo, que no jefa', nela: 'Capitana de Los Carrizos' };
export const quien = id => VEC.find(v => v.pid === id); export const nomP = id => { const v = quien(id); return v ? v.name : id; };
const vestida = new Map();
G.alIni.push(() => {
  for (let i = VEC.length - 1; i >= 0; i--) if (VEC[i].per) VEC.splice(i, 1); let n = 0;
  for (const id in PER) {
    const q = PER[id]; let L = vestida.get(id); if (!L) { const o = newLook(rand); L = { ...o, f: q.f, beard: q.f ? 7 : q.beard ?? 1, hair: q.hair ?? (q.f ? 4 : 1), hc: q.hc ?? o.hc, s: 1, w: q.hum ? .8 : 1 }; vestida.set(id, L); }
    const v = { per: id, pid: id, i: 100 + n, x: 0, z: 0, y: 0, ry: 0, ph: n, an: 'idle', w: 1, mood: 70, traits: [], id: 9500 + n++, look: L, role: q.kit, name: q.n, cl: q.cl, esc: q.hum ? 1.2 : 1, cano: q.cano || 0, tool: q.tool };
    if (q.trasgo) Object.assign(v, { look: { ...L, beard: 7, hair: 0, w: .78 }, cab: 'headT', piel: '#8aa36a', esc: .8, gorro: '#5a4a8a', tool: 'libro' });
    if (q.dentro) { let b = null; for (let z = 57; z < 62; z++) for (let x = 28; x < 37; x++) { const i = idx(x, z); if (walkable(G.M, x, z) && !(G.M.solid && G.M.solid[i])) { const d = Math.abs(x - 33.4) + Math.abs(z - 59) * .7; if (!b || d < b[2]) b = [x, z, d]; } } const c = b || [32, 60]; v.x = (c[0] + .72) * TS; v.z = (c[1] + .5) * TS; v.ry = -.9; }
    else { const [p, dx, dz] = q.en, o = p ? PARAJES[p] : { x: 0, z: 0 }; v.x = o.x + dx; v.z = o.z + dz; v.ry = 0; }
    v.r0 = v.ry; VEC.push(v);
  }
});
export function mueveP(v, dt, c) { // lo llama la comarca para cada persona
  const q = PER[v.per]; v.on = !q.si || !!q.si(); v.ver = v.on && !v.fuera && Math.hypot(v.x - c.x, v.z - c.z) < 120; if (!v.ver) return; const t = v.z > W ? tabla(v.x, v.z) : null, g = v.z > W ? groundH(v.x, v.z) : 0; v.y = t !== null && t > g ? t : g; const k = G.K, d = G.walking ? Math.hypot(k.x - v.x, k.z - v.z) : 99, a = d < 7 ? Math.atan2(k.x - v.x, k.z - v.z) : v.r0; let e = a - v.ry; e = Math.atan2(Math.sin(e), Math.cos(e)); v.ry += e * Math.min(1, dt * 4); v.oye = Math.max(0, (v.oye || 0) - dt); v.an = v.oye > 0 ? 'hablar' : 'idle';
}

// ---------- Conversación ----------
// Un nodo es { t: texto, o: [{ t, f, c, i }] }. f devuelve otro nodo, o nada para despedirse
let act = null;
export function charla(v, n) {
  if (typeof n === 'function') n = n(); if (!n) { act = null; return UI.closeModal(); } act = v; v.oye = 4; const q = PER[v.per], tit = q ? q.q : TIT[v.pid] || v.tit || (v.v ? PUEBLOS[v.v].n : ''), O = (n.o || []).filter(Boolean); if (!O.length) O.push({ t: 'Adiós' }); let img = ''; try { img = UI.app.portrait(v); } catch { }
  const html = `<div class="charla"><img class="ret g" alt="" src="${img}"><div><h2>${esc(v.name)}</h2><small>${esc(tit)}</small></div></div><p class="dice">${n.a ? `<i>${esc(n.a)}</i> ` : ''}${esc(n.t)}</p><div class="ops1">${O.map((o, i) => `<button class="bot ${i && !o.fuerte ? 'sec' : ''}" data-k="${i}" ${o.c && !G.can(o.c) ? 'disabled' : ''}>${o.i ? ic(o.i) : ''}${esc(o.t)}${o.c ? cost(o.c) : ''}</button>`).join('')}</div>`;
  const pon = m => bind(m, '.ops1 .bot', (b, k) => { const o = O[+k]; if (o.c && !G.cat('Aventuras', () => G.pay(o.c))) { sfxPlay('no'); return; } const r = o.f ? o.f() : null; if (r === false) return; charla(v, r); }), m = $('modal');
  if (!m.hidden && m.querySelector('.charla')) { m.querySelector('.losa').innerHTML = html; sfxPlay('clic', .5); pon(m); } else { sfxPlay('clic', .5); UI.modal(html, pon); }
}
export const fin = (t, extra) => ({ t, o: [{ t: 'Hasta luego' }], ...extra });

// ---------- Qué cuentan ----------
const RUM = ['Dicen que en los Túmulos se oye barrer de noche. Nadie quiere preguntar quién barre.', 'La bruja de la torre compra setas raras. O las adopta, no quedó claro.', 'Al este, donde el frío, hay huesos como vigas. De algo grande. De algo con dientes.', 'Los trasgos del sur ya no roban gallinas: hacen fila. Eso no es bueno.', 'En el Círculo de Piedras hay alguien que lee en voz alta. Mal.', 'Los lobos no entran donde hay luz. Los recaudadores, sí.', 'La mina vieja del oeste se ahogó en una noche. Aún salen burbujas.', 'Con un buen escudo se para hasta un ojáncano. Bueno, un ojáncano pequeño.', 'La Sierpe avisa antes de soplar: levanta la cabeza. Aprovecha para correr de lado.', 'Un poni de Vado Largo vale lo que cuesta. Dos ponis, no.'];
export const rumor = () => (G.pistas && Math.random() < .75 && G.pistas()) || pick(RUM);
// Lo que se puede hablar con cualquiera
G.temas = []; // (v) => [{t, f, i}]
export function saludo(v) {
  const q = PER[v.per], hola = q ? q.hola : v.v ? PUEBLOS[v.v].hola : ['Buenas.'], P = S().av.pers, h = P[v.pid || v.name] = (P[v.pid || v.name] || 0) + 1, o = []; for (const f of G.temas) o.push(...(f(v) || [])); if (o.length > 6) o.length = 6;
  o.push({ t: '¿Qué se cuenta por aquí?', i: 'hablar', f: () => ({ t: rumor(), o: [{ t: 'Otra cosa', f: () => saludo(v) }, { t: 'Me voy' }] }) }); if (v.jefe) o.push({ t: 'Vamos a comerciar', i: 'mercado', f: () => { setTimeout(() => UI.open('pueblo', v.v), 0); return null; } }); o.push({ t: 'Adiós' });
  return { t: hola[(h - 1) % hola.length], o };
}
UI.app = UI.app || {}; G.habla = v => { if (!v.v && !v.per) return false; if (G.busy) return true; charla(v, saludo(v)); return true; };
G.mueveP = mueveP;
