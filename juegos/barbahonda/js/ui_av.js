// Aventuras en pantalla: diario, tablón, guía hacia el objetivo y marcas en el mapa
import { W, clamp, esc, on, fmt } from './util.js';
import { RES } from './data.js';
import { G, DAY } from './estado.js';
import { UI, $, P, head, tabs, tip, draw, num, click, bind } from './ui.js';
import { sfxPlay } from './audio.js';
import { ic } from './icons.js';
import { VX0, VX1, VZ0, VZ1, PARAJES } from './valle.js';
import { VEC } from './comarca.js';
import { AV, RENOMBRE, nivelR, defA, pasoA, meta, coge, objetos, tablonDia, cogeTab, deja, ofrece, sigue } from './aventuras.js';

const S = () => G.S, app = () => UI.app, txt = s => typeof s.tx === 'function' ? s.tx() : s.tx, lejos = (x, z) => Math.hypot(x - G.K.x, z - G.K.z);
const premio = r => r ? `<div class="coste">${Object.keys(r).map(k => `<span>${ic(k)}${fmt(r[k])}</span>`).join('')}</div>` : '';
P.aventuras = p => {
  const a = S().av, tb = UI.tab.aventuras || 'Diario', n = nivelR(), sg = RENOMBRE[n + 1]; tablonDia(); let b = '';
  if (tb === 'Diario') {
    const L = Object.keys(a.act), of = VEC.filter(v => v.pid).flatMap(v => ofrece(v).map(k => [v, k]));
    b = `<div class="renom"><div>${ic('corona')}<b>${RENOMBRE[n][1]}</b><span>${a.fama} de renombre</span></div><div class="barra" style="--c:var(--a)"><u style="width:${sg ? clamp((a.fama - RENOMBRE[n][0]) / (sg[0] - RENOMBRE[n][0])) * 100 : 100}%"></u></div><p>${sg ? `Al llegar a ${sg[0]}, ${sg[1].toLowerCase()}. ${sg[2]}` : RENOMBRE[n][2]}</p></div>`;
    b += `<h3 class="sep">En marcha</h3>` + (L.length ? L.map(k => { const q = defA(k), s = pasoA(k), m = s && meta(k), i = a.act[k].p; return `<div class="fila avn ${a.foco === k ? 'on' : ''}">${ic(q.i || 'aventura')}<div><b>${esc(q.n)}</b><p>${s ? esc(txt(s)) : ''}${s && s.k === 'coge' && s.L.length > 1 ? ` (${(a.act[k].v.c || []).length} de ${s.L.length})` : ''}</p>${q.pasos.length > 1 ? `<span class="pasitos">${q.pasos.map((_, j) => `<i class="${j < i ? 'h' : j === i ? 'a' : ''}"></i>`).join('')}</span>` : ''}</div><div class="avb">${a.foco === k ? '<em>Siguiendo</em>' : `<button class="bot sec seg" data-k="${k}">Seguir</button>`}${m ? `<button class="lnk ver" data-k="${k}">Ver dónde</button>` : ''}<button class="lnk dej" data-k="${k}">Dejarla</button></div></div>`; }).join('') : '<p style="margin:0">Ninguna. Sal a pasear y habla con la gente que tenga una marca encima, o mira el tablón.</p>');
    if (of.length) b += `<h3 class="sep">Alguien te espera</h3>` + of.slice(0, 6).map(([v, k]) => `<div class="fila">${ic(AV[k].i)}<div><b>${esc(v.name)}</b><p>${esc(AV[k].g)}</p></div><button class="bot sec quien" data-k="${v.pid}">Dónde</button></div>`).join('');
  }
  if (tb === 'Tablón') b = `<p style="margin:0 0 6px">Encargos pequeños de la gente del valle. Cambian cada pocos días.</p>` + (a.tab.length ? a.tab.map(t => `<div class="fila">${ic(t.i)}<div><b>${esc(t.n)}</b><p>«${esc(t.x)}» ${esc(t.q)}.</p>${t.ent ? `<p>Llevar ${t.ent.c} de ${RES[t.ent.k].n.toLowerCase()} (tienes ${fmt(S().res[t.ent.k])}).</p>` : ''}${premio(t.r)}</div><button class="bot tom" data-k="${t.id}">Aceptar</button></div>`).join('') : '<p>Hoy no hay nada. El valle descansa. Sospechoso.</p>');
  if (tb === 'Hazañas') b = a.hec.filter(k => AV[k]).length ? a.hec.filter(k => AV[k]).map(k => `<div class="fila">${ic('ok')}<div><b>${esc(AV[k].n)}</b><p>${esc(AV[k].cron)}</p></div></div>`).join('') : '<p>Todavía no hay ninguna. Groa ha dejado una página en blanco. Con intención.</p>';
  if (tb === 'Hazañas') b += `<h3 class="sep">En total</h3><ul class="lis"><li><span>Aventuras y encargos</span><b>${fmt(S().stat.avent || 0)}</b></li><li><span>Monstruos vencidos</span><b>${fmt(S().stat.mon || 0)}</b></li><li><span>Batallas ganadas</span><b>${fmt(S().stat.batG || 0)}</b></li></ul>`;
  p.innerHTML = head('Aventuras', ic('aventura')) + tabs(['Diario', 'Tablón', 'Hazañas'], tb) + `<div class="cuerpo">${tip('aventuras')}${b}</div>`; bind(p, '.pest button', (e, k) => { UI.tab.aventuras = k; draw(true); });
  bind(p, '.seg', (e, k) => { a.foco = k; draw(); }); bind(p, '.tom', (e, k) => { cogeTab(k); UI.tab.aventuras = 'Diario'; draw(true); }); bind(p, '.dej', (e, k) => { const n = defA(k).n; UI.ask(`¿Dejar «${n}»?`, k[0] === '#' ? 'El encargo se pierde.' : 'Podrás volver a empezarla desde el principio.', 'Dejarla', () => { deja(k); draw(); }, 'Seguir con ella'); });
  bind(p, '.ver', (e, k) => { a.foco = k; const m = meta(k); if (m) donde(m.x, m.z); }); bind(p, '.quien', (e, k) => { const v = VEC.find(v => v.pid === k); if (v) donde(v.x, v.z); });
};
const donde = (x, z) => { marca = { x, z, t: performance.now() + 60000 }; if (app().walking || z < W) { UI.tab.mundo = 'Valle'; return UI.open('mundo'); } app().verV(x, z, 46); if (innerWidth < 820) UI.close(); };
let marca = null;

