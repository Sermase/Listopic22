// Enanos: piezas instanciadas, animación por oficio y retratos
import * as THREE from './lib/three.module.min.js';
import { lin, clamp, hash3 } from './util.js';
import { ROLES } from './data.js';
import { matProp, matPropD, matDwarf, matDwarfD, matShadow, U } from './materials.js';
import { Geo } from './geo.js';

export const SKINS = ['#eab394', '#d99a78', '#c78360', '#f0c3a8', '#a2694a', '#7c4c34', '#dfa58c'];
export const HAIRC = ['#6b3a1e', '#a8481f', '#c9772e', '#d9a94e', '#2b211c', '#4a3527', '#8d8a86', '#d8d4cc', '#7a1f1a'];
export const newLook = R => { const f = R.chance(.5) ? 1 : 0; return { f, beard: f ? (R.chance(.1) ? R.i(0, 4) : 7) : R.i(0, 6), hair: f ? R.pick([3, 4, 5, 6, 6, 7, 8, 1]) : R.pick([0, 1, 2, 3, 1]), sk: R.i(0, 6), hc: R.i(0, 8), s: R.r(.93, 1.07), w: f ? R.r(.93, 1.08) : R.r(.96, 1.14), ph: R.r(0, 9) }; };
// atuendo por oficio: [torso, brazos, gorro, herramienta]
const KIT = { libre: ['tunica', 'tela', null, null], minero: ['mandil', 'tela', 'minero', 'pico'], cantero: ['mandil', 'tela', 'panuelo', 'martillo'], hortelano: ['tunica', 'tela', 'gorro', 'cesta'], tabernero: ['mandil', 'tela', null, 'jarra'], aguador: ['tunica', 'tela', 'panuelo', 'cubo'], herrero: ['mandil', 'hierro', null, 'martillo'], joyero: ['toga', 'tela', null, 'gema'], escriba: ['toga', 'tela', 'capucha', 'libro'], guardia: ['coraza', 'hierro', 'yelmo', 'hacha'], bardo: ['tunica', 'tela', 'pluma', 'laud'], rey: ['real', 'real', 'corona', 'cetro'], pastor: ['tunica', 'tela', 'pluma', 'cayado'], crio: ['tunica', 'tela', null, 'espadin'] };
const FEM = { tunica: 'vestido', mandil: 'mandilF', toga: 'togaF', coraza: 'corazaF', real: 'realF' };
const PELO = { cabra: ['#efe6d6', '#8a6a4c', '#4a3b32', '#d9cbb4'], jabali: ['#5a4536', '#6e5440', '#3f332b'], tejon: ['#ffffff'] };

let _l; const LIDS = () => { if (_l) return _l; const g = new Geo().mat('#f3cfc2', 0, .6, 0, 3); for (const s of [-1, 1]) g.at(s * .0735, .262, .1645).ball(.0385, 10); return _l = g.done(); };
let _s; const SHA = () => { if (_s) return _s; _s = new THREE.PlaneGeometry(1, 1); _s.rotateX(-Math.PI / 2); return _s; };
const capeGeo = () => { const g = new Geo().mat('#ffffff', 0, .9, 0, 1), n = 14, m = 7, P = (i, j) => { const a = (i / n - .5) * 2.5, t = j / m, r = (.24 + .24 * t) * (1 + .07 * Math.cos(a * 9) * t), y = .56 - 1.0 * t; return [Math.sin(a) * r * 1.12, y, -Math.cos(a) * r * (.86 + t * .25) - .02]; }; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (j === m - 1) g.mat('#ffffff', 0, .9, 0, 2); else g.mat('#ffffff', 0, .9, 0, 1); g.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)); } return g.done(); };

