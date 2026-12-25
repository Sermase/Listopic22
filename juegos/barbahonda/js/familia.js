// Familias: bodas, críos que crecen y apellidos que pesan
import { TS, idx, clamp, pick, emit, rnd } from './util.js';
import { KNAMES, TRAITS, ROLES, SAY } from './data.js';
import { G, DAY } from './estado.js';
import { buff, stop } from './sim.js';

const S = () => G.S; export const adult = d => d.role !== 'crio'; export const byId = id => S().dw.find(d => d.id === id); export const surname = d => d.name.split(' ').slice(1).join(' '); export const first = d => d.name.split(' ')[0];
export const kidsOf = d => S().dw.filter(k => k.pad && k.pad.includes(d.id)); const best = d => Object.keys(ROLES).filter(r => r !== 'libre' && r !== 'crio').sort((a, b) => (d.sk[b] || 0) - (d.sk[a] || 0))[0];
export function newKid(a, b) {
  const f = rnd.chance(.5) ? 1 : 0, L = { f, beard: 7, hair: f ? rnd.pick([3, 4, 6, 8, 7]) : rnd.pick([1, 1, 2, 8]), sk: rnd.pick([a, b]).look.sk, hc: (h => h === 6 || h === 7 ? rnd.i(0, 5) : h)(rnd.pick([a, b]).look.hc), s: rnd.r(.95, 1.05), w: rnd.r(.95, 1.05), ph: rnd.r(0, 9) }, used = new Set(S().dw.map(d => d.name)); let name, g = 0; do name = pick(f ? KNAMES.f : KNAMES.m) + ' ' + surname(rnd.pick([a, b])); while (used.has(name) && g++ < 30);
  const t1 = pick([...a.traits, ...b.traits]); let t2 = pick(Object.keys(TRAITS)); while (t2 === t1) t2 = pick(Object.keys(TRAITS)); const sk = {}; for (const r in ROLES) if (r !== 'libre' && r !== 'crio') sk[r] = 0; for (const p of [a, b]) { const r = best(p); sk[r] += (p.sk[r] || 0) * .15; }
  const d = { id: S().nid++, name, look: L, traits: [t1, t2], role: 'crio', kid: 0, pad: [a.id, b.id], sk, eat: 90, drink: 90, rest: 90, mood: 75, buffs: [], x: a.x, y: 0, z: Math.min(a.z, 124), ry: 0, an: 'idle', ph: 0, armed: 0, lv: 1, food: 'guiso', bedQ: 1, since: S().day }; S().dw.push(d); return d;
}
export function familyDay() {
  const s = S(), school = G.roomsOf('escuela').length;
  for (const d of [...s.dw]) if (d.role === 'crio') { d.kid = (d.kid || 0) + (school ? .205 : .145); if (school) { const p = byId(d.pad[s.day % 2]) || byId(d.pad[0]); if (p) { const r = best(p); d.sk[r] = (d.sk[r] || 0) + 14; } } if (d.kid >= 1) { d.role = 'libre'; d.kid = undefined; if (!d.look.f) d.look.beard = rnd.i(0, 6); d.grew = s.day; stop(d); const r = best(d); G.logit(`${d.name} ya es ${d.look.f ? 'mayor. Se ha hecho su primera trenza seria' : 'mayor. Le ha salido la primera barba seria'}.`); emit('grow', d, r); } }
  const A = s.dw.filter(adult), av = G.avgMood(); for (const d of A) if (d.par && !byId(d.par)) d.par = null;
  const single = A.filter(d => !d.par && !d.cons && !d.madre && d.mood > 52 && (!d.grew || s.day - d.grew > 3) && s.day - d.since > 0);
  if (single.length > 1 && av > 48 && Math.random() < .7) { const a = pick(single), kin = b => b === a || (a.pad && b.pad && a.pad.some(p => b.pad.includes(p))) || (a.pad || []).includes(b.id) || (b.pad || []).includes(a.id) || surname(a) === surname(b), L = single.filter(b => !kin(b)); if (L.length) { const b = pick(L.filter(b => b.look.f !== a.look.f).length && Math.random() < .88 ? L.filter(b => b.look.f !== a.look.f) : L); a.par = b.id; b.par = a.id; for (const d of [a, b]) buff(d, 'boda', 'recién casados', 14, DAY * 3); G.mood(4, `la boda de ${first(a)} y ${first(b)}`, 1.5); G.logit(`Se casan ${a.name} y ${b.name}. Lloró hasta el yunque.`); emit('wedding', a, b); } }
  const kids = s.dw.length - A.length, seen = new Set(); if (s.dw.length < 118 && kids < A.length * .55) for (const a of A) { if (!a.par || seen.has(a.id)) continue; const b = byId(a.par); if (!b) continue; seen.add(b.id); const n = kidsOf(a).filter(k => k.role === 'crio').length, tot = kidsOf(a).length; if (tot >= 4 || n >= 3 || a.mood < 50 || b.mood < 50 || s.day - (a.lastK || -9) < 3 || G.beds() < s.dw.length) continue; if (Math.random() < .5) { a.lastK = b.lastK = s.day; const k = newKid(a, b); for (const d of [a, b]) buff(d, 'bebe', 'hay bebé en casa', 12, DAY * 3); const nat = a.look.f !== b.look.f; G.logit(`${nat ? 'Ha nacido' : 'Ha llegado a casa'} ${k.name}. ${a.name.split(' ')[0]} y ${b.name.split(' ')[0]} no han dormido.`); emit('baby', k, a, b, nat); if (Math.random() < .5) break; } }
}
export function kidChoose(d, tools) {
  const { findSpot, toSpot, goTo, wander, night } = tools; const r = Math.random(); if (!night && r < .5) { const sp = findSpot(d, ['escuela'], 'seats'); if (sp) return toSpot(d, sp, { k: 'clase', t: 14 + Math.random() * 14 }); }
  if (r < .68) { const p = byId(d.pad && d.pad[d.id % 2]) || byId(d.pad && d.pad[0]); if (p && p.z < 126) { d.task = { k: 'pasea', t: 3 + Math.random() * 4 }; d.run = Math.random() < .4; if (goTo(d, clamp(Math.floor(p.x / TS), 0, 63), clamp(Math.floor(p.z / TS), 0, 63))) return; } }
  if (r < .88) { const L = S().dw.filter(k => k !== d && k.role === 'crio' && k.z < 126); if (L.length) { const o = pick(L); d.task = { k: 'jugar', t: 5 + Math.random() * 5 }; d.run = 1; if (Math.random() < .5) G.say(d, pick(['¡Te pillo!', '¡Tú la llevas!', '¡Soy un tejón!', '¡Al trono!']), 2.5); if (goTo(d, clamp(Math.floor(o.x / TS), 0, 63), clamp(Math.floor(o.z / TS), 0, 63))) return; } }
  d.run = Math.random() < .6; wander(d); if (Math.random() < .2) G.say(d, pick(SAY.crio), 3.2);
}