// ---------- Marcas en el mapa ----------
const CORTO = { posada: 'Posada', maga: 'Brumelda', tumulos: 'Túmulos', circulo: 'Círculo', cubil: 'Cubil', campa: 'Campamento', barba: 'Barbahúmeda' };
const pos = (X, Z) => [(X - VX0) / (VX1 - VX0) * 100, ((Z - VZ0) / 2 + 30) / ((VZ1 - VZ0) / 2 + 30) * 100], mapa0 = P.mundo;
P.mundo = p => {
  mapa0(p); const c = p.querySelector('.mapa'); if (!c) return; const a = S().av, mk = (x, z, cl, h, t) => { const [l, d] = pos(x, z), e = document.createElement('i'); e.className = 'mkp ' + cl; e.style.left = l + '%'; e.style.top = d + '%'; e.innerHTML = h; e.title = t; c.append(e); };
  for (const k in PARAJES) if (k !== 'llano') mk(PARAJES[k].x, PARAJES[k].z, 'par', `<s></s><span>${CORTO[k]}</span>`, PARAJES[k].n);
  for (const v of VEC) if (v.pid && ofrece(v).length) mk(v.x, Math.max(v.z, W - 12), 'exc', '!', v.name); for (const k in a.act) { const m = meta(k); if (m) mk(m.x, Math.max(m.z, W - 12), 'obj' + (k === a.foco ? ' on' : ''), ic('estrella'), defA(k).n); } if (marca && marca.t > performance.now()) mk(marca.x, marca.z, 'aqui', '', 'Aquí');
};

