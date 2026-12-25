// Aventuras: encargos con pasos, gente a la que buscar, cosas que encontrar y renombre
import { W, clamp, pick, emit, esc, on } from './util.js';
import { RES, RELIQUIAS } from './data.js';
import { G, DAY } from './estado.js';
import { SITIOS, PARAJES, groundH, okOut, enAgua, lugarDe, parajeDe, roadD } from './valle.js';
import { MON, nace } from './monstruos.js';
import { PER, quien, nomP, charla, fin, saludo } from './personas.js';

const S = () => G.S, av = () => G.S.av, cat = f => G.cat('Aventuras', f);
export const RENOMBRE = [[0, 'Desconocido', 'Nadie te conoce más allá del portón.'], [15, 'Comentado', 'En los pueblos te saludan. Con cautela.'], [40, 'Conocido', 'Los pueblos te mandan gente si vas a la guerra.'], [80, 'Respetado', 'Vienen mejores enanos a tu puerta.'], [140, 'Famoso', 'Las casas nobles quieren emparentar contigo.'], [240, 'Legendario', 'Ya hay canciones. Alguna hasta rima.']];
export const nivelR = (f = av().fama) => { let n = 0; RENOMBRE.forEach((r, i) => { if (f >= r[0]) n = i; }); return n; };
G.fama = (n, por) => { const a = nivelR(); av().fama = Math.max(0, av().fama + n); const b = nivelR(); emit('fama', n, por); if (b > a) { G.bonus(12 + b * 6); G.logit(`El nombre de ${G.K.name} corre por el valle: ${RENOMBRE[b][1].toLowerCase()}.`); emit('renombre', b); } };
G.paso = k => av() && av().act[k] ? av().act[k].p : null; G.hecha = k => !!av() && av().hec.includes(k);

// ---------- Mover una aventura ----------
const P = (k, dx = 0, dz = 0) => { const o = PARAJES[k] || SITIOS[k]; return { x: o.x + dx, z: o.z + dz }; };
export const defA = k => k[0] === '#' ? av().act[k] && av().act[k].d : AV[k];
export function empieza(k, d) { const a = av(); if (a.act[k]) return; a.act[k] = { p: 0, v: {}, d }; a.foco = k; emit('avNueva', k); entra(k); }
function entra(k) { const a = av().act[k], q = defA(k), s = a && q.pasos[a.p]; if (!s) return; a.v.m = null; if (s.al) s.al(a); }
export function sigue(k) { const a = av().act[k]; if (!a) return; limpia(k); a.p++; const q = defA(k); if (a.p >= q.pasos.length) return acabaA(k); a.v = { g: a.v.g }; entra(k); av().foco = k; emit('avPaso', k); }
export function acabaA(k, mal) { const a = av().act[k], q = defA(k); if (!a) return; limpia(k); delete av().act[k]; if (k[0] !== '#') av().hec.push(k); if (av().foco === k) av().foco = Object.keys(av().act)[0] || null; if (mal) return emit('avFin', q, 1); if (q.fama) G.fama(q.fama, q.n); if (q.r) G.enCajas(q.n, () => cat(() => { for (const r in q.r) G.add(r, q.r[r], 0); })); if (q.fin) q.fin(a); G.nstat('avent'); G.logit(q.cron || `Aventura cumplida: ${q.n}.`); emit('avFin', q); }
export const deja = k => { limpia(k); if (k[0] === '#') { delete av().act[k]; } else delete av().act[k]; if (av().foco === k) av().foco = Object.keys(av().act)[0] || null; };
const limpia = k => { for (let i = G.mon.length - 1; i >= 0; i--) if (G.mon[i].av === k && G.mon[i].st !== 'muere') G.mon.splice(i, 1); };
export const pasoA = k => { const a = av().act[k]; return a ? defA(k).pasos[a.p] : null; };
const di = f => typeof f === 'function' ? f() : f;
export function meta(k) { // a dónde hay que ir ahora
  const s = pasoA(k); if (!s) return null; if (s.k === 'habla') { const v = quien(s.q); return v ? { x: v.x, z: v.z, y: v.z > W ? groundH(v.x, v.z) : 0, v } : null; } const a = av().act[k]; if (s.k === 'coge') { const L = s.L.map((l, i) => ({ ...di(l), i })).filter(l => !(a.v.c || []).includes(l.i)); if (!L.length) return null; const q = L.sort((x, y) => Math.hypot(x.x - G.K.x, x.z - G.K.z) - Math.hypot(y.x - G.K.x, y.z - G.K.z))[0]; return { ...q, y: groundH(q.x, q.z) }; } if (s.k === 'espera') return null; const e = di(s.en); return e && { ...e, y: groundH(e.x, e.z) };
}
const tropa = (k, L, e, o = {}) => { let n = 0; for (const [m, c] of L) for (let i = 0; i < c; i++) { const a = (n++) * 2.1, r = 2 + n * .7; let x = e.x + Math.sin(a) * r, z = e.z + Math.cos(a) * r; if (!okOut(x, z)) { x = e.x; z = e.z; } nace(m, x, z, { fijo: 1, av: k, ...o }); } };
let tT = 0; G.alTic.push(dt => {
  tT -= dt; if (tT > 0 || !G.walking) return; tT = .3; const k = G.K; for (const id of Object.keys(av().act)) {
    const a = av().act[id], s = pasoA(id); if (!s) { delete av().act[id]; continue; } const e = meta(id);
    if (s.k === 've' && e && Math.hypot(e.x - k.x, e.z - k.z) < (s.r || 6)) { if (s.lle) s.lle(id, a); else sigue(id); continue; }
    if (s.k === 'mata' && e) { const d = Math.hypot(e.x - k.x, e.z - k.z), V = G.mon.filter(m => m.av === id && m.st !== 'muere').length; if (a.v.vis && V !== a.v.n) { a.v.q = a.v.q || {}; a.v.n = V; } if (!a.v.vis && d < 62) { tropa(id, s.L, e, s.o); a.v.vis = 1; a.v.n = s.L.reduce((x, y) => x + y[1], 0); } else if (a.v.vis && !V && a.v.caidos >= s.L.reduce((x, y) => x + y[1], 0)) { sigue(id); } else if (a.v.vis && d > 130) { limpia(id); a.v.vis = 0; a.v.caidos = 0; } else if (a.v.vis && !V) { a.v.vis = 0; a.v.caidos = 0; } }
    if (s.k === 'coge' && s.gu && !a.v.gu && e && Math.hypot(e.x - k.x, e.z - k.z) < 58) { a.v.gu = 1; s.L.forEach((l, i) => { if ((a.v.c || []).includes(i)) return; const g = s.gu[i % s.gu.length]; if (g) { const o = di(l); tropa(id, [g], { x: o.x + 2, z: o.z + 2 }); } }); }
  }
});
on('monMuere', m => { if (m.av && av() && av().act[m.av]) { const v = av().act[m.av].v; v.caidos = (v.caidos || 0) + 1; } });
G.alCtx.push((L, k) => { for (const id in av().act) { const s = pasoA(id); if (!s || s.k !== 'coge') continue; const e = meta(id); if (e && Math.hypot(e.x - k.x, e.z - k.z) < 3) L.unshift({ k: 'cogeA', n: s.acc || 'Coger ' + s.n, id, i: 'aventura', e }); } });
export function coge(a) { const q = av().act[a.id]; if (!q) return; const s = pasoA(a.id); q.v.c = [...(q.v.c || []), a.e.i]; emit('coge', a.e, s); if (q.v.c.length >= s.L.length) { if (s.lle) s.lle(a.id, q); else sigue(a.id); } }
export const objetos = () => { const L = []; for (const id in av().act) { const s = pasoA(id); if (s && s.k === 'coge') s.L.forEach((l, i) => { if (!(av().act[id].v.c || []).includes(i)) { const e = di(l); L.push({ m: s.m, x: e.x, z: e.z, y: groundH(e.x, e.z) }); } }); } return L; };

