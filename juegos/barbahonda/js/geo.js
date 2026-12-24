// Escultura: mallas por cajas biseladas, tornos y campos de distancia (SDF)
import * as THREE from './lib/three.module.min.js';
import { lin, clamp } from './util.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), _nm = new THREE.Matrix3();

// Tintes: 0 color propio, 1 color A del reino, 2 color B, 3 color de instancia, 4 color de instancia (metal ribete)
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.M = new THREE.Matrix4(); this.st = []; this.mat('#888888'); }
  mat(c, metal = 0, rough = .8, emis = 0, tint = 0) { this.col = typeof c === 'string' ? lin(c) : c; this.am = [metal, rough, emis, tint]; return this; }
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { this.M.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); if (this.st.length) this.M.premultiply(this.st[this.st.length - 1]); return this; }
  push(x, y, z, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) { this.at(x, y, z, rx, ry, rz, s, sy, sz); this.st.push(this.M.clone()); return this; }
  pop() { this.st.pop(); return this.at(); }
  v(x, y, z, nx, ny, nz, col, am) { _v.set(x, y, z).applyMatrix4(this.M); _n.set(nx, ny, nz).applyMatrix3(_nm.getNormalMatrix(this.M)).normalize(); this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); const c = col || this.col; this.c.push(c[0], c[1], c[2]); const a = am || this.am; this.a.push(a[0], a[1], a[2], a[3]); }
  tri(a, b, c) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const q of [a, b, c]) this.v(q[0], q[1], q[2], nx, ny, nz); return this; }
  quad(a, b, c, d) { return this.tri(a, b, c).tri(a, c, d); }
  // caja biselada, apoyada en su base (y de 0 a h)
  box(w, h, d, b = .03) {
    const x = w / 2, z = d / 2; b = Math.min(b, x * .9, h * .45, z * .9); const X = x - b, Z = z - b, y0 = 0, y1 = b, y2 = h - b, y3 = h;
    this.quad([-X, y3, Z], [X, y3, Z], [X, y3, -Z], [-X, y3, -Z]).quad([-X, y0, -Z], [X, y0, -Z], [X, y0, Z], [-X, y0, Z]);
    this.quad([-X, y1, z], [X, y1, z], [X, y2, z], [-X, y2, z]).quad([X, y1, -z], [-X, y1, -z], [-X, y2, -z], [X, y2, -z]);
    this.quad([x, y1, Z], [x, y1, -Z], [x, y2, -Z], [x, y2, Z]).quad([-x, y1, -Z], [-x, y1, Z], [-x, y2, Z], [-x, y2, -Z]);
    if (b > .001) {
      this.quad([-X, y2, z], [X, y2, z], [X, y3, Z], [-X, y3, Z]).quad([X, y2, -z], [-X, y2, -z], [-X, y3, -Z], [X, y3, -Z]).quad([x, y2, Z], [x, y2, -Z], [X, y3, -Z], [X, y3, Z]).quad([-x, y2, -Z], [-x, y2, Z], [-X, y3, Z], [-X, y3, -Z]);
      this.quad([X, y1, z], [x, y1, Z], [x, y2, Z], [X, y2, z]).quad([x, y1, -Z], [X, y1, -z], [X, y2, -z], [x, y2, -Z]).quad([-x, y1, Z], [-X, y1, z], [-X, y2, z], [-x, y2, Z]).quad([-X, y1, -z], [-x, y1, -Z], [-x, y2, -Z], [-X, y2, -z]);
      this.tri([X, y2, z], [x, y2, Z], [X, y3, Z]).tri([x, y2, -Z], [X, y2, -z], [X, y3, -Z]).tri([-x, y2, Z], [-X, y2, z], [-X, y3, Z]).tri([-X, y2, -z], [-x, y2, -Z], [-X, y3, -Z]);
    }
    return this;
  }
  // caja sin cara trasera, para adosar al muro
  nb(w, h, d) { const x = w / 2, z = d / 2, b = .05, X = x - b; return this.quad([-X, 0, z], [X, 0, z], [X, h, z], [-X, h, z]).quad([X, 0, z], [x, 0, z - b], [x, h, z - b], [X, h, z]).quad([-x, 0, z - b], [-X, 0, z], [-X, h, z], [-x, h, z - b]).quad([x, 0, z - b], [x, 0, -z], [x, h, -z], [x, h, z - b]).quad([-x, 0, -z], [-x, 0, z - b], [-x, h, z - b], [-x, h, -z]).quad([-x, h, z - b], [x, h, z - b], [x, h, -z], [-x, h, -z]).quad([-X, h, z], [X, h, z], [x, h, z - b], [-x, h, z - b]); }
  // torno: perfil [[r,y],...]; seg lados; flat para caras planas
  lathe(pr, seg = 12, flat = false, rot = 0) {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * 6.28319 + rot, a1 = (i + 1) / seg * 6.28319 + rot, am = (a0 + a1) / 2, s0 = Math.sin(a0), c0 = Math.cos(a0), s1 = Math.sin(a1), c1 = Math.cos(a1);
      for (let j = 0; j < pr.length - 1; j++) {
        const [r0, y0] = pr[j], [r1, y1] = pr[j + 1]; const dy = y1 - y0, dr = r1 - r0; let nr = dy, ny = -dr; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
        const N0 = flat ? [Math.sin(am) * nr, ny, Math.cos(am) * nr] : [s0 * nr, ny, c0 * nr], N1 = flat ? N0 : [s1 * nr, ny, c1 * nr];
        const A = [s0 * r0, y0, c0 * r0], B = [s1 * r0, y0, c1 * r0], C = [s1 * r1, y1, c1 * r1], E = [s0 * r1, y1, c0 * r1];
        if (r0 > 1e-5) { this.v(...A, ...N0); this.v(...B, ...N1); this.v(...C, ...N1); }
        if (r1 > 1e-5) { this.v(...A, ...N0); this.v(...C, ...N1); this.v(...E, ...N0); }
      }
    }
    return this;
  }
  cyl(r, h, seg = 10, r2 = r, flat = false) { return this.lathe([[0, 0], [r, 0], [r2, h], [0, h]], seg, flat); }
  ball(r, seg = 10, sy = 1) { const p = [], n = Math.max(4, seg >> 1); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * sy]); } for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.28319, a1 = (i + 1) / seg * 6.28319; for (let j = 0; j < n; j++) { const q = (a, k) => { const x = Math.sin(a) * p[k][0], y = p[k][1], z = Math.cos(a) * p[k][0]; this.v(x, y, z, x / r, y / (r * sy * sy), z / r); }; if (j) { q(a0, j); q(a1, j); q(a1, j + 1); } if (j < n - 1 || true) { q(a0, j); q(a1, j + 1); q(a0, j + 1); } } } return this; }
  gem(r, h, seg = 6, cap = .35, tilt = 0) { return this.lathe([[0, 0], [r * .8, 0], [r, h * (1 - cap) * .5], [r * .92, h * (1 - cap)], [tilt, h]], seg, true); }
  tube(pts, r, seg = 6, r2 = r) { for (let i = 0; i < pts.length - 1; i++) { const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), M = new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1)), o = this.M.clone(); this.M.multiply(M); const k = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1); this.lathe([[r + (r2 - r) * k, 0], [r + (r2 - r) * k1, l]], seg); this.M.copy(o); } return this; }
  // añade otra geometría ya hecha
  add(g, keep = true) { const P = g.attributes.position.array, Nn = g.attributes.normal.array, C = g.attributes.color.array, A = g.attributes.aMat.array, I = g.index ? g.index.array : null, L = I ? I.length : P.length / 3; for (let k = 0; k < L; k++) { const i = I ? I[k] : k; this.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2], keep ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]] : null, keep ? [A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3]] : null); } return this; }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(this.a), 4)); return g; }
}

