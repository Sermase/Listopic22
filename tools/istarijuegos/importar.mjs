// Trae la última versión de un juego (la que se edita con Claude) y la adapta a listopic.es.
// Uso: node tools/istarijuegos/importar.mjs <juego> <carpeta con su index.html>
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Dónde y cómo se pinta el botón «Más juegos» dentro de cada juego.
const BOTON = {
  ajolotes: { en: '#start .row, #pO .row:last-child', estilo: 'background:#0b6a6b' },
  barbahonda: { en: '.fila2' },
  'mamporro-87': { en: '#menu .opt' },
  'otra-ronda': { en: '.topbar', clase: 'iconbtn', estilo: 'order:-1', oculto: '#btn-exit:not([hidden])' },
  wokamon: { en: '.intro .panel', clase: 'soft', y: ':has(> label > #snd)', yClase: 'line' },
};

const [juego, origen] = process.argv.slice(2);
if (!BOTON[juego] || !origen || !existsSync(join(origen, 'index.html'))) {
  console.error(`Uso: importar.mjs <${Object.keys(BOTON).join('|')}> <carpeta>`);
  process.exit(1);
}
const destino = join(dirname(fileURLToPath(import.meta.url)), '../../juegos', juego);
cpSync(origen, destino, { recursive: true });

const pagina = join(destino, 'index.html');
let html = readFileSync(pagina, 'utf8');
// Nada de código ni fuentes de terceros: esta web comparte origen (y sesión) con Listopic.
const fuentes = /<link[^>]+fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/g;
const usaGoogle = fuentes.test(html);
html = html.replace(fuentes, '');
if (juego === 'ajolotes') html = html.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/build\/three\.min\.js/, 'three.min.js');
// Textos que solo tienen sentido dentro de Claude.
if (juego === 'ajolotes') html = html.replace('Aquí no hay conexión con otros jugadores. Hay que abrir el juego en claude.ai con la sesión iniciada y tenerlo compartido.', 'En esta web todavía no se puede. De momento, dos en el mismo teclado.');
const externos = [...html.matchAll(/<script[^>]+src=["']?(https?:[^"'\s>]+)/g)].map((m) => m[1]);
if (externos.length) {
  console.error(`Scripts de fuera, hay que traerlos a la carpeta: ${externos.join(', ')}`);
  process.exit(1);
}
const attrs = Object.entries(BOTON[juego]).map(([k, v]) => ` data-${k.replace(/[A-Z]/g, (l) => '-' + l.toLowerCase())}="${v}"`).join('');
// La última etiqueta: en Wokamon el JS incrustado también contiene «</body>» y «<title>».
const enUltimo = (texto, busca, pone) => {
  const i = texto.lastIndexOf(busca);
  if (i < 0) throw new Error(`No encuentro ${busca}`);
  return texto.slice(0, i) + pone + texto.slice(i);
};
if (usaGoogle) html = html.replace('</title>', '</title>\n<link rel="stylesheet" href="../comun/fuentes.css">');
html = enUltimo(html, '</html>', `<script src="../comun/mas-juegos.js"${attrs}></script>\n`);
writeFileSync(pagina, html);
console.log(`${juego}: listo en juegos/${juego}`);