// ---------- Dónde ----------
export const sitio = (cx, cz, r0, r1) => { for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (okOut(x, z) && !enAgua(x, z) && !lugarDe(x, z) && !parajeDe(x, z, 8) && z > W + 34) return { x: Math.round(x), z: Math.round(z) }; } return { x: 8, z: 268 }; };
const H = (q, tx, d) => ({ k: 'habla', q, tx, d }), op = (t, f, x) => ({ t, f, ...x }), y = k => () => { sigue(k); return null; };
const dar = r => cat(() => { for (const k in r) G.add(k, r[k], 0); });

// ---------- Las aventuras ----------
export const AV = {
  molino: {
    n: 'El marido del molino', de: 'benita', fama: 10, i: 'gente', pre: () => 1, g: 'Tello salió a por levadura hace cuatro días.',
    intro: () => ({ t: 'Mi Tello salió a por levadura hace cuatro días. O le ha pasado algo, o ha pasado él de mí. Las dos cosas las quiero saber.', o: [op('Yo lo encuentro', () => { empieza('molino'); return fin('Empieza por La Barba Colgante, la posada. Si hay una jarra cerca, Tello también.'); }), op('¿Y si no quiere volver?', () => ({ t: 'Pues que me lo diga a la cara. Y que traiga la levadura.', o: [op('De acuerdo, lo busco', () => { empieza('molino'); return null; }), op('Esto no es cosa mía')] })), op('Ahora no')] }),
    pasos: [
      H('mila', 'Pregunta por Tello en La Barba Colgante', () => ({ t: '¿Tello? Se apostó a que pasaba la noche en el Círculo de Piedras. Estaba muy valiente. Era la sexta jarra.', o: [op('¿Y nadie fue a buscarlo?', () => fin('Íbamos a ir. Luego llegó el postre. Está ahí al norte, con los pedruscos.', { o: [op('Voy para allá', y('molino'))] })), op('¿Qué hay en el Círculo?', () => fin('Piedras. Y últimamente trasgos, que se sientan en ellas como si fueran suyas.', { o: [op('Voy para allá', y('molino'))] }))] })),
      { k: 'mata', tx: 'Espanta a los trasgos del Círculo de Piedras', en: P('circulo', 2, -2), L: [['trasgo', 3], ['arquero', 1]] },
      H('tello', 'Habla con el que está subido a la piedra', () => ({ t: '¿Se han ido? Llevo tres noches aquí arriba. No por la apuesta: es que me siguen dos salteadores a los que debo dinero. Benita no lo sabe. Benita no lo puede saber.', o: [op('Pagaré yo tu deuda', () => { av().act.molino.v.g = 'paga'; sigue('molino'); sigue('molino'); return fin('¿En serio? Entonces no hay más que hablar. Bueno, sí: con Benita. Ve tú delante.'); }, { c: { oro: 25 } }), op('Que vengan. Traigo hacha', () => { av().act.molino.v.g = 'lucha'; sigue('molino'); return fin('Están junto al camino, al sur. Son dos. Bueno, tres. Bueno, uno es enorme.'); }), op('Tu mujer merece la verdad', () => ({ t: 'Ya. Lo sé. Pero dicha por un rey suena mejor. ¿Me ayudas primero con esos dos?', o: [op('Está bien', () => { av().act.molino.v.g = 'lucha'; sigue('molino'); return null; })] }))] })),
      { k: 'mata', tx: 'Ajusta cuentas con los salteadores del camino', en: () => ({ x: 112, z: 226 }), L: [['bandido', 3]] },
      H('benita', 'Cuéntale a Benita dónde estaba su marido', () => ({ t: 'Ha vuelto. Sin levadura. Dice que estaba «reflexionando sobre una roca». ¿Tú qué dices?', o: [op('La verdad: debía dinero y le daba miedo contártelo', () => { G.confia('vado', 18); G.fama(4); acabaPremio('molino'); return fin('…Gracias. Por decirlo tú, que él aún está ensayando. Llévate un poni de la cuadra. Come como un tonto, pero corre.'); }), op('Reflexionaba. Mucho', () => { G.confia('vado', 6); acabaPremio('molino'); dar({ oro: 20 }); return fin('Ya. (Te guiña un ojo Tello desde la puerta, y una bolsa cambia de manos.) Llévate un poni. Y a él, si quieres.'); })] })),
    ],
    fin: () => G.regalaPoni && G.regalaPoni('Levadura'), cron: 'Tello Zurrapa ha vuelto al molino. La levadura, no.',
  },
  abuela: {
    n: 'El hacha de la abuela', de: 'groa', fama: 12, i: 'hacha', pre: () => S().day >= 2, g: 'Comerrobles se perdió con la mina vieja.',
    intro: () => ({ t: 'Tu abuela tenía un hacha, Comerrobles. Partía robles. Y conversaciones. Se enterró con ella, y desde entonces esta familia corta la leña con vergüenza.', o: [op('¿Dónde está enterrada?', () => { empieza('abuela'); return fin('En los Túmulos, al suroeste. Pregunta a Osorio. Lleva comida: se alarga.'); }), op('Tengo hacha de sobra', () => fin('Eso dijo tu abuelo. Y mira.'))] }),
    pasos: [
      H('osorio', 'Pregunta a Osorio por la tumba de tu abuela', () => ({ t: '¿La abuela? Una señora magnífica. Muy callada, claro. Pues verás: hace un mes vinieron unos trasgos con palas, y yo les dije que eso no se hacía, y ellos dijeron que ya, y luego…', o: [op('¿Se llevaron el hacha?', () => ({ t: 'La llevan en un cofre, los muy bestias, al bosque del norte de aquí. Con un cabo que grita mucho. Tu abuela está enfadada: anoche movió la losa.', o: [op('La traeré', y('abuela'))] })), op('Resume, Osorio', () => fin('Trasgos. Pala. Hacha. Bosque. ¿Ves? Así no tiene gracia ninguna.', { o: [op('Voy a por ella', y('abuela'))] }))] })),
      { k: 'mata', tx: 'Acaba con el cabo que robó el hacha', en: () => ({ x: -34, z: 288 }), L: [['cabo', 1], ['trasgo', 3], ['arquero', 1]] },
      { k: 'coge', tx: 'Abre el cofre de los trasgos', n: 'lo que hay en el cofre', acc: 'Abrir el cofre', m: 'cofre', L: [{ x: -34, z: 285 }] },
      H('groa', 'Enséñale Comerrobles a Groa', () => ({ t: '(La toca con un dedo.) Es ella. Tiene la muesca de cuando cortó el banquete de bodas. ¿La devolvemos a la tumba o te la quedas?', o: [op('Se queda conmigo. Hay leña que cortar', () => { acabaPremio('abuela'); G.ganaRel('abuela'); return fin('Bien dicho. Ella también habría elegido la pelea.'); }), op('Que descanse con ella', () => { acabaPremio('abuela'); G.fama(10); G.mood(8, 'el rey honró a la abuela', 3); G.bonus(20); return fin('…Vaya. Mira tú. Al final sí que vas a salir a alguien decente.'); })] })),
    ], cron: 'Comerrobles ha vuelto a casa. Los robles ya lo saben.',
  },
  lago: {
    n: 'Lo que canta el lago', de: 'fermin', fama: 12, i: 'agua', pre: () => 1, g: 'Algo canta bajo el agua, de noche.',
    intro: () => ({ t: 'De noche canta alguien ahí abajo. Bien, además. Afina mejor que mi cuñada. Pero desde que canta, no pica ni una trucha.', o: [op('Le preguntaré qué quiere', () => { empieza('lago'); return fin('A una señora del agua no se la llama a voces. Había una campana en la orilla. Alguien la «guardó».'); }), op('Pues que cante')] }),
    pasos: [
      H('nela', 'Pregunta a Nela por la campana del lago', () => ({ t: '¿La campana? La quité yo. Cada vez que sonaba, subía el agua medio palmo y me mojaba las redes. La enterré junto al camino, hacia el Cruce. Con una cruz, que una tiene educación.', o: [op('La necesito', y('lago')), op('¿Y si vuelve a subir el agua?', () => fin('Pues te mojas tú, que eres más bajito.', { o: [op('Trato hecho', y('lago'))] }))] })),
      { k: 'coge', tx: 'Desentierra la campana junto al camino', n: 'la campana', acc: 'Desenterrar la campana', m: 'cruzT', gu: [['lobo', 2]], L: [() => campana()] },
      { k: 've', tx: 'Toca la campana en el muelle de Los Carrizos', en: () => ({ x: SITIOS.carri.x - 1, z: SITIOS.carri.z + 10 }), r: 5, lle: id => { emit('campana'); dama(id); } },
    ], cron: 'La Dama del lago ha dejado de cantar. Ahora tararea.',
  },
  grik: {
    n: 'Un trasgo que sabe leer', de: 'grik', fama: 10, i: 'saber', pre: () => G.hecha('molino'), g: 'En el Círculo de Piedras alguien lee en voz alta.',
    intro: () => ({ t: '¡Grik no roba gallinas! Grik robó UN libro, y ahora Grik sabe cosas. Los otros trasgos quieren quemar a Grik. Los del pueblo también quieren. ¡Al menos en eso se entienden!', o: [op('Un trasgo que lee me interesa', () => { empieza('grik'); return fin('¡Bien! Pero Ulfa la de Martillejo ha puesto precio a Grik. Habla con ella. Tú tienes barba, a ti te escucha.'); }), op('¿Qué libro era?', () => ({ t: '«Tratado de setas». El final es muy triste. Se las comen.', o: [op('Te ayudaré', () => { empieza('grik'); return fin('¡Ulfa! ¡En Martillejo! ¡Dile que Grik ya no muerde!'); }), op('Suerte, Grik')] })), op('Un trasgo es un trasgo')] }),
    pasos: [
      H('ulfa', 'Convence a Ulfa de Martillejo', () => ({ t: 'Un trasgo que lee es un trasgo que aprende. Prefiero los que muerden: esos avisan. Hay treinta monedas por él. ¿Vienes a cobrarlas?', o: [op('Vengo a pedirte que lo dejes en paz', () => ({ t: 'Hum. Mis exploradores vieron a sus primos cerca del camino, preparando antorchas. Si tú limpias eso, yo quito el cartel. Aquí nadie manda, pero me hacen caso.', o: [op('Hecho', y('grik'))] })), op('Está en el Círculo de Piedras (entregarlo)', () => { acabaA('grik', 1); av().hec.push('grikNo'); dar({ oro: 30 }); G.fama(-8); G.confia('marti', 8); G.logit('El rey entregó a Grik por treinta monedas.'); return fin('Aquí tienes. Treinta. Pesan más de lo que parece, ¿verdad?'); })] })),
      { k: 'mata', tx: 'Acaba con los trasgos de las antorchas', en: () => ({ x: 6, z: 214 }), L: [['trasgo', 4], ['arquero', 2]] },
      H('grik', 'Vuelve con Grik', () => ({ t: '¿Grik es… libre? ¿Libre de leer? Grik no sabe qué decir. Eso nunca le había pasado a Grik. Toma. Es su cuaderno. Lo ha escrito él. Casi todo son setas.', o: [op('Ven a mi sala de runas', () => { acabaPremio('grik'); G.ganaRel('cuaderno'); dar({ saber: 25 }); G.mood(-3, 'hay un trasgo en la biblioteca', 2); return fin('¿Con techo? ¿Y ESTANTERÍAS? (Se le cae el libro. Lo recoge. Se le vuelve a caer.)'); }), op('Guarda tu cuaderno y sigue escribiendo', () => { acabaPremio('grik'); G.fama(8); dar({ saber: 60 }); return fin('Grik te dictará lo que sabe. ¡Todo! ¡Trae escriba! ¡Trae TRES!'); })] })),
    ], cron: 'Grik, trasgo y lector, tiene paz para acabar su segundo tratado.',
  },
  huesos: {
    n: 'Huesos sin nombre', de: 'osorio', fama: 18, i: 'calavera', pre: () => G.hecha('abuela') || S().day > 9, g: 'Los Callados no descansan.',
    intro: () => ({ t: 'Han robado lápidas. ¿Quién roba una lápida? Pesan. Y ahora los Callados salen a buscar su nombre y vuelven con el de otros. Anoche uno me llamó «Concha».', o: [op('Traeré las lápidas', () => { empieza('huesos'); return fin('Son tres. Las tiraron por el camino cuando notaron el peso. Tiene lógica: era un robo muy tonto.'); }), op('¿Qué pasa si no vuelven?', () => fin('Que irán a preguntar a los vivos. Con las manos.', { o: [op('Entendido. Voy', () => { empieza('huesos'); return null; }), op('Ya volveré')] })), op('Hoy no, Osorio')] }),
    pasos: [
      { k: 'coge', tx: 'Recupera las tres lápidas', n: 'la lápida', m: 'lapida', gu: [['lobo', 2], ['bandido', 2], ['arana', 2]], L: [{ x: -58, z: 286 }, { x: -20, z: 246 }, { x: -38, z: 226 }] },
      { k: 'mata', tx: 'Calma a los Callados de los Túmulos', en: P('tumulos', 0, 1), L: [['callado', 6]] },
      H('osorio', 'Lee los nombres con Osorio', () => ({ t: 'Uno de ellos no tiene nombre ni en los libros. Fue el que cerró la mina vieja por dentro, para que no pasara lo que venía detrás. ¿Cómo lo llamamos?', o: [op('«El que cerró la puerta»', () => nombre(8)), op('Con mi apellido', () => nombre(4)), op('«Concha»', () => nombre(1))] })),
    ], cron: 'Los Callados vuelven a tener nombre. Uno de ellos, dos.',
  },
  caldero: {
    n: 'El caldero tímido', de: 'maga', fama: 8, i: 'pocion', pre: () => 1, g: 'Brumelda necesita ayudante. El anterior es ahora una lámpara.',
    intro: () => ({ t: 'Mi ayudante se ha convertido en lámpara. Estaba avisado. Necesito alguien con piernas: tres nidos de araña, y sin cocinar.', o: [op('¿Qué gano yo?', () => fin('Un objeto mágico. De los buenos. De los que casi no gritan.', { o: [op('Me apunto', () => { empieza('caldero'); return null; }), op('Paso')] })), op('Voy a por ellos', () => { empieza('caldero'); return fin('En el bosque de aquí al lado. Si las ves venir, corre de lado. No sé por qué, pero las confunde.'); }), op('Prefiero no ser lámpara')] }),
    pasos: [
      { k: 'coge', tx: 'Reúne tres nidos de araña cerca de la torre', n: 'el nido', m: 'nido', gu: [['arana', 1], ['arana', 2], ['arana', 1]], L: [{ x: -46, z: 344 }, { x: -44, z: 306 }, { x: 22, z: 338 }] },
      H('maga', 'Lleva los nidos a Brumelda', () => ({ t: '(Los echa al caldero. El caldero se pone rojo.) Le gustas. Elige uno, rápido, antes de que se le pase.', o: [op('El que cura', () => regaloM('farolito')), op('El que hace ruido', () => regaloM('trueno')), op('El que está frío', () => regaloM('escarcha'))] })),
    ], cron: 'Brumelda ha encontrado ayudante para una tarde. Sigue teniendo piernas.',
  },
  trueno: {
    n: 'Tormenta en una caja', de: 'maga', fama: 14, i: 'magia', pre: () => G.hecha('caldero') && nivelR() >= 1, g: 'Brumelda ha perdido tres chispas y un poco de paciencia.',
    intro: () => ({ t: 'Se me han escapado tres chispas de trueno. No son peligrosas. Bueno. No para mí. Donde caen, salen osos muy enfadados.', o: [op('¿Osos?', () => fin('A ti también te enfadaría.', { o: [op('Vale, las traigo', () => { empieza('trueno'); return null; }), op('Osos, no')] })), op('Yo las cojo', () => { empieza('trueno'); return null; })] }),
    pasos: [
      { k: 'coge', tx: 'Atrapa las tres chispas', n: 'la chispa', acc: 'Atrapar la chispa', m: 'gemaA', gu: [['oso', 1], ['lobo', 3], ['oso', 1]], L: [{ x: 40, z: 246 }, { x: 58, z: 300 }, { x: 24, z: 286 }] },
      H('maga', 'Devuelve las chispas a Brumelda', () => ({ t: 'Las tres. Y tú, con cejas. Qué decepción, había apostado. Venga: otro objeto. Que no se diga.', o: [op('El que cura', () => regaloM('farolito', 'trueno')), op('El que hace ruido', () => regaloM('trueno', 'trueno')), op('El que está frío', () => regaloM('escarcha', 'trueno'))] })),
    ], cron: 'Tres chispas de trueno han vuelto a su caja. La caja tiembla un poco.',
  },
  campa: {
    n: 'El campamento', de: 'nela', fama: 30, i: 'batalla', pre: () => S().day >= 7 && nivelR() >= 1, g: 'Los trasgos hacen fila. Eso es nuevo.',
    intro: () => ({ t: 'Hay un campamento al sur, con empalizada. Los trasgos hacen fila para comer. FILA. Alguien los manda, y mi pueblo es lo primero que hay entre ellos y tu puerta.', o: [op('Iré a mirar', () => { empieza('campa'); return fin('Mira de lejos. Y cuenta. Yo sé contar hasta cien, pero me puse nerviosa en ochenta.'); }), op('Doblad la guardia', () => fin('Somos catorce. Doblada, sigue siendo catorce y mucho sueño.'))] }),
    pasos: [
      { k: 've', tx: 'Espía el Campamento trasgo sin acercarte mucho', en: () => ({ x: PARAJES.campa.x - 24, z: PARAJES.campa.z - 16 }), r: 9 },
      H('ulfa', 'Pide ayuda a Ulfa, de Martillejo', () => ({ t: '¿Una horda? ¿En fila? Eso es que hay un cabo listo, y no hay nada peor. Cada pueblo pondrá gente según lo que se fíe de ti. Lo demás lo pones tú: enanos de la leva.', o: [op('¿Cómo se prepara una leva?', () => fin('En Gente, Ejército. Cualquiera vale si se le entrena. Bueno, cualquiera menos el que canta.', { o: [op('Iremos juntos', y('campa'))] })), op('Iremos juntos', y('campa'))] })),
      { k: 'batalla', b: 'campa', tx: 'Lleva tu ejército al Campamento trasgo, o entra tú solo', en: P('campa', 0, 20) },
      H('nela', 'Dale la noticia a Nela', () => ({ t: 'Se ven volver los patos. No los oía desde el otoño. Esto estaba en la tienda del cabo: es tuyo, lo perdió tu gente en la última guerra. Suena feo. Funciona.', o: [op('(Coger el cuerno)', () => { acabaPremio('campa'); G.ganaRel('cuerno'); G.confia('carri', 25); G.confia('marti', 10); G.confia('vado', 10); return null; })] })),
    ], cron: 'El Campamento trasgo es ahora un sitio con mucha ceniza y buenas vistas.',
  },
  heredera: {
    n: 'La heredera de Barbahúmeda', de: 'dorin', fama: 20, i: 'corona', pre: () => 1, g: 'La mina del oeste se ahogó. Alguien achica agua con un casco.',
    intro: () => ({ t: 'Barbahúmeda era grande. Más que la tuya. No te ofendas: ahora es un lago con techo. Quedo yo, y la princesa. Bueno, quedaba.', o: [op('¿Qué le pasó?', () => fin('Se fue la noche del agua. Diez años. Si vive, la mina es suya. Si no, es de las arañas: han hecho nido en la entrada.', { o: [op('Primero, las arañas', () => { empieza('heredera'); return null; }), op('Lo siento, Dorin')] })), op('¿Necesitas ayuda?', () => { empieza('heredera'); return fin('Arañas. En la boca. Llevo un mes durmiendo en el tejado.'); }), op('Que se te seque pronto')] }),
    pasos: [
      { k: 'mata', tx: 'Limpia de arañas la boca de la mina', en: P('barba', -1, -1), L: [['arana', 5]] },
      { k: 'coge', tx: 'Busca entre los restos de la entrada', n: 'el sello', acc: 'Mirar en el cofre mojado', m: 'cofre', L: [P('barba', 2.4, -3.4)] },
      H('dorin', 'Enséñale el sello a Dorin', () => ({ t: 'El sello de la reina. Sin su hermano gemelo no abre nada. El otro lo llevaba ella, en el dedo. Una vez vi uno igual fregando jarras en La Barba Colgante, y pensé: Dorin, el agua te ha entrado en la cabeza.', o: [op('Iré a ver esas jarras', y('heredera'))] })),
      H('brisa', 'Habla con quien friega en La Barba Colgante', () => ({ t: 'Es un anillo. Me aprieta. Fin de la historia.', a: '(Esconde la mano en el agua.)', o: [op('Dorin sigue allí, achicando agua con un casco', () => ({ t: '…¿Con el casco verde? Era de mi padre. (Deja la jarra.) Me fui porque oí caer el muro y corrí. No avisé a nadie. ¿Qué reina hace eso?', o: [op('Una viva. Que puede volver', () => { sigue('heredera'); return fin('Está bien. Iré. Pero si Dorin llora, me voy.'); }), op('Una que tenía miedo. Yo también lo tengo', () => { sigue('heredera'); av().pers.brisaQ = 1; return fin('(Te mira un rato largo.) Eso no lo dice un rey. Lo dice alguien. Vamos.'); })] })), op('Majestad, no se friega así', () => fin('¿Y cómo se friega, si puede saberse?', { o: [op('Dorin sigue allí, con el casco verde', () => { sigue('heredera'); return fin('…Ese casco era de mi padre. Dame un momento. O diez años. Bueno: vamos.'); })] }))] })),
      H('dorin', 'Reúnete con Dorin en Barbahúmeda', () => ({ t: '(Llora. Mucho. Hay ya un charco nuevo.) Ha entrado, ha mirado el agua y ha dicho: «Bombas. Doce. Y una sopa». Es ella. Toma: el sello. Mandará plata en cuanto asome la primera galería.', o: [op('Que Barbahúmeda respire', () => { acabaPremio('heredera'); G.ganaRel('sello'); av().pers.brisaL = 1; return null; })] })),
    ], cron: 'Brisa Goteras ha vuelto a Barbahúmeda con doce bombas y una sopa.',
  },
  oso: {
    n: 'Trofeo de invierno', de: 'runa', fama: 10, i: 'lana', pre: () => 1, g: 'Runa rastrea algo grande.',
    intro: () => ({ t: 'Hay un oso viejo que baja a los rediles. No lo cazo por deporte. Lo cazo porque ya se ha comido dos ovejas y un sombrero. El sombrero era mío.', o: [op('Voy contigo', () => { empieza('oso'); return fin('Voy yo por el sur y tú por el norte. Si lo encuentras tú primero, cúbrete cuando se levante. Después, pega.'); }), op('¿Consejos?', () => fin('El golpe del oso viene de arriba. Se ve venir. Escudo arriba en el último instante y lo dejas tonto un rato. Con la Sierpe no vale: a esa se la esquiva.', { o: [op('Voy a por él', () => { empieza('oso'); return null; }), op('Gracias')] })), op('Era un sombrero feo')] }),
    pasos: [
      { k: 'mata', tx: 'Caza al oso viejo del norte', en: () => ({ x: 168, z: 206 }), L: [['oso', 1]], o: { vida: 1.5, sz: 1.35 } },
      H('runa', 'Vuelve con Runa', () => ({ t: 'Has vuelto con todos los brazos. Bien. (Saca un sombrero mordido.) Mira. Aún se puede usar. Toma, ganado con sudor. El tuyo.', o: [op('¿Qué hay más al este?', () => { acabaPremio('oso'); return fin('Frío. Y algo que hace frío. Si quieres probar suerte con eso, vuelve cuando tengas mejor armadura. O mejor testamento.'); }), op('Bonito sombrero', () => { acabaPremio('oso'); return fin('No mientas, rey. Se te mueve la barba.'); })] })),
    ], r: { lana: 14, queso: 10, oro: 15 }, cron: 'El oso viejo del norte ya no comerá sombreros.',
  },
  sierpe: {
    n: 'La Sierpe Blanca', de: 'runa', fama: 50, i: 'nieve', pre: () => G.hecha('oso') && nivelR() >= 1, g: 'Al este hay huesos como vigas.',
    intro: () => ({ t: 'La he visto. La Sierpe Blanca. Duerme en el Cubil, al este. Mi maestra fue a por ella con doce cazadores. Volvió el burro.', o: [op('Acabemos con esto', () => { empieza('sierpe'); return fin('Primero, Brumelda. Sin algo caliente dentro, su aliento te deja de adorno.'); }), op('¿Cómo se mata eso?', () => fin('Cuando levanta la cabeza, va a soplar: corre de lado. Cuando se hunde, no te quedes quieto: sale debajo. Y después de cada bocado, un instante, es tonta como un ladrillo.', { o: [op('Voy a por ella', () => { empieza('sierpe'); return null; }), op('Déjame pensarlo')] })), op('El burro era listo')] }),
    pasos: [
      H('maga', 'Pide a Brumelda algo contra el frío', () => ({ t: '¿La Sierpe? Qué bonito, un rey congelado para el jardín. Puedo hacerte un caldo de piedra ardiente. Traes tú la piedra.', o: [op('Aquí tienes', () => { G.pocion = 0; av().pers.caldo = 1; sigue('sierpe'); return fin('Bébelo antes. Sabe a chimenea. Hace que te cures de camino y que odies las chimeneas.'); }, { c: { gema: 2, carbon: 15, seta: 10 } }), op('Voy a pelo', () => { sigue('sierpe'); return fin('Valiente. Dejaré sitio junto a las begonias.'); }), op('Vuelvo cuando lo tenga')] })),
      { k: 'mata', tx: 'Derrota a la Sierpe Blanca en su Cubil', en: P('cubil', 2, -4), L: [['sierpe', 1]] },
      H('runa', 'Cuéntaselo a Runa', () => ({ t: '(No dice nada. Se quita el sombrero mordido.) Doce nombres descansan hoy. Coge lo que quieras de ella: una parte, no dos. Es de buena caza.', o: [op('Un colmillo', () => { acabaPremio('sierpe'); G.ganaRel('colmillo'); return null; }, { i: 'arma' }), op('Una escama', () => { acabaPremio('sierpe'); G.ganaRel('escama'); return null; }, { i: 'escudo' })] })),
    ], r: { gema: 8, luna: 6 }, cron: 'La Sierpe Blanca ha caído. El este vuelve a tener primavera.',
  },
};
const acabaPremio = k => acabaA(k), regaloM = (r, k = 'caldero') => { const ya = S().rel.list.includes(r); acabaA(k); if (ya) dar({ gema: 5, oro: 20 }); else G.ganaRel(r); return fin(ya ? 'Ese ya lo tienes. Se pondrían celosos. Toma gemas, que no hablan.' : 'Se usa con la Z. No lo agites. No lo mires mal. Y no le pongas nombre.'); };
const nombre = n => { acabaA('huesos'); G.fama(n); G.ganaRel('anillo'); return fin(n > 6 ? '«El que cerró la puerta». Sí. (Por primera vez en once años, Osorio se calla.) Han dejado esto en la losa. Es para ti.' : n > 2 ? 'Bienvenido a la familia, entonces. Han dejado esto en la losa. Creo que es para ti.' : '¿Concha? …Pues oye, le ha gustado. Han dejado esto en la losa.'); };
let camp = null; const campana = () => camp || (camp = (() => { const o = SITIOS.carri, c = { x: 70, z: 226 }; for (let t = .35; t < .75; t += .05) { const x = o.x + (c.x - o.x) * t, z = o.z + (c.z - o.z) * t; for (const [a, b] of [[0, 0], [7, 4], [-7, 4], [5, -8], [-6, -8], [12, 0], [-12, 0]]) if (okOut(x + a, z + b) && groundH(x + a, z + b) > 1.2 && roadD(x + a, z + b) > 4 && !lugarDe(x + a, z + b)) return { x: Math.round(x + a), z: Math.round(z + b) }; } return { x: 60, z: 236 }; })());
// La Dama del lago pone un acertijo
const ACE = [['Cuanto más me quitas, más grande soy. Tu gente me adora. ¿Qué soy?', ['Un agujero', 'El oro', 'La cerveza'], 0], ['Tengo barba y no soy enano, dientes y no muerdo. Abro lo que está cerrado. ¿Qué soy?', ['Una cabra', 'Una llave', 'Un abuelo'], 1], ['Todos me llevan, nadie me ve entera, y al morir es lo único que se queda. ¿Qué soy?', ['La sombra', 'La barba', 'El nombre'], 2]];
function dama(id) {
  const v = { name: 'La Dama del lago', tit: 'Voz bajo el agua', id: 9700, look: { f: 1, beard: 7, hair: 7, sk: 0, hc: 6, s: 1, w: .8, ph: 0 }, role: 'maga', cl: '#2f8f9a', piel: '#a8dcd8', traits: [], mood: 80 }, q = pick(ACE); let mal = 0;
  const pre = () => ({ a: '(El agua se levanta y tiene cara.)', t: q[0], o: q[1].map((t, i) => op(t, () => i === q[2] ? { t: 'Sí. (Se ríe y suben burbujas.) Cantaba porque nadie contestaba. Dile a tu barquero que habrá truchas. Y tú, toma: se le cayó a un rey que no supo contestar.', o: [op('¿Qué rey?', () => fin('No lo dijo. Bajaba muy deprisa.', { o: [op('Gracias, señora', gana)] })), op('Gracias, señora', gana)] } : (mal++, G.danoRey(3), { t: mal > 1 ? 'Tampoco. ¿Eres así de pequeño por dentro también?' : 'No. (Una ola te da en la cara con mucha puntería.)', o: [op('Otra vez', () => pre()), op('Vuelvo luego')] }))) }), gana = () => { sigue(id); G.ganaRel('broche'); G.confia('carri', 15); return null; };
  charla(v, { t: '¿Quién llama? ¿Eres comida, o eres visita?', o: [op('Visita. Vengo a escucharte cantar', () => ({ t: 'Oh. (Se sonroja, dentro de lo que puede un lago.) Casi nadie dice eso. Contéstame a una cosa y te dejaré algo.', o: [op('Pregunta', pre)] })), op('Las truchas no pican por tu culpa', () => ({ t: '¿Mi culpa? Las truchas son MIS vecinas. Contéstame a una cosa y hablaremos de truchas.', o: [op('Pregunta', pre)] }))] });
}