// ---------- SDF ----------
const len = Math.hypot;
export const sph = (x, y, z, r) => (a, b, c) => len(a - x, b - y, c - z) - r;
export const ell = (x, y, z, rx, ry, rz) => (a, b, c) => { const p = (a - x) / rx, q = (b - y) / ry, s = (c - z) / rz, k0 = Math.sqrt(p * p + q * q + s * s); const u = p / rx, v = q / ry, w = s / rz, k1 = Math.sqrt(u * u + v * v + w * w); return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
export const cap = (x0, y0, z0, x1, y1, z1, r0, r1 = r0) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, l2 = dx * dx + dy * dy + dz * dz; return (a, b, c) => { const px = a - x0, py = b - y0, pz = c - z0; let t = (px * dx + py * dy + pz * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = px - dx * t, v = py - dy * t, w = pz - dz * t; return Math.sqrt(u * u + v * v + w * w) - (r0 + (r1 - r0) * t); }; };
export const rbox = (x, y, z, hx, hy, hz, r) => (a, b, c) => { const p = Math.abs(a - x) - hx + r, q = Math.abs(b - y) - hy + r, s = Math.abs(c - z) - hz + r; return len(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0) - r; };
export const tor = (x, y, z, R, r, sy = 1, sz = 1) => (a, b, c) => { const p = a - x, q = (b - y) / sy, s = (c - z) / sz; return len(len(p, s) - R, q * sy) - r; };
export const flat = (f, k, cz = 0) => (a, b, c) => f(a, b, (c - cz) * k + cz) / Math.max(1, k * .8);
export const strands = (f, n, amp, cx = 0, cz = 0) => (a, b, c) => { const d = f(a, b, c); return d > .08 ? d : d + Math.sin(Math.atan2(a - cx, c - cz) * n + Math.sin(b * 14) * .5) * amp; };

// prims: [{f, k, m:[hexcolor,metal,rough,emis,tint], sub, paint}]
export function sculpt(prims, bb, res) {
  const P = prims.map(p => ({ ...p, k: p.k || .001, c: p.m ? lin(p.m[0]) : null, a: p.m ? [p.m[1] || 0, p.m[2] ?? .8, p.m[3] || 0, p.m[4] || 0] : null }));
  const F = (x, y, z) => { let d = 1e9; for (const p of P) { if (p.paint) continue; const e = p.f(x, y, z), k = p.k; if (p.sub) { const h = clamp(.5 - .5 * (d + e) / k); d = d + (-e - d) * h + k * h * (1 - h); } else if (d > 1e8) d = e; else { const h = clamp(.5 + .5 * (d - e) / k); d = d + (e - d) * h - k * h * (1 - h); } } return d; };
  const mAt = (x, y, z) => { let d = 1e9, c = [1, 1, 1], a = [0, .8, 0, 0]; for (const p of P) { if (p.sub) continue; const e = p.f(x, y, z); if (p.paint) { if (e < 0) { const t = clamp(-e / p.k); c = c.map((q, i) => q + (p.c[i] - q) * t); if (t > .5) a = p.a; } continue; } if (d > 1e8) { d = e; c = p.c; a = p.a; continue; } const k = p.k * (p.hard ? .15 : .6), h = clamp(.5 + .5 * (d - e) / k); if (h > 0) { c = c === p.c ? c : c.map((q, i) => q + (p.c[i] - q) * h); if (h > .5) a = p.a; d = d + (e - d) * h; } } return [c, a]; };
  const [x0, y0, z0, x1, y1, z1] = bb, mx = Math.max(x1 - x0, y1 - y0, z1 - z0), s = mx / res, nx = Math.ceil((x1 - x0) / s) + 1, ny = Math.ceil((y1 - y0) / s) + 1, nz = Math.ceil((z1 - z0) / s) + 1;
  const V = new Float32Array(nx * ny * nz).fill(9), id = (i, j, k) => (k * ny + j) * nx + i, B = 4, far = s * B * .95 * 1.75;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = F(x0 + (i + B / 2) * s, y0 + (j + B / 2) * s, z0 + (k + B / 2) * s); if (Math.abs(c) > far) { const v = c > 0 ? 9 : -9; for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) V[id(a, b, c2)] = v; continue; }
    for (let c2 = k; c2 < Math.min(k + B, nz); c2++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++) V[id(a, b, c2)] = F(x0 + a * s, y0 + b * s, z0 + c2 * s);
  }
  const vi = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], col = [], mat = [], ind = [], e = s * .35;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0, m = 0; const q = [V[id(i, j, k)], V[id(i + 1, j, k)], V[id(i, j + 1, k)], V[id(i + 1, j + 1, k)], V[id(i, j, k + 1)], V[id(i + 1, j, k + 1)], V[id(i, j + 1, k + 1)], V[id(i + 1, j + 1, k + 1)]];
    for (let b = 0; b < 8; b++) if (q[b] < 0) m |= 1 << b; if (m === 0 || m === 255) continue;
    for (const [a, b, ax] of EDG) { const A = q[a] < 0, C = q[b] < 0; if (A === C) continue; const t = q[a] / (q[a] - q[b]); sx += (a & 1) + (ax === 0 ? t : 0); sy += (a >> 1 & 1) + (ax === 1 ? t : 0); sz += (a >> 2 & 1) + (ax === 2 ? t : 0); n++; }
    let x = x0 + (i + sx / n) * s, y = y0 + (j + sy / n) * s, z = z0 + (k + sz / n) * s, gx, gy, gz;
    for (let r = 0; r < 2; r++) { gx = F(x + e, y, z) - F(x - e, y, z); gy = F(x, y + e, z) - F(x, y - e, z); gz = F(x, y, z + e) - F(x, y, z - e); const l = len(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (!r) { const d = clamp(F(x, y, z), -s * .5, s * .5); x -= gx * d; y -= gy * d; z -= gz * d; } }
    vi[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz); const [c, a] = mAt(x, y, z); col.push(c[0], c[1], c[2]); mat.push(...a);
  }
  const fq = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) ind.push(a, c, b, a, d, c); else ind.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = V[id(i, j, k)] < 0;
    if (v !== V[id(i + 1, j, k)] < 0) fq(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !v);
    if (v !== V[id(i, j + 1, k)] < 0) fq(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !v);
    if (v !== V[id(i, j, k + 1)] < 0) fq(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !v);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(mat), 4)); g.setIndex(ind); return g;
}
const EDG = [[0, 1, 0], [2, 3, 0], [4, 5, 0], [6, 7, 0], [0, 2, 1], [1, 3, 1], [4, 6, 1], [5, 7, 1], [0, 4, 2], [1, 5, 2], [2, 6, 2], [3, 7, 2]];
