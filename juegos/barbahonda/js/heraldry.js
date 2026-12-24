// Escudos: forma, partición, esmaltes y emblema. Todo dibujado a mano, vectorial
export const SHAPES = [{ n: 'Clásico', p: 'M50 4 L94 4 L94 52 C94 84 72 104 50 116 C28 104 6 84 6 52 L6 4 Z' }, { n: 'Tajado', p: 'M20 4 L80 4 L95 20 L95 66 L50 116 L5 66 L5 20 Z' }, { n: 'Redondo', p: 'M50 6 C80 6 96 32 96 60 C96 88 80 114 50 114 C20 114 4 88 4 60 C4 32 20 6 50 6 Z' }, { n: 'Yunque', p: 'M4 6 L96 6 L96 34 L82 46 L82 84 L50 116 L18 84 L18 46 L4 34 Z' }];
export const PARTS = [{ n: 'Liso', d: '' }, { n: 'Partido', d: 'M50 0H100V120H50Z' }, { n: 'Cortado', d: 'M0 60H100V120H0Z' }, { n: 'Banda', d: 'M0 0H26L100 88V120H74L0 32Z' }, { n: 'Chevrón', d: 'M0 88L50 38L100 88V120L50 70L0 120Z' }, { n: 'Cuartelado', d: 'M50 0H100V60H50Z M0 60H50V120H0Z' }, { n: 'Jefe', d: 'M0 0H100V36H0Z' }, { n: 'Almenado', d: 'M0 120V66H14V54H28V66H43V54H57V66H72V54H86V66H100V120Z' }];
// Emblemas en un lienzo de 100x100
export const EMBLEMS = [
  { n: 'Picos cruzados', p: 'M18 22C32 10 50 8 62 14L56 22L88 78L80 84L47 28L40 34C34 28 26 24 18 22ZM82 22C68 10 50 8 38 14L44 22L12 78L20 84L53 28L60 34C66 28 74 24 82 22Z' },
  { n: 'Yunque', p: 'M8 30H34V26H86V40C74 42 66 48 64 56H70V64H76V76H24V64H30V56H36C36 48 26 42 8 38Z' },
  { n: 'Montaña', p: 'M4 82L36 24L50 48L62 32L96 82ZM36 24L28 40L36 46L42 40L46 42Z M44 82V66H56V82Z', eo: 1 },
  { n: 'Corona', p: 'M12 74L8 30L30 48L50 18L70 48L92 30L88 74ZM12 80H88V90H12Z' },
  { n: 'Martillo', p: 'M24 16H76V44H58V90H42V44H24Z M30 22V38H36V22Z M64 22V38H70V22Z', eo: 1 },
  { n: 'Cabra', p: 'M36 40C20 36 12 22 16 8C24 22 34 26 44 26H56C66 26 76 22 84 8C88 22 80 36 64 40L74 46L64 52L58 74L50 94L42 74L36 52L26 46ZM42 44L46 50L40 50ZM58 44L54 50L60 50Z', eo: 1 },
  { n: 'Cuervo', p: 'M10 34L30 22C40 14 52 18 56 28L62 42L94 74L70 68L78 84L60 72L52 74V88H46V74C32 70 26 56 28 40L10 38ZM36 28A3 3 0 1 0 42 28A3 3 0 1 0 36 28Z', eo: 1 },
  { n: 'Jarra', p: 'M22 26C18 12 32 8 38 14C44 4 60 6 62 14C72 10 78 20 72 28V36H82C92 36 92 72 82 72H72V88H22ZM72 44V64H80C84 64 84 44 80 44ZM32 40V76H38V40ZM46 40V76H52V40ZM60 40V76H64V40Z', eo: 1 },
  { n: 'Gema', p: 'M28 18H72L94 42L50 92L6 42ZM32 26L22 40H40ZM50 26L42 40H58ZM68 26L60 40H78ZM22 46L42 74L38 46ZM44 46L50 80L56 46ZM62 46L58 74L78 46Z', eo: 1 },
  { n: 'Seta', p: 'M50 10C78 10 94 32 92 52H62C60 66 64 78 70 90H30C36 78 40 66 38 52H8C6 32 22 10 50 10ZM30 28A6 6 0 1 0 42 28A6 6 0 1 0 30 28ZM58 24A7 7 0 1 0 72 24A7 7 0 1 0 58 24ZM46 42A5 5 0 1 0 56 42A5 5 0 1 0 46 42Z', eo: 1 },
  { n: 'Barba', p: 'M20 14C34 24 42 18 50 26C58 18 66 24 80 14C88 40 78 60 66 68L62 84L56 72L50 96L44 72L38 84L34 68C22 60 12 40 20 14ZM34 36C40 42 46 40 50 36C54 40 60 42 66 36C62 48 38 48 34 36Z', eo: 1 },
  { n: 'Llave', p: 'M50 6A20 20 0 1 0 50 46A20 20 0 1 0 50 6ZM50 16A10 10 0 1 1 50 36A10 10 0 1 1 50 16ZM45 46H55V94H45ZM55 66H72V74H55ZM55 80H78V88H55Z', eo: 1 },
  { n: 'Jabalí', p: 'M8 48C14 34 30 24 50 26L58 14L64 28C80 34 92 46 92 60L84 62C84 70 78 72 72 70L70 86H60V72H36L34 86H24L22 68C14 64 10 58 8 48ZM70 42A3.5 3.5 0 1 0 77 42A3.5 3.5 0 1 0 70 42ZM78 60L90 50L84 66Z', eo: 1 },
  { n: 'Estrella', p: 'M50 4L60 32L88 16L70 42L98 52L70 60L86 88L60 70L50 98L40 70L14 88L30 60L2 52L30 42L12 16L40 32Z' },
];
export const COLORS = ['#8b1e2d', '#b4462a', '#c98a1b', '#4c6b2f', '#1f5f4e', '#1d5c74', '#27407e', '#4b2f73', '#7b2d62', '#3a2a22', '#22262e', '#6d7680'];
export const METALS = ['#f0c24a', '#e9e4d6', '#c9d3dc', '#d98a4a', '#a9efe8', '#1b1c22'];
export const defHer = () => ({ shape: 0, part: 1, a: '#8b1e2d', b: '#f0c24a', em: 0, m: '#e9e4d6' });
export function crestSVG(h, cls = '') { const id = 'e' + Math.random().toString(36).slice(2, 8), S = SHAPES[h.shape], E = EMBLEMS[h.em]; return `<svg class="${cls}" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="${id}"><path d="${S.p}"/></clipPath></defs><g clip-path="url(#${id})"><rect width="100" height="120" fill="${h.a}"/><path d="${PARTS[h.part].d}" fill="${h.b}"/><path d="M0 0H50V120H0Z" fill="#fff" opacity=".07"/></g><g transform="translate(19 24) scale(.62)"><path d="${E.p}" fill="${h.m}" stroke="rgba(10,8,6,.75)" stroke-width="7" stroke-linejoin="round" paint-order="stroke" fill-rule="${E.eo ? 'evenodd' : 'nonzero'}"/></g><path d="${S.p}" fill="none" stroke="#0d0b0a" stroke-width="7"/><path d="${S.p}" fill="none" stroke="${h.m}" stroke-width="3"/></svg>`; }
function paint(x, h, w, ht, banner) { // pinta campo+partición+emblema en canvas
  x.save(); x.fillStyle = h.a; x.fillRect(0, 0, w, ht); x.save(); x.scale(w / 100, ht / 120); x.fillStyle = h.b; x.fill(new Path2D(PARTS[h.part].d)); x.restore();
  const E = EMBLEMS[h.em], s = w / 100 * (banner ? .74 : .62); x.translate(w / 2 - 50 * s, ht * (banner ? .42 : .47) - 50 * s); x.scale(s, s); const P = new Path2D(E.p); x.lineJoin = 'round'; x.strokeStyle = 'rgba(10,8,6,.8)'; x.lineWidth = 8; x.stroke(P); x.fillStyle = h.m; x.fill(P, E.eo ? 'evenodd' : 'nonzero'); x.restore();
}
export function bannerCanvas(h) { const c = document.createElement('canvas'); c.width = 256; c.height = 476; const x = c.getContext('2d'); x.save(); x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 0); x.lineTo(256, 400); x.lineTo(192, 476); x.lineTo(128, 410); x.lineTo(64, 476); x.lineTo(0, 400); x.closePath(); x.clip(); paint(x, h, 256, 476, true); x.strokeStyle = h.m; x.lineWidth = 14; x.stroke(); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.strokeRect(16, 16, 224, 6); x.fillStyle = h.m; x.fillRect(0, 26, 256, 5); for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 32 + 4, 50); x.lineTo(i * 32 + 16, 36); x.lineTo(i * 32 + 28, 50); x.fill(); } x.restore(); return c; }