// ---------- Tablón: encargos sueltos ----------
const GENTE = ['Aldonza', 'Mencía', 'Brianda', 'Fadrique', 'Nuño', 'Telmo', 'Gonzalo', 'Bras', 'Hilda', 'Sancho'];
const caza = { lobo: ['Lobos junto al camino', 3, 22, 'Aúllan a la hora de la siesta.'], trasgo: ['Trasgos con saco', 4, 24, 'Se han llevado las sábanas. Y a la gallina que estaba dentro.'], arana: ['Telarañas donde no toca', 3, 28, 'Mi primo entró a por leña. Ha salido, pero envuelto.'], oso: ['Un oso con confianza', 1, 32, 'Se ha sentado en el banco del huerto. No se va.'], bandido: ['Peaje ilegal', 3, 34, 'Cobran por pasar. No dan recibo.'], arquero: ['Flechas sin firmar', 3, 28, 'Alguien practica con mi sombrero. Conmigo debajo.'], callado: ['Un Callado perdido', 3, 34, 'Llama a la puerta y pregunta por alguien que murió hace cien años.'] };
export function tablonDia(fz) {
  const a = av(); if (!fz && a.tabD === S().day) return; a.tabD = S().day; a.tab = a.tab.filter(t => S().day - t.d < 4 && !a.act[t.id]); while (a.tab.length < 3) {
    const id = '#' + S().nid++, r = Math.random(), n = nivelR(), quienP = pick(GENTE) + ' ' + pick(['de Vado Largo', 'de Los Carrizos', 'de Martillejo']), pu = quienP.includes('Vado') ? 'vado' : quienP.includes('Marti') ? 'marti' : 'carri'; let t;
    if (r < .55) { const L = Object.keys(caza).filter(k => (k !== 'callado' || S().day > 6) && !a.tab.some(q => q.m === k)), k = pick(L), c = caza[k], e = sitio(...[SITIOS[pu].x * .55 + 60 * .45, SITIOS[pu].z * .6 + 215 * .4], 6, 40), m = c[1] + (k === 'oso' ? 0 : n > 2 ? 2 : n > 0 ? 1 : 0); t = { m: k, n: c[0], x: c[3], fama: 4 + n, r: { oro: c[2] + n * 5 }, i: k === 'callado' ? 'calavera' : 'arma', pasos: [{ k: 'mata', tx: `${c[0]}: acaba con ${m === 1 ? MON[k].un : `${m} ${plu(k)}`}`, en: e, L: [[k, m]] }] }; }
    else if (r < .8) { const e = sitio(60, 240, 20, 90), q = pick([['cofre', 'El cofre de la dote', 'el cofre', 'Se cayó de la carreta. Estaba lleno. Lleno de mantas, pero lleno.'], ['sacoA', 'Un saco muy importante', 'el saco', 'No preguntes qué lleva. Si se mueve, no lo abras.'], ['campanaV', 'La campana del rebaño', 'la campana', 'Sin ella, las ovejas se creen libres.']]); t = { n: q[1], x: q[3], fama: 4, r: { oro: 16 + n * 4, lana: 4 }, i: 'aventura', pasos: [{ k: 'coge', tx: `Encuentra ${q[2]} por el valle`, n: q[2], m: q[0], gu: [Math.random() < .6 ? [pick(['lobo', 'trasgo', 'arana']), 2] : null], L: [e] }] }; }
    else { const k = pick(['queso', 'cerveza', 'lingote', 'guiso', 'lana', 'remedio'].filter(k => k !== 'remedio' || pu !== 'carri')), c = { queso: 8, cerveza: 10, lingote: 6, guiso: 12, lana: 6, remedio: 2 }[k]; t = { n: `Recado para ${quienP.split(' ')[0]}`, x: `Hace falta ${RES[k].n.toLowerCase()}, y rápido. No es para mí. Es para un amigo.`, fama: 5, r: { oro: Math.round(c * 2.6) }, i: k, ent: { p: pu, k, c }, pasos: [{ k: 'lleva', tx: `Lleva ${c} de ${RES[k].n.toLowerCase()} a ${SITIOS[pu].n}`, en: { x: SITIOS[pu].x, z: SITIOS[pu].z }, r: 9, ent: 1 }] }; }
    a.tab.push({ ...t, id, d: S().day, q: quienP, pu });
  }
}
export const plu = k => ({ lobo: 'lobos', trasgo: 'trasgos', arana: 'arañas', oso: 'osos', bandido: 'salteadores', arquero: 'arqueros', callado: 'Callados' })[k] || k;
export const cogeTab = id => { const a = av(), i = a.tab.findIndex(t => t.id === id); if (i < 0) return; const t = a.tab.splice(i, 1)[0]; empieza(id, t); };