const M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4(), MB = new THREE.Matrix4(), MT = new THREE.Matrix4(), MH = new THREE.Matrix4(), MA = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), V1 = new THREE.Vector3(), C = new THREE.Color();
const cmp = (m, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { E.set(rx, ry, rz); return m.compose(V.set(x, y, z), Q.setFromEuler(E), V1.set(s, s, s)); };
const BL = [1, 1, 1], sph = new THREE.Sphere(new THREE.Vector3(), 1.6), fru = new THREE.Frustum(), pm = new THREE.Matrix4();

export class DwarfRenderer {
  constructor(scene, lo, hi, tools) { this.scene = scene; this.lo = lo; this.hi = hi; this.tools = tools; this.pools = new Map(); this.cape = DwarfRenderer.cape || (DwarfRenderer.cape = capeGeo()); }
  pool(n, q) { const k = n + (q ? '!' : ''); let p = this.pools.get(k); if (!p) { const g = n === 'sombra' ? SHA() : n === 'capa' ? this.cape : n === 'lids' ? LIDS() : n.startsWith('tool_') ? this.tools[n] : (q && this.hi ? this.hi[n] : null) || this.lo[n]; if (!g) return null; const cap = q ? 30 : n === 'sombra' ? 330 : n === 'leg' || n === 'cabraP' ? 340 : 190, m = new THREE.InstancedMesh(g, n === 'sombra' ? matShadow : n === 'capa' || n === 'tool_hacha' || n === 'cuervoA' ? matDwarfD : matDwarf, cap); if (n === 'sombra') m.renderOrder = 1; m.setColorAt(0, C); m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); p = { m, n: 0, cap, real: q && this.hi && this.hi[n] }; this.pools.set(k, p); } return p; }
  setHi(hi) { this.hi = hi; for (const [k, p] of [...this.pools]) if (k.endsWith('!')) { this.scene.remove(p.m); p.m.dispose(); this.pools.delete(k); } }
  put(n, q, mat, col) { const p = this.pool(n, q); if (!p || p.n >= p.cap) return; mat.toArray(p.m.instanceMatrix.array, p.n * 16); const c = p.m.instanceColor.array; c[p.n * 3] = col[0]; c[p.n * 3 + 1] = col[1]; c[p.n * 3 + 2] = col[2]; p.n++; }
  draw(list, time, cam, hiD = 15, maxHi = 14, animals, extra) {
    for (const p of this.pools.values()) p.n = 0; let nh = 0; const e = cam.matrixWorld.elements; pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fru.setFromProjectionMatrix(pm);
    for (const d of list) {
      if (d.hide) continue; sph.center.set(d.x, d.y + .7, d.z); if (!fru.intersectsSphere(sph)) continue; const dist = Math.hypot(d.x - e[12], d.y - e[13], d.z - e[14]); const q = this.hi && (d.king || dist < hiD) && nh < maxHi ? (nh++, 1) : 0; this.one(d, time, q, dist);
    }
    if (animals) for (const a of animals) { sph.center.set(a.x, a.y + .5, a.z); if (fru.intersectsSphere(sph)) this.animal(a, time); }
    if (extra) extra(this);
    for (const p of this.pools.values()) { p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) { p.m.instanceMatrix.needsUpdate = true; p.m.instanceColor.needsUpdate = true; } }
  }
  one(d, time, q, dist = 0) {
    const L = d.look, K = KIT[d.king ? 'rey' : d.role] || KIT.libre, t = time + L.ph, an = d.an || 'idle'; let by = 0, lean = Math.sin(t * 1.4) * .012, twist = 0, lx = 0, rx = 0, la = [-.08, 0, -.13], ra = [-.08, 0, .13], hx = Math.sin(t * .7) * .05, hy = Math.sin(t * .43) * .16 + (d.hy || 0), roll = 0, tool = K[3], tr = 1.35, off = 0, shield = 0, kz = 0;
    const s = (f, a = 1, o = 0) => Math.sin(t * f + o) * a;
    if (an === 'walk') { const p = d.ph || 0, w = Math.sin(p); lx = w * .75; rx = -w * .75; la[0] = -w * .6; ra[0] = w * .5 - (tool ? .45 : 0); by = Math.abs(Math.cos(p)) * .045; lean = .09 + (d.run ? .12 : 0); twist = w * .08; roll = w * .045; hy = (d.hy || 0); }
    else if (an === 'pico' || an === 'golpear' || an === 'martillo') { const f = an === 'martillo' ? 5.2 : 3.9, c = (t * f / 6.283) % 1, k = c < .62 ? c / .62 : 1 - (c - .62) / .38, up = k * k * (3 - 2 * k); ra = [-.65 - up * (an === 'martillo' ? 1.5 : 2.05), 0, -.15]; la = an === 'martillo' ? [-.7, 0, .25] : [-.65 - up * 1.9, 0, .3]; lean = .22 - up * .3; tr = 1.2 - up * .5; lx = .25; rx = -.25; if (an === 'golpear') twist = up * .4; if (an === 'martillo') tool = 'martillo'; }
    else if (an === 'agachar') { lean = .75 + s(1.6, .08); ra[0] = -.9 + s(3, .25); la[0] = -.9 + s(3, .25, 2); by = -.05; tool = null; hx = -.2; }
    else if (an === 'bombear') { const k = s(3.4); ra[0] = -1.5 + k * .55; la[0] = -1.5 + k * .55; lean = .12 - k * .16; tool = null; }
    else if (an === 'remover') { ra = [-1.25 + s(3, .14), s(3, .3, 1.5), -.2]; la = [-.5, 0, -.4]; lean = .16; tool = null; }
    else if (an === 'fino') { ra = [-1.35 + s(6, .05), 0, -.35]; la = [-1.35, 0, .35]; lean = .24; hx = .3; hy *= .2; tool = 'gema'; tr = 1.5; }
    else if (an === 'leer') { ra = [-1.15, 0, -.35]; la = [-1.15 + s(.8, .05), 0, .35]; hx = .28; hy = s(.5, .22); tool = 'libro'; tr = 1.2; }
    else if (an === 'sentado' || an === 'comer') { by = -.2; lx = rx = -1.45; ra[0] = -.75; la[0] = -.7; tool = an === 'comer' ? 'jarra' : null; if (an === 'comer') { const k = Math.max(0, s(1.3)); ra = [-1.1 - k * 1.05, 0, -.3 * k]; tr = 1.5 - k * .3; hx = -k * .2; } }
    else if (an === 'dormir') { off = 1; tool = null; la = [-.12, 0, .1]; ra = [-.42 + s(1.1, .05), 0, -.62]; hx = 0; hy = .25; }
    else if (an === 'rezo') { by = -.24; lx = rx = 1.35; ra = [-1.0, 0, -.5]; la = [-1.0, 0, .5]; hx = .35; lean = .15; tool = null; kz = .1; }
    else if (an === 'baile') { const k = s(7); by = Math.abs(k) * .16; ra = [-2.7 + s(7, .3), 0, .3]; la = [-2.7 - s(7, .3), 0, -.3]; lx = k * .6; rx = -k * .6; roll = s(3.5, .12); tool = Math.sin(L.ph * 7) > 0 ? 'jarra' : null; twist = s(3.5, .4); }
    else if (an === 'hablar') { ra = [-.8 + s(4.3, .35), 0, .2 + s(3, .2)]; la = [-.4 + s(3.7, .3, 2), 0, -.25]; hx = s(5, .06); tool = null; }
    else if (an === 'cantar') { ra = [-.75 + s(9, .14), 0, -.55]; la = [-1.15, 0, .1]; roll = s(2.2, .07); hx = -.18 + s(2.2, .08); tool = 'laud'; tr = 0; }
    else if (an === 'firme') { ra = [-.72, 0, .18]; la = [-.5, 0, -.1]; tr = .72; hx = 0; hy *= .5; shield = 1; }
    else if (an === 'arenga') { ra = [-2.8 + s(8, .12), 0, .12]; la = [-.6, 0, -.6]; lean = -.1; hx = -.25; }
    else if (an === 'enfado') { ra = [-1.1, 0, -.75]; la = [-1.1, 0, .75]; hx = .12; hy = s(2.2, .28); tool = null; lean = -.04; }
    else if (tool === 'pico' || tool === 'martillo') { tr = 1.9; ra = [-.35, 0, .1]; }
    if (d.role === 'guardia' && !d.king) { if (!d.armed) { tool = an === 'golpear' ? 'martillo' : null; shield = 0; } else if (an === 'walk' || an === 'idle') { shield = 1; tr = .85; ra[0] = Math.min(ra[0], -.6); } }
    if (d.king && an !== 'walk' && an !== 'idle' && an !== 'arenga' && an !== 'sentado' && an !== 'pico') tool = tool === 'cetro' ? null : tool; if (d.king && an === 'pico') tool = 'pico'; if (d.king && an === 'sentado') { tool = 'cetro'; ra = [-1.0, 0, .3]; la = [-.95, 0, -.3]; tr = 1.0; } if (d.tool !== undefined) tool = d.tool;
    if (d.role === 'crio' && !d.king) { if (tool === 'jarra' || an !== 'idle' && an !== 'walk') tool = null; if (L.ph % 2 > 1) tool = null; } const gr = d.role === 'crio' && !d.king ? .44 + .46 * (d.kid || 0) : 1, S = L.s * (d.king ? 1.12 : 1) * gr, sk = lin(SKINS[L.sk]), hc = lin(HAIRC[L.hc]), cl = lin(ROLES[d.role] ? ROLES[d.role].c : '#888888');
    if (off) { cmp(M0, d.x, d.y + .62, d.z, 0, d.ry, 0, S); cmp(M1, 0, 0, .55, -Math.PI / 2, 0, 0); M0.multiply(M1); } else { cmp(M0, d.x, d.y + by * S, d.z, 0, d.ry, roll, S); if (L.w !== 1) M0.scale(V.set(L.w, 1, L.w)); }
    if (!off) { cmp(M1, d.x, (d.fy ?? d.y) + .035, d.z, 0, d.ry, 0, 1.25 * S); this.put('sombra', 0, M1, BL); }
    // piernas
    cmp(M1, -.145, .445, kz, lx); this.put('leg', q, MA.multiplyMatrices(M0, M1), cl); cmp(M1, .145, .445, kz, rx); this.put('leg', q, MA.multiplyMatrices(M0, M1), cl);
    cmp(M1, 0, .5, 0, lean, twist); MB.multiplyMatrices(M0, M1); const tor = L.f && FEM[K[0]] ? FEM[K[0]] : K[0]; this.put('torso_' + tor, q, MB, cl);
    if (d.king || (d.role === 'guardia' && d.lv > 3)) { cmp(M1, 0, 0, -.02, (an === 'walk' ? .22 + (d.run ? .25 : 0) : .03) + s(1.3, .03), 0, 0); this.put('capa', 0, MA.multiplyMatrices(MB, M1), [1, 1, 1]); }
    const kidH = gr < 1 ? 1.34 - .3 * (d.kid || 0) : 1; cmp(M1, 0, .54, .02, hx, hy, 0, kidH); MH.multiplyMatrices(MB, M1); this.put(gr < 1 ? 'headK' : L.f ? 'headF' : 'headM', q, MH, sk); if (L.beard !== 7 && gr === 1) this.put('beard' + L.beard, q, MH, hc);
    const hat = d.hat !== undefined ? d.hat : K[2], frente = !hat || hat === 'capucha' || hat === 'corona'; if (dist < 40) { const m = d.king ? 70 : d.mood ?? 60, ang = an === 'enfado' ? .5 : an === 'pico' || an === 'golpear' ? .22 : m < 32 ? .34 : m < 45 ? .12 : m > 74 ? -.16 : -.02, up = m > 74 || an === 'cantar' ? .012 : 0, sad = m < 45 && d.traits && !d.traits.includes('grunon') ? -1 : 1, cy = gr < 1 ? .302 : .328, cz = gr < 1 ? .186 : .19, cn = L.f || gr < 1 ? 'f' : ''; if (frente) { cmp(M1, .085, cy + up, cz, 0, 0, ang * sad); this.put('cejaR' + cn, q, MA.multiplyMatrices(MH, M1), hc); cmp(M1, -.085, cy + up, cz, 0, 0, -ang * sad); this.put('cejaL' + cn, q, MA.multiplyMatrices(MH, M1), hc); } if (dist < 16 && (L.beard === 7 || gr < 1) && (m > 66 || m < 40)) { if (gr < 1) { cmp(M1, 0, -.018, -.004); this.put(m > 66 ? 'bocaA' : 'bocaT', 0, MA.multiplyMatrices(MH, M1), BL); } else this.put(m > 66 ? 'bocaA' : 'bocaT', 0, MH, BL); } }
    if (an === 'dormir' || (t * .37 + L.ph) % 1.6 < .045) { if (gr < 1) { cmp(M1, 0, -.045, -.006, 0, 0, 0, 1.13); this.put('lids', 0, MA.multiplyMatrices(MH, M1), sk); } else this.put('lids', 0, MH, sk); }
    if (L.hair && !(hat && [2, 5, 7].includes(L.hair) && hat !== 'corona') && hat !== 'capucha') { if (L.f || gr < 1) { cmp(M1, 0, .02, -.008, -.05); this.put('hair' + L.hair, q, MA.multiplyMatrices(MH, M1), hc); } else this.put('hair' + L.hair, q, MH, hc); } if (hat) this.put('hat_' + hat, q, MH, cl);
    const aw = L.f ? .268 : .3; cmp(M1, aw, .5, 0, ...ra); MT.multiplyMatrices(MB, M1); this.put('armR_' + K[1], q, MT, cl); if (K[1] !== 'hierro') this.put('handR', q, MT, sk);
    if (tool) { cmp(M1, .025, -.5, .12, tool === 'laud' ? .7 : tr, tool === 'laud' ? .2 : 0, tool === 'laud' ? .4 : 0); this.put('tool_' + tool, 0, MA.multiplyMatrices(MT, M1), [1, 1, 1]); }
    cmp(M1, -aw, .5, 0, ...la); MT.multiplyMatrices(MB, M1); this.put('armL_' + K[1], q, MT, cl); if (K[1] !== 'hierro') this.put('handL', q, MT, sk);
    if (shield) { cmp(M1, -.03, -.36, .05, 0, -.5, 0); this.put('tool_escudo', 0, MA.multiplyMatrices(MT, M1), [1, 1, 1]); }
  }
  animal(a, time) {
    const w = Math.sin(a.ph || 0) * (a.mv ? .62 : 0), t = time + a.id, sz = a.sz || 1, col = lin((PELO[a.k] || PELO.cabra)[a.id % (PELO[a.k] || PELO.cabra).length]); if (a.k === 'cuervo') { const fl = a.fly ? Math.sin(t * 13) * .8 : 1.35; cmp(M0, a.x, a.y, a.z, a.fly ? -.1 : -.35, a.ry, a.roll || 0, 1.5); this.put('cuervoB', 0, M0, BL); cmp(M1, .03, .02, 0, 0, 0, fl); this.put('cuervoA', 0, MA.multiplyMatrices(M0, M1), BL); cmp(M1, -.03, .02, 0, 0, Math.PI, fl); M1.scale(V.set(1, 1, -1)); this.put('cuervoA', 0, MA.multiplyMatrices(M0, M1), BL); return; }
    const jump = a.mv && a.run ? Math.abs(Math.sin(a.ph * .5)) * .14 : 0; cmp(M0, a.x, a.y + jump, a.z, 0, a.ry, Math.sin(a.ph || 0) * (a.mv ? .03 : 0), sz); cmp(M1, a.x, a.y + .03, a.z, 0, a.ry, 0, 1); M1.scale(V.set(.8 * sz, 1, 1.35 * sz)); this.put('sombra', 0, M1, BL);
    const L = a.k === 'jabali' ? [.13, .33, .22, -.28] : a.k === 'tejon' ? [.11, .13, .14, -.2] : [.1, .5, .22, -.24]; this.put(a.k + 'B', 0, M0, col);
    if (a.k === 'cabra') { const eat = a.eat ? .95 + Math.sin(t * 6) * .06 : Math.sin(t * .8) * .08; cmp(M1, 0, .93, .38, eat, a.mv ? 0 : Math.sin(t * .5) * .4); if (a.eat) M1.setPosition(0, .8, .46); this.put('cabraH', 0, MA.multiplyMatrices(M0, M1), col); }
    for (const [x, z, s] of [[L[0], L[2], 1], [-L[0], L[2], -1], [L[0], L[3], -1], [-L[0], L[3], 1]]) { cmp(M1, x, L[1], z, w * s); this.put(a.k + 'P', 0, MA.multiplyMatrices(M0, M1), col); }
  }
  // brazo del rey en primera persona; k: avance del golpe 0..1
  hand(cam, k, tool, f, mv) {
    const h = Math.sin(Math.min(1, Math.sqrt(k)) * Math.PI), sk = this.kingSkin || lin(SKINS[0]), z = .86, q = .3, wy = Math.abs(Math.sin(mv)) * .014, wx = Math.sin(mv) * .01; cmp(M1, .33 * clamp(cam.aspect * 1.02, .52, 1) - h * .13 * clamp(cam.aspect, .4, 1) + wx, -.34 - wy + h * .05, -.1 - h * .12, 0, Math.PI, 0, z); cmp(MB, 0, 0, 0, 0, 0, 0, q); MB.premultiply(cam.matrixWorld); MT.multiplyMatrices(MB, M1); cmp(M1, 0, 0, 0, -1.42 + h * .3, -.28 - h * .25, 0); MT.multiply(M1);
    this.put('armR_real', 1, MT, BL); this.put('handR', 1, MT, sk); if (tool) { cmp(M1, .025, -.5, .12, tool === 'bloque' ? 1.45 : 1.15 + h * .95, 0, tool === 'bloque' ? .5 : -.15); MA.multiplyMatrices(MT, M1); if (tool === 'pico' || tool === 'martillo') { cmp(M1, 0, 0, 0, 0, tool === 'pico' ? 1.05 : .6, 0, tool === 'pico' ? .92 : .74); MA.multiply(M1); } this.put('tool_' + tool, 0, MA, BL); }
  }
}

