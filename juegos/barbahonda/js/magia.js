// Pociones y encargos raros de Brumelda, y la mesa de Mila
import { emit, pick } from './util.js';
import { G, DAY } from './estado.js';
import { UI } from './ui.js';
import { Lu } from './lucha.js';
import { sfxPlay } from './audio.js';
import { fin, rumor } from './personas.js';

const S = () => G.S, H = [59.4, 0];
export const POCION = {
  yunque: { n: 'Trago de Yunque', i: 'lingote', cl: '#c05a2a', c: { oro: 10, seta: 4 }, x: 'Pegas casi el doble de fuerte durante cuatro minutos.', dur: 240, dice: 'Sabe a clavo. Te pican los puños.', f: () => { G.pocion = 240; } },
  corteza: { n: 'Piel de corteza', i: 'escudo', cl: '#6a7a3a', c: { oro: 10, madera: 6 }, x: 'Los golpes te hacen la mitad durante cuatro minutos.', dur: 240, dice: 'Crujes al andar. Un pájaro carpintero te mira.' },
  liebre: { n: 'Pata de liebre', i: 'andar', cl: '#c9a24a', c: { oro: 8, queso: 3 }, x: 'Corres más y no te cansas durante cuatro minutos.', dur: 240, dice: 'Las piernas van delante. Tú, detrás.' },
  buho: { n: 'Ojo de búho', i: 'ojo', cl: '#7a6ab0', c: { oro: 6, gema: 1 }, x: 'Ves en la oscuridad durante seis minutos.', dur: 360, dice: 'La noche se aparta un poco. Uh.' },
  vuelta: { n: 'Caldo de la abuela', i: 'cerveza', cl: '#b8402e', c: { oro: 7, guiso: 2 }, x: 'Te cura del todo, en el acto.', dur: 0, dice: 'Huele a domingo. Estás como nuevo.', f: () => { S().rey.hp = 20; Lu.ag = 100; } },
  anios: { n: 'Seis inviernos', i: 'luna', cl: '#5ac0c8', c: { luna: 6, gema: 6 }, x: 'Te quita seis años de encima. Solo hace efecto cuatro veces en la vida.', dur: 0, dice: 'Se te caen seis canas. Una cae de pie.', no: () => (S().rey.jov || 0) >= 4 ? 'Ya no te hace efecto. El tiempo aprende.' : null, f: () => { S().rey.jov = (S().rey.jov || 0) + 1; S().lin.nac += 6; } },
};
G.efecto = k => (S().rey.efe && S().rey.efe[k]) || 0;
G.alIni.push(() => { const r = S().rey; r.poc = r.poc || {}; r.efe = r.efe || {}; if (r.efe.yunque) G.pocion = r.efe.yunque; });
export function bebe(k) { const r = S().rey, q = POCION[k]; if (!(r.poc[k] > 0)) return; const no = q.no && q.no(); if (no) { sfxPlay('no'); return UI.toast(no); } r.poc[k]--; if (q.dur) r.efe[k] = q.dur; if (q.f) q.f(); sfxPlay('plop'); sfxPlay('runa', .7); UI.toast(q.n, q.dice); emit('bebe', k); }
let av = 0; G.alTic.push(dt => { if (!G.walking) return; const e = S().rey.efe; for (const k in e) { e[k] -= dt; if (e[k] <= 0) { delete e[k]; UI.toast('Se pasa el efecto', POCION[k].n + '. Ha estado bien.'); } } });
export const filasPoc = () => { const r = S().rey, L = Object.keys(POCION).filter(k => r.poc[k] > 0 || r.efe[k]); return L.map(k => ({ k, q: POCION[k], n: r.poc[k] || 0, t: r.efe[k] || 0 })); };

// ---------- Brumelda ----------
const mesa = () => ({ a: '(El caldero hace «blop» sin que nadie lo toque.)', t: pick(['Mira, no toques, huele con educación. ¿Qué te pongo?', 'Todo lo que hay aquí funciona. Casi todo, a la primera.', 'Trae tarro. Si no traes tarro, se cobra el tarro.']), o: [...Object.keys(POCION).slice(0, 5).map(k => ({ t: POCION[k].n, i: POCION[k].i, c: POCION[k].c, f: () => { const r = S().rey; r.poc[k] = (r.poc[k] || 0) + 1; sfxPlay('plop'); UI.app.pista1('poc', 'Poción guardada', 'Está en Bolsa, Reliquias. Se bebe desde ahí.'); return { t: `${POCION[k].x} No la mezcles con cerveza. Ni con las otras. Ni con Osorio.`, o: [{ t: 'Otra cosa', f: mesa }, { t: 'Gracias, Brumelda' }] }; } })), { t: 'Algo más raro', f: rara }] });
const rara = () => ({ t: 'Ah, lo del fondo de la alacena. Eso no se vende: se cambia. Por luna o por algo que brille.', o: [
  { t: POCION.anios.n, i: 'luna', c: POCION.anios.c, f: () => { S().rey.poc.anios = (S().rey.poc.anios || 0) + 1; return { t: 'Seis inviernos menos. No devuelve los dientes, pero sí las ganas. Más de cuatro, y el tiempo se enfada.', o: [{ t: 'Volver', f: mesa }, { t: 'Me la guardo' }] }; } },
  { t: 'Que la roca hable', i: 'magia', c: { luna: 2 }, f: () => { G.revealVein(); return { a: '(Susurra algo a una piedra. La piedra se lo piensa.)', t: 'Dice que caves donde te he puesto la marca. Y que dejes de golpearla sin saludar.', o: [{ t: 'Volver', f: mesa }, { t: 'Saludaré' }] }; } },
  { t: 'Un sueño bueno para todos', i: 'dormitorio', c: { luna: 2, lana: 4 }, f: () => { G.mood(12, 'soñaron con el mar, y les gustó', 3); return fin('Esta noche soñarán lo mismo: un salón sin techo y ninguna gotera. Mañana te mirarán raro. Tú, sonríe.'); } },
  { t: 'Que los trasgos se pierdan', i: 'escudo', c: { luna: 3 }, f: () => { S().suT += DAY * 3; if (S().mil) S().mil.cd.horda = S().day; return fin('He movido dos mojones y un árbol. Durante unos días, todos los caminos dan a un charco.'); } }, { t: 'Volver', f: mesa }] });
G.temas.push(v => v.per === 'maga' ? [{ t: '¿Qué hay en el caldero?', i: 'magia', f: mesa }] : null);

// ---------- Mila, posadera ----------
G.temas.push(v => v.per !== 'mila' ? null : [{ t: 'Cena y manta', i: 'dormitorio', c: { oro: 4 }, f: () => { S().rey.hp = 20; Lu.ag = 100; return { a: '(Sopa, pan y una manta que ha visto cosas.)', t: 'Come, que estás en los huesos. Es un decir. ' + rumor(), o: [{ t: 'Estaba todo buenísimo' }] }; } }, { t: 'Una ronda para la sala (12 de oro)', i: 'cerveza', c: { oro: 12 }, f: () => { const h = S().day; if (S().av.ronda === h) return fin('Hoy ya has invitado. Mañana vuelven a tener sed.'); S().av.ronda = h; G.fama(3); G.confia('vado', 4); return fin('¡Por el rey bajito! Mañana lo contarán en tres pueblos. En dos, bien contado.'); } }]);