// ---------- Guía y rótulos ----------
const guia = () => {
  const e = $('guia'), a = S().av, k = a.foco, s = k && pasoA(k); if (!app().walking || !s || G.bat || app().cine) { e.hidden = true; return null; } e.hidden = !!UI.panel; const m = meta(k), d = m ? lejos(m.x, m.z) : 0, h = `<b>${esc(txt(s))}</b>${m ? `<small>${d < 7 ? 'aquí' : Math.round(d) + ' m'}</small>` : ''}`; if (e.lastChild.innerHTML !== h) e.lastChild.innerHTML = h;
  e.firstChild.style.visibility = m && d > 5 ? 'visible' : 'hidden'; if (m) { let r = Math.atan2(m.x - G.K.x, m.z - G.K.z) - app().Walk.yaw; e.firstChild.style.transform = `rotate(${(-r * 57.3).toFixed(0)}deg)`; } return m && { ...m, d };
};
const rotula = (label, seen) => {
  const w = app().walking, m = guia(); if (m && m.d > 4) label('obj', 'objv', ic('estrella'), m.x, (m.y || 0) + (m.v ? 2.7 : 2.2), m.z, seen); const cam = app().R.cam.position;
  if (G.bat) return; for (const v of VEC) { if (!v.pid || !v.ver && w || v.per && v.on === false) continue; const d = Math.hypot(v.x - cam.x, v.z - cam.z); if (d > (w ? 26 : 95)) continue; const f = Object.keys(S().av.act).some(k => { const s = pasoA(k); return s && s.k === 'habla' && s.q === v.pid; }), o = !f && ofrece(v).length; if (!w && !f && !o) continue; label('np' + v.pid, 'npc' + (f || o ? ' q' : ''), `${f ? '<i>?</i>' : o ? '<i>!</i>' : ''}<span>${esc(v.name)}</span>`, v.x, v.y + 2.05 * (v.esc || 1), v.z, seen); }
  if (!w) for (const k in S().av.act) { const m = meta(k); if (m && m.z > W && Math.hypot(m.x - cam.x, m.z - cam.z) < 160) label('ob' + k, 'objv', ic('estrella') + `<span>${esc(defA(k).n)}</span>`, m.x, (m.y || 0) + 3, m.z, seen); }
};
export function montaAv() {
  const a = app(); a.rotula.push(rotula); a.haz.cogeA = q => coge(q); a.tecla.j = () => UI.toggle('aventuras'); a.pinta.push((dr, dt, put) => { const t = performance.now() * .001; for (const o of objetos()) { const g = o.m === 'gemaA'; put(dr, o.m, o.x, o.y + (g ? .8 + Math.sin(t * 2) * .15 : 0), o.z, 0, g ? t : (o.x * 7) % 6, 0, 1); } });
}
let entT = 0; G.alSeg.push(() => { // recados: se entregan al llegar
  if (!G.walking || !S().av) return; for (const id in S().av.act) { const d = S().av.act[id].d; if (!d || !d.ent) continue; const s = d.pasos[0]; s.k = 'lleva'; const e = s.en; if (lejos(e.x, e.z) > 12) continue; if (G.cat('Aventuras', () => G.pay({ [d.ent.k]: d.ent.c }))) { G.confia(d.ent.p, 6); sigue(id); } else if (performance.now() > entT) { entT = performance.now() + 20000; UI.toast(`Faltan ${d.ent.c - Math.floor(S().res[d.ent.k])} de ${RES[d.ent.k].n.toLowerCase()}`, 'Vuelve cuando lo tengas.'); } }
});
on('avNueva', k => { sfxPlay('cuerno', .7); UI.toast('Nueva aventura: ' + defA(k).n, 'Sigue la flecha, o mira el diario con J.', () => UI.open('aventuras')); }); on('avPaso', k => { const s = pasoA(k); sfxPlay('nivel', .7); if (s) UI.toast(defA(k).n, txt(s)); });
on('avFin', (q, mal) => { sfxPlay(mal ? 'no' : 'halla'); UI.toast(mal ? `${q.n}: terminada a medias` : `Aventura cumplida: ${q.n}`, mal ? '' : `${q.fama ? `Ganas ${q.fama} de renombre.` : ''}${q.r ? ' Lo demás espera en cajas junto al portón.' : ''}`); UI.refresh(); }); on('coge', (e, s) => { sfxPlay('halla', .8); UI.toast('Tienes ' + s.n); });
on('renombre', n => { sfxPlay('fiesta'); UI.toast(`Tu nombre: ${RENOMBRE[n][1]}`, RENOMBRE[n][2]); }); on('campana', () => sfxPlay('runa')); on('fama', () => UI.refresh());