// Retratos: un pequeño estudio con luz de día
export class Studio {
  constructor(renderer, lo, hi, tools) { this.r = renderer; this.scene = new THREE.Scene(); this.dr = new DwarfRenderer(this.scene, lo, hi, tools); this.cam = new THREE.PerspectiveCamera(24, 1, .1, 50); this.rt = new THREE.WebGLRenderTarget(160, 160); this.cache = new Map(); }
  shot(d, key) {
    if (key && this.cache.has(key)) return this.cache.get(key); const X = 64, Z = 420; const o = { ...d, x: X, y: 0, z: Z, ry: -.32, an: 'idle', hide: 0, hy: 0, tool: null }; const gh = d.role === 'crio' && !d.king ? (.44 + .46 * (d.kid || 0)) : 1, hy = 1.14 * gh + (gh < 1 ? .06 : 0), zd = gh < 1 ? .62 + gh * .3 : 1; this.cam.fov = 24; this.cam.position.set(X, hy + .1, Z + 2.55 * zd); this.cam.lookAt(X, hy, Z); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix();
    const sv = [U.uDirect.value, U.uFog.value.x, U.uSunCol.value.clone(), U.uSkyFog.value.clone(), U.uTime.value, U.uTorch.value.w]; U.uDirect.value = 1; U.uFog.value.x = 0; U.uSunCol.value.setRGB(2.1, 1.7, 1.25); U.uSkyFog.value.setRGB(.5, .58, .75); U.uTorch.value.w = 0; this.dr.draw([o], 1, this.cam, 99);
    const url = this.grab(sv); if (key) this.cache.set(key, url); return url;
  }
  // miniatura de un animal u objeto; add(scene) coloca las mallas y devuelve cómo quitarlas
  thing(key, add, h = 1, dist = 4) {
    if (this.cache.has(key)) return this.cache.get(key); const X = 64, Z = 420, un = add(this.scene, X, Z, this); this.cam.fov = 30; this.cam.position.set(X + dist * .5, h * .55 + dist * .38, Z + dist * .86); this.cam.lookAt(X, h * .5, Z); this.cam.updateMatrixWorld(); this.cam.updateProjectionMatrix(); const sv = [U.uDirect.value, U.uFog.value.x, U.uSunCol.value.clone(), U.uSkyFog.value.clone(), U.uTime.value, U.uTorch.value.w]; U.uDirect.value = 1; U.uFog.value.x = 0; U.uSunCol.value.setRGB(2.1, 1.7, 1.25); U.uSkyFog.value.setRGB(.5, .58, .75); U.uTorch.value.w = 0; this.dr.draw([], 1, this.cam, 99, 0, un.animals); const url = this.grab(sv); un.off && un.off(); this.cache.set(key, url); return url;
  }
  grab(sv) {
    const cc = new THREE.Color(); this.r.getClearColor(cc); const ca = this.r.getClearAlpha(); this.r.setRenderTarget(this.rt); this.r.setClearColor(0x000000, 0); this.r.clear(); this.r.render(this.scene, this.cam); const b = new Uint8Array(160 * 160 * 4); this.r.readRenderTargetPixels(this.rt, 0, 0, 160, 160, b); this.r.setRenderTarget(null); this.r.setClearColor(cc, ca);
    U.uDirect.value = sv[0]; U.uFog.value.x = sv[1]; U.uSunCol.value.copy(sv[2]); U.uSkyFog.value.copy(sv[3]); U.uTorch.value.w = sv[5];
    const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), im = x.createImageData(160, 160); for (let y = 0; y < 160; y++) im.data.set(b.subarray((159 - y) * 640, (160 - y) * 640), y * 640); x.putImageData(im, 0, 0); return c.toDataURL();
  }
}