// ---------- Cargar y contar ----------
G.alIni.unshift(() => { const s = G.S; s.av = Object.assign({ act: {}, hec: [], tab: [], tabD: 0, fama: 0, pers: {}, foco: null }, s.av || {}); for (const k of Object.keys(s.av.act)) { if (k[0] !== '#' && !AV[k]) { delete s.av.act[k]; continue; } const a = s.av.act[k]; a.v = { c: a.v && a.v.c, g: a.v && a.v.g }; } camp = null; tT = 0; });
G.alDia.push(() => { tablonDia(); if (G.rel('sello')) G.regala({ plata: 3, ...(S().day % 3 === 0 ? { gema: 1 } : {}) }, 'De Barbahúmeda'); });
export const ofrece = v => Object.keys(AV).filter(k => AV[k].de === v.pid && !av().act[k] && !G.hecha(k) && (!(k === 'grik') || !G.hecha('grikNo')) && AV[k].pre());
G.temas.push(v => { const o = []; for (const k in av().act) { const s = pasoA(k); if (s && s.k === 'habla' && s.q === v.pid) o.push({ t: defA(k).n, i: 'aventura', fuerte: 1, f: s.d }); } for (const k of ofrece(v)) o.push({ t: '¿Qué te preocupa?', i: AV[k].i, f: AV[k].intro }); return o; });
G.pistas = () => { const L = Object.keys(AV).filter(k => !av().act[k] && !G.hecha(k) && AV[k].pre() && !(k === 'grik' && G.hecha('grikNo'))); if (!L.length) return null; const k = pick(L), q = AV[k], v = quien(q.de), d = v.per ? PER[v.per].dentro ? 'junto al portón de tu mina' : v.per === 'fermin' ? 'en Los Carrizos' : 'en ' + PARAJES[PER[v.per].en[0]].n : 'en ' + SITIOS[v.v].n; return `${q.g} Habla con ${v.name}, ${d}.`; };
export { charla, saludo };
