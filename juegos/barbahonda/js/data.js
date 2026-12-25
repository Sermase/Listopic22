// Todo el contenido del juego: recursos, oficios, salas, estilos, runas, encargos, audiencias y palabrería enana
import { pick } from './util.js';

export const RES = {
  piedra: { n: 'Piedra', c: '#a9a59c', cap: 1 }, carbon: { n: 'Carbón', c: '#55585f', cap: 1 }, hierro: { n: 'Hierro', c: '#b5674a', cap: 1 },
  plata: { n: 'Plata', c: '#cdd8e0', cap: 2 }, oro: { n: 'Oro', c: '#f2b632', cap: 2 }, gema: { n: 'Gemas', c: '#e0466a', cap: 2 }, luna: { n: 'Lunaplata', c: '#a8f0ea', cap: 2 },
  agua: { n: 'Agua', c: '#58b4dc', cap: 1 }, seta: { n: 'Setas', c: '#d9a184', cap: 1 }, guiso: { n: 'Guiso', c: '#c9793a', cap: 1 }, cerveza: { n: 'Cerveza', c: '#e8a13a', cap: 1 },
  lingote: { n: 'Lingotes', c: '#8f9aa6', cap: 1 }, arma: { n: 'Armas', c: '#c6ccd4', cap: 1 }, queso: { n: 'Queso', c: '#f1d36b', cap: 1 }, lana: { n: 'Lana', c: '#efe8da', cap: 1 }, joya: { n: 'Joyas', c: '#ff7bb0', cap: 2 }, madera: { n: 'Madera', c: '#b07a45', cap: 1 }, remedio: { n: 'Remedios', c: '#7fc48a', cap: 1 }, saber: { n: 'Saber', c: '#b9a0ff', cap: 0 },
};
export const ORES = [null,
  { id: 'carbon', c: '#24262b', g: 0, n: 'veta de carbón', per: 7 }, { id: 'hierro', c: '#a4553a', g: .25, n: 'veta de hierro', per: 7 }, { id: 'plata', c: '#d3dde6', g: .9, n: 'veta de plata', per: 6 },
  { id: 'oro', c: '#f0a81e', g: 1, n: 'veta de oro', per: 6 }, { id: 'gema', c: '#e2335f', g: .6, n: 'nido de gemas', per: 4 }, { id: 'luna', c: '#9ff3ea', g: 1, n: 'veta de lunaplata', per: 4 }];

export const ROLES = {
  libre: { n: 'Sin oficio', nf: 'Sin oficio', d: 'Echa una mano donde ve faena. O dice que la echa.', c: '#8a7a66' },
  minero: { n: 'Minero', nf: 'Minera', d: 'Excava túneles y vacía vetas.', c: '#a8793f' },
  cantero: { n: 'Cantero', nf: 'Cantera', d: 'Levanta salas, puentes y adornos.', c: '#7d8791' },
  hortelano: { n: 'Hortelano', nf: 'Hortelana', d: 'Cultiva setas en el huerto. Gasta agua.', c: '#7f9a4c' },
  tabernero: { n: 'Tabernero', nf: 'Tabernera', d: 'Cocina guiso y fermenta cerveza de seta.', c: '#b5562f' },
  aguador: { n: 'Aguador', nf: 'Aguadora', d: 'Saca agua para la cisterna.', c: '#3f86a8' },
  herrero: { n: 'Herrero', nf: 'Herrera', d: 'Funde lingotes y forja armas.', c: '#5b4a44' },
  joyero: { n: 'Joyero', nf: 'Joyera', d: 'Talla gemas y monta joyas.', c: '#8c4f8f' },
  escriba: { n: 'Escriba', nf: 'Escriba', d: 'Reúne saber para grabar runas nuevas.', c: '#5a5ea6' },
  guardia: { n: 'Guardia', nf: 'Guardia', d: 'Entrena, desfila y luce. Sobre todo luce.', c: '#a23535' },
  bardo: { n: 'Bardo', nf: 'Barda', d: 'Canta en la taberna y en el salón. Sube el ánimo.', c: '#c98f2e' },
  lenador: { n: 'Leñador', nf: 'Leñadora', d: 'De día tala en el bosque y trae madera. De noche, a casa: hay lobos.', c: '#5f7a3a' },
  pastor: { n: 'Pastor', nf: 'Pastora', d: 'Ordeña, cuida el corral y sale a por animales sueltos.', c: '#8a7f3c' },
  crio: { n: 'Crío', nf: 'Cría', d: 'Juega, come y crece. En ese orden.', c: '#c07a4a', hid: 1 },
};

// Salas. c: coste por casilla; f: coste fijo; min: lados mínimos
export const ROOMS = {
  dormitorio: { n: 'Dormitorio', min: [2, 3], c: { piedra: 2 }, d: 'Camas pegadas al muro. Una por enano, o habrá ronquidos en los pasillos.', k: 1, g: 'vida' },
  taberna: { n: 'Taberna', min: [3, 4], c: { piedra: 3 }, d: 'Guiso, cerveza y canciones. El verdadero corazón del reino.', k: 1.25, g: 'vida', role: 'tabernero' },
  huerto: { n: 'Huerto de setas', min: [3, 3], c: { piedra: 1 }, d: 'Setas que brillan y se comen. No siempre en ese orden.', k: .9, g: 'vida', role: 'hortelano' },
  cisterna: { n: 'Cisterna', min: [3, 3], c: { piedra: 3 }, d: 'Pozo y agua fresca. Junto a un lago rinde el doble.', k: 1, g: 'vida', role: 'aguador' },
  corral: { n: 'Corral', min: [3, 4], c: { piedra: 2 }, d: 'Cabras que dan queso y lana. Sin quien las cuide, se escapan.', k: .9, g: 'vida', role: 'pastor' },
  escuela: { n: 'Escuela', min: [3, 3], c: { piedra: 3 }, d: 'Los críos aprenden el oficio de casa y crecen más deprisa.', k: 1.1, g: 'vida' },
  almacen: { n: 'Almacén', min: [2, 3], c: { piedra: 2 }, d: 'Más sitio para piedra, comida y mineral.', k: .6, g: 'faena' },
  fragua: { n: 'Fragua', min: [3, 4], c: { piedra: 3 }, f: { hierro: 5 }, d: 'Lingotes y armas. Cerca de la lava trabaja mucho más.', k: 1.1, g: 'faena', role: 'herrero' },
  joyas: { n: 'Taller de joyas', min: [3, 3], c: { piedra: 3 }, f: { lingote: 4 }, d: 'Una gema y un poco de oro: una joya que quita el hipo.', k: 1.2, g: 'faena', role: 'joyero' },
  biblioteca: { n: 'Sala de runas', min: [3, 4], c: { piedra: 3 }, d: 'Los escribas reúnen saber para grabar runas que mejoran el reino.', k: 1.3, g: 'faena', role: 'escriba' },
  mercado: { n: 'Mercado', min: [3, 4], c: { piedra: 3 }, f: { oro: 10 }, d: 'Atrae mercaderes. Regatear es deporte nacional.', k: 1, g: 'faena' },
  cuadra: { n: 'Cuadra', min: [3, 4], c: { piedra: 2 }, f: { madera: 14, lana: 3 }, d: 'Aquí viven los ponis. Para montar tú, y para la caballería del reino.', k: 1.1, g: 'vida' },
  cuartel: { n: 'Cuartel', min: [4, 4], c: { piedra: 3 }, f: { lingote: 4 }, d: 'Aquí entrena tu ejército. No hay guerra, pero hay que ver cómo brillan.', k: 1.2, g: 'gloria', role: 'guardia' },
  tesoro: { n: 'Cámara del tesoro', min: [3, 3], c: { piedra: 4 }, d: 'Guarda oro, plata y joyas a la vista. El montón crece de verdad.', k: 1.4, g: 'gloria' },
  santuario: { n: 'Santuario de los ancestros', min: [4, 4], c: { piedra: 4 }, d: 'Los antepasados juzgan en silencio, como en vida.', k: 1.5, g: 'gloria' },
  trono: { n: 'Salón del trono', min: [5, 6], c: { piedra: 5 }, f: { oro: 10 }, d: 'Aquí das audiencia. Sin trono, un rey es un señor con corona.', k: 1.8, g: 'gloria', uno: 1 },
  salon: { n: 'Gran salón', min: [6, 6], c: { piedra: 5 }, d: 'Columnas, bóvedas y eco. Para banquetes y para presumir.', k: 1.7, g: 'gloria' },
  galeria: { n: 'Galería', min: [1, 2], c: { piedra: 2 }, d: 'Un pasillo con dignidad: losas, lámparas y arcos.', k: .9, g: 'gloria' },
  cristal: { n: 'Jardín de cristal', min: [4, 4], c: { piedra: 5 }, f: { gema: 4 }, d: 'Cristales que crecen solos. Los rivales lloran al verlo.', k: 2.2, g: 'gloria', rune: 'cristal' },
};
// Recetas: lo que cada sala gasta y lo que da por tanda. t: segundos de faena de un enano normal
export const RECIPES = {
  huerto: [{ id: 'seta', n: 'Cultivo tranquilo', in: { agua: 1 }, out: { seta: 2 }, t: 13 }, { id: 'forzada', n: 'Cosecha forzada', d: 'El doble de setas por el triple de agua.', in: { agua: 3 }, out: { seta: 4 }, t: 13 }],
  taberna: [{ id: 'auto', n: 'Lo que más falte' }, { id: 'guiso', n: 'Solo guiso', in: { seta: 2 }, out: { guiso: 2 }, t: 11 }, { id: 'cerveza', n: 'Solo cerveza', in: { seta: 1, agua: 1 }, out: { cerveza: 2 }, t: 11 }, { id: 'estofado', n: 'Estofado de queso', d: 'Cunde más si tienes corral.', in: { queso: 1, seta: 1 }, out: { guiso: 4 }, t: 12 }],
  cisterna: [{ id: 'agua', n: 'Sacar agua', in: {}, out: { agua: 2 }, t: 7 }],
  fragua: [{ id: 'auto', n: 'Lo que haga falta' }, { id: 'lingote', n: 'Solo lingotes', in: { hierro: 2, carbon: 1 }, out: { lingote: 1 }, t: 11 }, { id: 'arma', n: 'Solo armas', in: { lingote: 1, carbon: 1 }, out: { arma: 1 }, t: 11 }],
  joyas: [{ id: 'auto', n: 'Lo que haya' }, { id: 'joya', n: 'Joyas de gema', in: { gema: 1, oro: 1 }, out: { joya: 1 }, t: 13 }, { id: 'filigrana', n: 'Filigrana de plata', in: { plata: 4 }, out: { joya: 1 }, t: 13 }],
  biblioteca: [{ id: 'saber', n: 'Estudiar runas', in: {}, out: { saber: 1 }, t: 16 }, { id: 'cronica', n: 'Escribir crónicas', d: 'Da fama (esplendor) en vez de saber.', in: {}, out: {}, fama: .5, t: 10 }],
  cuartel: [{ id: 'entrenar', n: 'Entrenar', d: 'Los guardias suben de nivel y lucen más.', in: {}, out: {}, t: 10 }, { id: 'desfile', n: 'Desfilar', d: 'Alegra a todo el reino.', in: {}, out: {}, animo: 1, t: 10 }],
  corral: [{ id: 'ordeno', n: 'Ordeñar y esquilar', d: 'Una de queso por cada tres cabras y una de lana por cada dos ovejas. Los jabalíes desentierran setas y las gallinas ponen huevos.', in: { seta: 1 }, out: { queso: 1 }, t: 12 }],
};
export const YEAR = 12, SEASONS = ['Deshielo', 'Sol alto', 'Hojas', 'Nieves'];
export const TAXES = [{ n: 'Sin diezmo', g: 0, m: 4, d: 'Todos contentos. Las arcas, no tanto.' }, { n: 'Suave', g: .3, m: 0, d: 'Casi ni se nota.' }, { n: 'Normal', g: .6, m: -4, d: 'Se gruñe lo justo.' }, { n: 'Fuerte', g: 1.1, m: -10, d: 'Se gruñe por escrito.' }];
// Jornada: r cansancio, w ritmo, m ánimo, s turnos de sueño más cortos
export const JORNADA = [{ n: 'Tranquila', w: .88, r: .85, m: 5, d: 'Descansan más y gruñen menos. Se cava con calma.' }, { n: 'Normal', w: 1, r: 1, m: 0, d: 'Se trabaja, se come y se duerme por turnos.' }, { n: 'A destajo', w: 1.22, r: 1.3, m: -9, d: 'Un 22 % más de faena. Se cansan antes y lo dicen mucho.' }];
// Lo que el rey lleva en la mano. d: daño; t: tiempo entre golpes; al: alcance
export const ARMAS = {
  pico: { n: 'Pico', d: 3, t: .36, al: 3.4, x: 'Para la roca. Contra un trasgo, apaña.' }, hacha: { n: 'Hacha', d: 5, t: .42, al: 3.4, max: 3, arco: .25, x: 'Tala árboles y barre: alcanza a varios a la vez.' }, espada: { n: 'Espada corta', d: 6, t: .32, al: 3.3, max: 2, arco: .5, c: { lingote: 5, plata: 2 }, x: 'La más rápida. El tercer golpe seguido duele de verdad.' }, lanza: { n: 'Lanza', d: 8, t: .62, al: 5, max: 2, arco: .93, c: { madera: 6, lingote: 2 }, x: 'Llega antes que nadie. Corriendo o a caballo, casi el doble.' },
  maza: { n: 'Maza', d: 10, t: .8, al: 3.7, c: { lingote: 6, madera: 4 }, max: 2, arco: .4, x: 'Lenta y definitiva. Aturde y manda lejos lo que toca.' }, ballesta: { n: 'Ballesta', d: 9, t: .95, al: 30, c: { madera: 8, lingote: 3 }, x: 'Dispara lejos. Clic derecho o C para apuntar. Gasta virotes.' }, lazo: { n: 'Lazo', d: 1, t: .5, al: 3, x: 'Para cabras y otros parientes.' },
};
export const EQUIPO = { yelmo: { n: 'Yelmo', c: { lingote: 5, lana: 1 }, x: 'La cabeza también cuenta, aunque alguno no la use.' }, coraza: { n: 'Coraza', c: { lingote: 10, lana: 4 }, x: 'La pieza que más protege.' }, grebas: { n: 'Grebas', c: { lingote: 4, lana: 2 }, x: 'Los trasgos pegan bajo.' }, escudo: { n: 'Escudo', c: { lingote: 4, madera: 6 }, x: 'Clic derecho o C para cubrirte. Si lo levantas justo a tiempo, aturdes al que pega.' }, virotes: { n: '8 virotes', c: { madera: 2, lingote: 1 }, x: 'Munición para la ballesta.' } };
// Objetos con historia. Se llevan tres puestos; los que tienen cd se usan con la tecla Z
export const RELIQUIAS = {
  abuela: { n: 'Comerrobles', de: 'El hacha de la abuela', i: 'hacha', x: 'El hacha hace un 35 % más de daño.' },
  broche: { n: 'Broche de la Dama', de: 'Del fondo del lago', i: 'gema', x: 'Te curas mucho más rápido cuando te dejan en paz.' },
  cuaderno: { n: 'Cuaderno de Grik', de: 'Letra pequeña, ideas grandes', i: 'saber', x: 'Los escribas reúnen una cuarta parte más de saber.' },
  cuerno: { n: 'Cuerno de la Leva', de: 'Sonó en la última guerra', i: 'arenga', x: 'Tus tropas aguantan más sin huir y la arenga dura el doble.' },
  colmillo: { n: 'Colmillo de la Sierpe', de: 'De la Sierpe Blanca', i: 'arma', x: 'A veces tus golpes congelan al enemigo.' },
  escama: { n: 'Escama blanca', de: 'De la Sierpe Blanca', i: 'coraza', x: 'Recibes un 12 % menos de daño.' },
  sello: { n: 'Sello de Barbahúmeda', de: 'De la mina que se ahogó', i: 'corona', x: 'Cada amanecer llega plata, y a veces una gema, de la mina hermana.' },
  anillo: { n: 'Anillo de los Callados', de: 'Frío y muy educado', i: 'luna', x: 'Si caes, te levanta una vez cada cinco minutos.' },
  trueno: { n: 'Piedra del trueno', de: 'Vibra cuando te enfadas', i: 'fuego', cd: 28, x: 'Tecla Z: un rayo golpea a los cinco enemigos que tengas delante.' },
  escarcha: { n: 'Copo que no se funde', de: 'Regalo de Brumelda', i: 'nieve', cd: 45, x: 'Tecla Z: congela lo que tengas alrededor.' },
  farolito: { n: 'Farolito de Brumelda', de: 'Luz de setas viejas', i: 'farol', cd: 70, x: 'Tecla Z: te cura a ti y a los heridos que tengas cerca.' },
};
// Bloques de un metro para construir a mano. t: casilla de la textura
export const BLOQUES = {
  b_piedra: { n: 'Piedra labrada', c: { piedra: 1 }, t: 0 }, b_tabla: { n: 'Tablones', c: { madera: 1 }, t: 1 }, b_ladrillo: { n: 'Ladrillo', c: { piedra: 2 }, t: 2 }, b_nieve: { n: 'Nieve prensada', c: {}, t: 3 }, b_farol: { n: 'Bloque de luz', c: { carbon: 1, hierro: 1 }, t: 4, luz: 1 }, b_oro: { n: 'Bloque de oro', c: { oro: 4 }, t: 5 },
};
export const PAY = { guardia: .5, bardo: .3, pastor: .15 };
export const ANIMALS = {
  cabra: { n: 'Cabra', v: 1.3, run: 4.1, d: 'Da queso y lana. Sabe abrir puertas.', cry: ['Beeee.', 'Beee. (Con desprecio.)', '¡BEEEE!'] }, jabali: { n: 'Jabalí', v: 1.1, run: 4.6, d: 'Desentierra setas. Embiste sin mala intención.', cry: ['Grunf.', '¡GRUNF!'] }, tejon: { n: 'Tejón', v: .9, run: 3.4, d: 'Vigila el corral: hay menos fugas. Se cree el rey.', cry: ['Snif.', 'Grr. (Es cariño.)'] },
};
ANIMALS.oveja = { n: 'Oveja', v: 1, run: 3.6, d: 'Da mucha lana. No sabe abrir puertas, ni falta que le hace.', cry: ['Meee.', 'Meeeee.'] }; ANIMALS.gallina = { n: 'Gallina', v: .9, run: 3, d: 'Pone huevos y opina sobre todo.', cry: ['Co co co.', '¡COCOCÓ!'] }; ANIMALS.ciervo = { n: 'Ciervo', v: 1.5, run: 6.4, d: 'Vive en el bosque y no quiere tratos con nadie.', cry: ['…'], salvaje: 1 };
export const ANAMES = 'Matilda,Rocosa,Doña Cuerna,Bizcocha,Tormenta,Pelusa,Granita,Seta,Barbacana,Campanilla,Cardo,Trufo,Don Colmillo,Cascote,Morro,Brasa,Hollín,Pedrusca,Nabo,Copito,Tozuda,Marquesa,Pizarra,Cebollo,Nieves,Clotilde,Ovidia,Pecosa,Rizos,Lentejo,Migas,Tomasa'.split(',');
export const GROUPS = { vida: 'Para vivir', faena: 'Para trabajar', gloria: 'Para presumir' };

// Estilos de diseño. t: categoría (esplendor), cost por casilla, rune: runa que lo desbloquea
export const FLOORS = [
  { id: 'losa', n: 'Losas de cantera', t: 0, c: {} }, { id: 'damero', n: 'Damero', t: 1, c: { piedra: 1.5 } },
  { id: 'estrella', n: 'Estrella incrustada', t: 2, c: { piedra: 1.5, lingote: .06 }, rune: 'labra' }, { id: 'espejo', n: 'Espejo negro', t: 3, c: { piedra: 2, plata: .15 }, rune: 'marmol' },
  { id: 'mosaico', n: 'Mosaico del reino', t: 4, c: { piedra: 2, oro: .2, gema: .03 }, rune: 'marmol' }];
export const WALLS = [
  { id: 'tosco', n: 'Sillería tosca', t: 0, c: {} }, { id: 'labrado', n: 'Granito labrado', t: 1, c: { piedra: 2 } },
  { id: 'basalto', n: 'Basalto veteado', t: 2, c: { piedra: 2, lingote: .06 }, rune: 'labra' }, { id: 'marmol', n: 'Mármol nevado', t: 3, c: { piedra: 3, plata: .15 }, rune: 'marmol' },
  { id: 'runico', n: 'Muro encendido', t: 4, c: { piedra: 3, luna: .06, gema: .03 }, rune: 'runico' }];
export const PILLARS = [
  { id: 'cuadrada', n: 'Pilar cuadrado', t: 0, c: {} }, { id: 'ocho', n: 'Octogonal con anillos', t: 1, c: { piedra: 1 } },
  { id: 'haz', n: 'Haz de fustes', t: 2, c: { piedra: 1.5, lingote: .04 }, rune: 'labra' }, { id: 'atlante', n: 'Atlantes', t: 3, c: { piedra: 3, plata: .08 }, rune: 'marmol' },
  { id: 'cristal', n: 'Alma de cristal', t: 4, c: { piedra: 2, gema: .08 }, rune: 'runico' }];
export const LIGHTS = [
  { id: 'fuego', n: 'Fuego', c: [1, .52, .2], t: 0, cost: {} }, { id: 'ambar', n: 'Ámbar', c: [1, .72, .34], t: 1, cost: { carbon: .1 } }, { id: 'hielo', n: 'Cristal azul', c: [.34, .68, 1], t: 2, cost: { plata: .05 }, rune: 'labra' },
  { id: 'esmeralda', n: 'Esmeralda', c: [.3, 1, .56], t: 2, cost: { plata: .05 }, rune: 'labra' }, { id: 'amatista', n: 'Amatista', c: [.74, .42, 1], t: 3, cost: { gema: .03 }, rune: 'marmol' }, { id: 'luna', n: 'Luz de luna', c: [.72, .94, 1], t: 4, cost: { luna: .04 }, rune: 'runico' }];
export const TRIMS = [
  { id: 'hierro', n: 'Hierro', c: '#6d7076', t: 0, cost: {} }, { id: 'bronce', n: 'Bronce', c: '#b06a34', t: 1, cost: { lingote: .03 } }, { id: 'plata', n: 'Plata', c: '#cfd8e0', t: 2, cost: { plata: .1 } },
  { id: 'oro', n: 'Oro', c: '#e8a92c', t: 3, cost: { oro: .12 } }, { id: 'luna', n: 'Lunaplata', c: '#a9efe8', t: 4, cost: { luna: .05 }, rune: 'runico' }];
export const HEIGHTS = [{ n: 'Digna', m: '4,4 m', c: {}, d: 'La de siempre. Sin requisitos.' }, { n: 'Señorial', m: '8 m', c: { piedra: 2 }, d: 'El doble de alta. Solo pide piedra: no hace falta ninguna runa.' }, { n: 'Colosal', m: '13 m', c: { piedra: 5, lingote: .1 }, rune: 'boveda', d: 'Altura de catedral. Pide la runa Bóveda, la más barata de todas.' }];

// Adornos sueltos. s: esplendor; solid: estorba el paso
export const DECOR = {
  antorcha: { n: 'Antorcha', c: { carbon: 1 }, s: .5, wall: 1 }, tapiz: { n: 'Tapiz de lana', c: { lana: 3 }, s: 6, wall: 1 },
  brasero: { n: 'Brasero', c: { piedra: 4, carbon: 2 }, s: 2, solid: 1 }, columna: { n: 'Columna suelta', c: { piedra: 10 }, s: 4, solid: 1 },
  mesa: { n: 'Mesa con bancos', c: { piedra: 6 }, s: 2, solid: 1 }, alfombra: { n: 'Alfombra real', c: { oro: 2 }, s: 2 }, estandarte: { n: 'Estandarte', c: { oro: 3 }, s: 4, solid: 1 },
  ancestro: { n: 'Estatua de ancestro', c: { piedra: 20 }, s: 8, solid: 1 }, armadura: { n: 'Armadura de gala', c: { arma: 1, lingote: 1 }, s: 7, solid: 1 },
  fuente: { n: 'Fuente', c: { piedra: 18, agua: 10 }, s: 10, solid: 1 }, setaluz: { n: 'Seta gigante', c: { seta: 8, agua: 4 }, s: 5, solid: 1 },
  yunque: { n: 'Yunque monumental', c: { lingote: 6 }, s: 12, solid: 1 }, monolito: { n: 'Monolito rúnico', c: { piedra: 24, saber: 6 }, s: 13, solid: 1, rune: 'labra' },
  rey: { n: 'Tu estatua', c: { piedra: 40, oro: 8 }, s: 20, solid: 1 }, geoda: { n: 'Cristal gigante', c: { gema: 5 }, s: 18, solid: 1, rune: 'labra' },
  organo: { n: 'Órgano de tubos', c: { lingote: 14, plata: 6 }, s: 26, solid: 1, rune: 'marmol' }, arbol: { n: 'Árbol de gemas', c: { plata: 10, gema: 8 }, s: 36, solid: 1, rune: 'marmol' },
  coloso: { n: 'Coloso real', c: { piedra: 160, oro: 25 }, s: 60, solid: 1, rune: 'coloso' },
};

export const RUNES = {
  boveda: { n: 'Bóveda', c: 8, d: 'Salas de altura colosal: 13 metros.' }, abono: { n: 'Abono de cabra', c: 10, d: 'Los huertos rinden un 40 % más. No preguntes.' },
  acuifero: { n: 'Bomba de manivela', c: 10, d: 'La cisterna da un 50 % más de agua.' }, fermento: { n: 'Doble fermento', c: 12, d: 'Un 50 % más de cerveza. Fiesta nacional.' },
  labra: { n: 'Labra fina', c: 14, d: 'Basalto, estrella incrustada, haz de fustes y luces de cristal.' }, puntas: { n: 'Puntas templadas', c: 16, d: 'Se excava un 35 % más rápido.' },
  andamios: { n: 'Andamio plegable', c: 16, d: 'Se construye un 40 % más rápido.' }, oido: { n: 'Oído de piedra', c: 18, d: 'Se intuyen vetas a mucha más distancia.' },
  heraldos: { n: 'Cuervos heraldos', c: 22, d: 'Llegan más enanos en cada caravana.' }, establo: { n: 'Cerrojo a prueba de cabras', c: 20, d: 'Se escapan muchos menos animales del corral.' }, orfebre: { n: 'Lupa de orfebre', c: 26, d: 'Una de cada dos joyas sale doble.' },
  marmol: { n: 'Cantería mayor', c: 30, d: 'Mármol, espejo negro, mosaico y atlantes.' }, acero: { n: 'Acero plegado', c: 30, d: 'El ejército luce un 60 % más.' },
  cristal: { n: 'Siembra de cristal', c: 34, d: 'Permite el Jardín de cristal.' }, coloso: { n: 'Obra colosal', c: 42, d: 'Estatuas de coloso, y las salas altas cuestan la mitad.', q: 'boveda' },
  lunaplata: { n: 'Pico de luna', c: 50, d: 'Permite extraer lunaplata.' }, runico: { n: 'Escritura encendida', c: 70, d: 'Muros que arden sin quemar y luz de luna.', q: 'marmol' },
};

export const RIVALS = [
  { n: 'Barbahúmeda', r: 'Litr el Mustio', s: 120, c: ['#4d6b5a', '#c9c7a4'], d: 'Goteras en todas las salas. Lo llaman «ambiente».',
    a: 'Me cuentan que has cavado un agujero. Qué mono. Nosotros tuvimos uno así, para las cabras.', b: 'Vale, tu mina está seca. ¿Y qué? La humedad es buena para la barba. ESTOY BIEN.' },
  { n: 'Cuernotorcido', r: 'Hild Dientes de Oro', s: 320, c: ['#8a4b2a', '#f0d9a0'], d: 'Tienen más cabras que súbditos, y mandan las cabras.',
    a: 'Mis cabras han oído hablar de ti. No están impresionadas.', b: 'Mi cabra favorita se ha escapado a tu reino. Dice que allí hay columnas. Devuélvemela, o al menos dile que la echo de menos.' },
  { n: 'Yunquefrío', r: 'Vestri Dosmartillos', s: 750, c: ['#3f5570', '#c7d3de'], d: 'Fraguas enormes, siempre apagadas. «Por ahorrar».',
    a: 'Un reino se mide por sus fraguas. La tuya parece una estufa.', b: 'He mandado encender las fraguas. Todas. No tiene nada que ver con tu reino. Nada.' },
  { n: 'Ojo de Cuarzo', r: 'Ginna la Tasadora', s: 1500, c: ['#6f3b78', '#e8b7dd'], d: 'Todo lleva etiqueta con su precio, incluida la reina.',
    a: 'He tasado tu reino desde lejos: tres gemas y un botón.', b: 'He vuelto a tasar tu reino. Me he quedado sin números. He llorado un poco sobre el ábaco.' },
  { n: 'Montealtanero', r: 'Haugspori XII el Insoportable', s: 2800, c: ['#1f5f5b', '#f2c84b'], d: 'Doce generaciones presumiendo. Ya les sale solo.',
    a: '¿Quién? No me suena. Que pase por la puerta de servicio.', b: 'Mi bufón ha hecho una broma sobre tu Gran Salón. Se rió toda la corte. De MÍ. Exijo que lo hagas más feo.' },
  { n: 'Las Siete Bóvedas', r: 'Aurvanda la Primera', s: 5000, c: ['#8b1e2d', '#f5efe0'], d: 'El reino más hermoso bajo la tierra. Hasta ahora.',
    a: 'Te deseo suerte, pequeño reino. La vas a necesitar, y también columnas.', b: 'He bajado a mi séptima bóveda y me ha parecido pequeña. Has ganado. Iré a verla en persona, y llevaré pañuelo.' },
];

export const TRAITS = {
  grunon: { n: 'Gruñón', nf: 'Gruñona', d: 'Trabaja más cuanto más se queja.', mood: -5, work: 1.12 }, codicioso: { n: 'Codicioso', nf: 'Codiciosa', d: 'Le calma ver oro amontonado.' }, gloton: { n: 'Glotón', nf: 'Glotona', d: 'Come por dos y lo cuenta por uno.', eat: 1.5 },
  cantarin: { n: 'Cantarín', nf: 'Cantarina', d: 'Alegra a quien tenga cerca, quiera o no.' }, perfecto: { n: 'Perfeccionista', nf: 'Perfeccionista', d: 'Más lento, pero nada queda torcido.', work: .88, build: 1 }, dormilon: { n: 'Dormilón', nf: 'Dormilona', d: 'Ronca en do menor.', sleep: 1.4 },
  madrugador: { n: 'Madrugador', nf: 'Madrugadora', d: 'Duerme poco y lo cuenta a todos.', sleep: .65 }, sediento: { n: 'Cervecero de corazón', nf: 'Cervecera de corazón', d: 'Sin cerveza no es persona.' }, valiente: { n: 'Valiente', nf: 'Valiente', d: 'Se enfrentó a un tejón. Ganó el tejón.', sk: 'guardia' },
  erudito: { n: 'Erudito', nf: 'Erudita', d: 'Corrige las runas de los demás.', sk: 'escriba' }, supersticioso: { n: 'Supersticioso', nf: 'Supersticiosa', d: 'Necesita un santuario cerca.' }, forzudo: { n: 'Forzudo', nf: 'Forzuda', d: 'Pica como dos, abraza como un derrumbe.', dig: 1.3 },
  manitas: { n: 'Manitas', nf: 'Manitas', d: 'Lo arregla todo, sobre todo lo que funcionaba.', craft: 1.25 }, nostalgico: { n: 'Nostálgico', nf: 'Nostálgica', d: 'En la mina vieja todo era mejor.' }, vanidoso: { n: 'Vanidoso', nf: 'Vanidosa', d: 'Se peina la barba en cada charco. Adora las estatuas.' },
  cotilla: { n: 'Cotilla', nf: 'Cotilla', d: 'Se entera antes que los cuervos.' }, tozudo: { n: 'Tozudo', nf: 'Tozuda', d: 'No cambia de oficio sin protestar.' },
};

const NM = 'Litr,Vitr,Fjalar,Frosti,Ginnar,Hornbori,Loni,Aurvang,Jari,Skirvir,Virvir,Yngvi,Brokk,Sindri,Eitri,Andvari,Hreidmar,Lofar,Draupnir,Vestri,Austri,Nordri,Sudri,Althjof,Veggur,Radsvid,Hepti,Vili,Hanar,Svior,Onar,Regin,Nipin,Dolgur,Buri,Heri,Fundin,Skafid,Moin,Hlevang'.split(',');
const NF = 'Hild,Sigrun,Thyra,Gudrun,Astrid,Ragna,Bergljot,Yrsa,Solveig,Runa,Dagny,Embla,Gerda,Halla,Kadlin,Siv,Torunn,Ulfhild,Vigdis,Svanhild,Herdis,Bryja,Groa,Ingrith,Alva,Thordis,Eydis,Hallbera,Jorunn,Asa'.split(',');
const SUR = 'Barbarroble,Piconegro,Puñohierro,Cejabrava,Dosjarras,Rompecantos,Nariz de Cobre,Pocasluces,Tragasetas,Manoplata,Siestalarga,Tres Trenzas,Martillazos,Cabezayunque,Buscavetas,Ojo de Topo,Rascapiedras,Pisafuerte,Mediabarba,Sopasosa,Cuentamonedas,Tosecarbón,Roncahondo,Botagorda,Pelusanegra,Quijadafuerte,Muerdequesos,Pasocorto,Barbapronta,Codohueso,Cantamuros,Llaveperdida,Vetaclara,Setabrava,Cascoabollado,Nudogordo'.split(',');
export const newName = f => pick(f ? NF : NM) + ' ' + pick(SUR);
export const KNAMES = { m: NM, f: NF };
export const REALMS = ['Hondabarba', 'Vetamadre', 'Salones de Basalto', 'Roca Vieja', 'Picoalto', 'Bajomonte', 'Yunque Dorado', 'Barbarroca', 'Mil Columnas', 'Ecoprofundo', 'Fuegohondo', 'Puertapétrea'];
export const MOTTOS = ['Primero la columna, luego la cena', 'Cavamos porque podemos', 'Ni un pilar torcido', 'La roca recuerda, nosotros más', 'Bajitos, pero hondos', 'Aquí no gotea', 'Más abajo hay más', 'Oro no es, pero reluce'];

// ---------- Palabrería ----------
export const SAY = {
  hambre: ['Mis tripas suenan más que la fragua.', '¿Hoy tampoco se cena?', 'Me comería una cabra. O su lana.', 'He mirado una roca con ojos golosos.'],
  sed: ['Tengo la lengua como lija del ocho.', '¡Agua! O cerveza. Vale, cerveza.', 'He lamido una pared. No recomiendo.'],
  sueno: ['Me duermo de pie, como las cabras.', 'Cinco minutitos. O dos días.', '¿Eso es una almohada o una piedra? Da igual.'],
  feliz: ['¡Qué reino, por mis barbas!', 'Mi primo de Barbahúmeda se muere de envidia.', 'Hoy hasta la roca huele bien.', 'Si esto no es la gloria, le falta un pilar.', 'He escrito a mi madre. Con dibujos de las columnas.'],
  triste: ['En la mina vieja esto no pasaba.', 'He visto toperas más alegres.', 'Lo apunto en la lista de agravios.', 'Ni un tapiz. Ni UNO.', 'Me voy a quejar. Ya me estoy quejando.'],
  minero: ['Esta roca me debe dinero.', 'Un poco más abajo. Siempre un poco más.', '¿Has oído eso? Suena a veta.', 'Pico, pala, pico, pala… y no veo la pala.'],
  cantero: ['Está recto. El que está torcido eres tú.', 'Media barba más a la izquierda.', 'Esto aguantará mil años. Y el andamio, igual.', 'Quien pise el mortero, lo lame.'],
  hortelano: ['Creced, bonitas, que os como.', 'La azul no se toca. La azul muerde.', 'Hablo con las setas. Ellas ya me contestan.'],
  tabernero: ['El secreto del guiso es no preguntar.', 'Esta cerveza se mastica.', 'Quien friega, bebe. Quien no, también, pero de pie.'],
  aguador: ['Otro cubo. Y otro. Mi vida es redonda.', 'El agua está fresca. Demasiado. Hay un pez.', 'Goteo, luego existo.'],
  herrero: ['¡Que cante el yunque!', 'Si quema, es que va bien.', 'Mi ceja izquierda ya volverá a crecer.'],
  joyero: ['Quieta, gema, que no duele.', 'Shhh. Estoy a un pelo de la perfección.', 'Diecisiete caras. Como mi suegra.'],
  escriba: ['Aquí pone «no tocar». Tarde.', 'Runa antigua. O mancha de guiso.', 'He descubierto algo. Se me ha olvidado.'],
  guardia: ['¡Alto! ¿Quién va? Ah, tú otra vez.', 'Pecho fuera, barba al frente.', 'Llevo tres turnos vigilando esa columna. No se ha movido.', 'Este casco pesa más que mis pecados.'],
  bardo: ['♪ Bajo la montaña, donde nadie estornuda… ♪', '♪ Tengo un pico, tengo un pan… ♪', '♪ Oh, columna, qué gorda eres… ♪', 'La siguiente dura cuarenta estrofas. De nada.'],
  pastor: ['La marrón me mira raro.', 'Una cabra no obedece: negocia.', '¡Matilda, el pantalón no!', 'Cuento cabras y me duermo. Y entonces se escapan.'],
  lenador: ['Este pino me ha mirado mal.', '¡Árbol va! …Ya iba.', 'Huele a resina. O soy yo.', 'De noche, el bosque para los lobos.', 'He plantado dos. No se lo digáis a nadie.'],
  crio: ['¡Mira qué piedra! ¡Es redonda!', '¿Falta mucho para tener barba?', '¡Yo de mayor quiero ser tejón!', '¡Te pillo!', '¿Por qué el agua moja?', '¡He encontrado un gusano! Se llama Pepe.', '¿Puedo cavar? ¿Y ahora? ¿Y ahora?', 'Mi madre pica más que la tuya.'],
  libre: ['Estoy supervisando.', 'Alguien tiene que mirar.', 'Si me necesitas, estaré cerca de la cerveza.'],
  rey: ['¡Majestad! Estaba trabajando. Justo ahora.', '¿Le gusta esta pared? La hemos dejado para usted.', 'Qué barba lleva hoy, majestad. Se nota el esfuerzo.', '¡Bajo la montaña y a su servicio!', 'Majestad, cuidado con la cabeza. Bueno, usted no llega.'],
  herido: ['Solo es un rasguño. Y otro. Y otro.', 'Tenías que haber visto cómo quedó el trasgo.', 'Me ha mordido la bota. Con mi pie dentro.'], fiebre: ['Veo tres majestades. Las tres muy altas.', 'Tengo la frente como una fragua.'], pelea: ['¡Por la barba!', '¡Fuera de mi montaña!', '¡A formar!'],
  reyMal: ['Majestad, con todo respeto: esto es una topera.', 'Mis antepasados han pedido la vez para quejarse.', 'Prometieron columnas. Yo cuento cero.'],
  elogio: ['¡Se lo contaré a mis nietos! Cuando tenga.', '¿Yo? ¡Pues claro que yo!', 'Me ha mirado. ¡El trono me ha mirado!'],
  arenga: ['¡POR LA ROCA!', '¡A picar, que se enfría!', '¡Hasta la cocina!', '¡BARBAS AL VIENTO!'],
  charla: ['¿Te he contado lo del tejón?', 'Tu pilar está torcido. Lo digo con cariño.', 'En mi pueblo eso es un taburete.', 'Que no, que la seta azul no se come.', '¿Quién ronca en el dormitorio? Pregunto por mí.', 'Yo vi una veta así de grande. ¡Así!', 'La barba se lava una vez al año, y ya fue.', 'Dicen que en Montealtanero barren el suelo. Qué raros.', 'Cuarenta años picando y aún saludo a cada roca.'],
  grunon: ['No me quejo. Informo a voces.', 'Buenos días lo serán para ti.', 'Todo mal. Seguid así.'], codicioso: ['¿Ese brillo era oro? ¿ERA ORO?', 'El oro no da la felicidad. Pero déjame comprobarlo.'],
  gloton: ['¿Segundo almuerzo o primera cena?', 'Pienso mejor con un muslo en la mano.'], vanidoso: ['¿Habéis visto mi trenza nueva? Miradla otra vez.', 'Me pusieron una estatua. Casi igual de guapa.'],
  nostalgico: ['La mina vieja olía mejor. A tejón, pero mejor.', 'Antes las vetas saludaban.'], supersticioso: ['He pisado una junta. Dos siglos de mala suerte.', 'No silbes, que se despierta la montaña.'],
  erudito: ['En rigor, eso es un arbotante.', 'Esa runa lleva tilde.'], cotilla: ['No digas nada, pero… bah, dilo.', 'Me ha dicho uno que le dijo otra…'], cantarin: ['♪ La la la, granito ♪', '♪ Cava, cavador ♪'],
  dormilon: ['Zzz… ¿eh? ¡Picando, picando!'], madrugador: ['Yo ya llevo tres horas despierto. TRES.'], forzudo: ['¿Pesa? Ah, que era la pared maestra.'], manitas: ['Lo he arreglado. Sobran nueve piezas.'],
  valiente: ['Sí, es la cicatriz del tejón.'], perfecto: ['Dos milímetros. No podré dormir.'], sediento: ['La cerveza es comida con prisa.'], tozudo: ['He dicho que no. ¿A qué? A lo que sea.'],
};
export const CONSEJERA = 'Groa Cejabrava, consejera y aguafiestas';

// ---------- Encargos (guían la partida) ----------
const has = (G, t) => G.roomsOf(t).length > 0;
export const QUESTS = [
  { n: 'Un agujero digno', d: 'Toca Excavar y arrastra sobre la roca junto a la entrada. Marca al menos 12 casillas.', f: G => [G.S.stat.dug, 12], r: { oro: 5 }, x: 'Majestad, un rey sin mina es un señor bajito con corona. A cavar.' },
  { n: 'Dormir sin goteras', d: 'En Salas, elige Dormitorio y arrastra el hueco. Los mineros abren y los canteros construyen.', f: G => [has(G, 'dormitorio') | 0, 1], r: { seta: 12 }, x: 'Dormimos en el suelo. La mitad ronca y la otra mitad soy yo.' },
  { n: 'Algo que no sea musgo', d: 'Construye un Huerto de setas y pon un hortelano en Gente.', f: G => [(has(G, 'huerto') && G.count('hortelano') > 0) | 0, 1], r: { agua: 20 }, x: 'Quedan provisiones para unos días. Luego tocará lamer liquen.' },
  { n: 'Agua que no pique', d: 'Construye una Cisterna y nombra un aguador en Gente.', f: G => [(has(G, 'cisterna') && G.count('aguador') > 0) | 0, 1], r: { piedra: 40 }, x: 'El charco de la entrada tiene opiniones. Hace falta un pozo.' },
  { n: 'Lo verdaderamente importante', d: 'Construye una Taberna y nombra un tabernero en Gente.', f: G => [(has(G, 'taberna') && G.count('tabernero') > 0) | 0, 1], r: { cerveza: 15 }, x: 'Hay quien funda reinos sin taberna. Se llaman ruinas.' },
  { n: 'Color en la roca', d: 'Las motas brillantes en la roca son vetas. Márcalas con Excavar y saca 20 de hierro o carbón.', f: G => [Math.min(20, (G.S.stat.hierro || 0) + (G.S.stat.carbon || 0)), 20], r: { oro: 8 }, x: 'La montaña guarda cosas. Y nosotros tenemos picos. Es una relación sencilla.' },
  { n: 'Martillo y fuego', d: 'Construye una Fragua, nombra un herrero y funde 4 lingotes.', f: G => [Math.min(4, G.S.stat.lingote || 0), 4], r: { hierro: 12, carbon: 8 }, x: 'Un reino sin yunque es un sótano.' },
  { n: 'Cuernos en casa', d: 'Construye un Corral y mete en él 2 animales. Hay cabras en la ladera: sal a pasear con el lazo o nombra un pastor.', f: G => [Math.min(2, (G.S.an || []).filter(a => a.st === 'corral').length), 2], r: { queso: 8 }, x: 'He visto cabras fuera, majestad. Con queso dentro. Sería de mala educación no invitarlas.' },
  { n: 'Papeles y runas', d: 'Construye una Sala de runas con un escriba. Con 8 de saber, graba una runa en Reino › Runas.', f: G => [Object.keys(G.S.runes).length, 1], r: { saber: 6 }, x: 'Alguien tiene que apuntar lo listos que somos.' },
  { n: 'Columnas, por fin', d: 'Construye un Gran salón. Mejor largo: así salen dos filas de columnas.', f: G => [has(G, 'salon') | 0, 1], r: { piedra: 80 }, x: 'Majestad, no quiero emocionarme, pero… ¿y si ponemos COLUMNAS?' },
  { n: 'Que se enteren', d: 'Supera el esplendor de Barbahúmeda (120). Mejora suelos, muros y luces de tus salas.', f: G => [Math.min(120, Math.floor(G.S.spl)), 120], r: { oro: 20 }, x: 'Barbahúmeda se ríe de nosotros. ¡Barbahúmeda! Si allí crían ranas.' },
  { n: 'Posaderas reales', d: 'Construye el Salón del trono. Desde entonces darás audiencias.', f: G => [has(G, 'trono') | 0, 1], r: { oro: 15, plata: 5 }, x: 'No puede gobernar sentado en un cubo, majestad.' },
  { n: 'Más alto', d: 'Toca una sala, pestaña Altura, y súbela a Señorial. Solo cuesta piedra.', f: G => [G.S.rooms.some(r => r.st === 'lista' && r.h > 1) | 0, 1], r: { piedra: 100 }, x: 'Los techos bajos son de topos. Somos bajitos, no humildes.' },
  { n: 'Al otro lado', d: 'Tiende un puente sobre la gran grieta: Excavar › Puente. Al norte está lo bueno.', f: G => [(G.S.stat.bridge || 0) > 0 && G.crossed() ? 1 : 0, 1], r: { gema: 3 }, x: 'La grieta no tiene fondo. Lo sé porque se me cayó el bocadillo y sigo esperando.' },
  { n: 'Acero en fila', d: 'Construye un Cuartel y arma a 4 guardias (los herreros forjan las armas).', f: G => [Math.min(4, G.S.dw.filter(d => d.role === 'guardia' && d.armed).length), 4], r: { lingote: 8 }, x: 'No hay guerra. Pero si viniera, que nos pille guapos.' },
  { n: 'Brilla, luego existo', d: 'Con gemas y oro, un joyero puede crear 5 joyas en su taller.', f: G => [Math.min(5, G.S.stat.joya || 0), 5], r: { oro: 25 }, x: 'He visto a Ginna la Tasadora hablar de botones. Démosle joyas.' },
  { n: 'Colosal', d: 'Graba la runa Bóveda (8 de saber) y sube una sala a altura Colosal.', f: G => [G.S.rooms.some(r => r.st === 'lista' && r.h > 2) | 0, 1], r: { oro: 40, gema: 5 }, x: 'Quiero que al mirar arriba dé vértigo. Que el eco tarde en volver.' },
  { n: 'La envidia', d: 'Supera a cuatro reinos rivales.', f: G => [Math.min(4, G.S.beaten), 4], r: { luna: 6 }, x: 'Llegan cartas con lágrimas. Las estoy enmarcando.' },
  { n: 'Cantarán sobre esto', d: 'Supera a Las Siete Bóvedas y sé el reino más hermoso bajo la tierra.', f: G => [Math.min(6, G.S.beaten), 6], r: { luna: 20, gema: 20 }, x: 'Majestad… no tengo ninguna queja. Es la primera vez. Estoy asustada.' },
  { n: 'Fuera también hay mundo', d: 'Termina tres aventuras. Están en el botón Aventuras, o hablando con la gente del valle.', f: G => [Math.min(3, G.S.av ? G.S.av.hec.length : 0), 3], r: { oro: 40 }, x: 'Ya no nos cabe más mármol. Salga usted a que le dé el aire.' },
  { n: 'Que se nos oiga', d: 'Gana dos batallas. Las escuadras se forman en Gente › Ejército.', f: G => [Math.min(2, G.S.stat.batG || 0), 2], r: { arma: 8, lingote: 10 }, x: 'La gente empieza a mirarnos el oro. Conviene que miren también las hachas.' },
  { n: 'La corona pesa', d: 'Cásate o nombra heredero en Reino › Linaje.', f: G => [G.S.lin && (G.S.lin.cons || G.S.lin.her) ? 1 : 0, 1], r: { cerveza: 40, queso: 20 }, x: 'No es que tenga usted mala cara. Es que la tiene desde hace muchos años.' },
];

// ---------- Audiencias ----------
// c: condición; o: opciones [texto, efecto(G) -> frase final]
const D = G => pick(G.S.dw);
export const EVENTS = [
  { id: 'tejon', t: 'El tejón',  x: d => `${d} ha adoptado un tejón y exige que se le conceda la ciudadanía. Al tejón.`, o: [
    ['Concedida, con cama y todo', G => { G.mood(6, 'tenemos tejón oficial', 3); G.add('seta', -6); G.pet(); return 'El tejón ya manda más que tú. Pero todos sonríen.'; }], ['Que viva en la entrada', G => { G.mood(2, 'el tejón vigila', 2); G.pet(); return 'El tejón acepta el puesto de portero. Nadie se atreve a entrar sin saludar.'; }], ['Nada de tejones', G => { G.mood(-6, 'se echó al tejón', 2); return 'El tejón se fue con la cabeza alta. Tú no puedes decir lo mismo.'; }]] },
  { id: 'pilar', t: 'El pilar torcido', x: d => `${d} jura que un pilar está torcido «medio pelo de barba» y no duerme desde ayer.`, c: G => G.S.rooms.length > 3, o: [
    ['Rehacerlo (30 de piedra)', G => { if (!G.pay({ piedra: 30 })) return 'No hay piedra ni para enderezar la dignidad.'; G.mood(7, 'pilares rectísimos', 3); G.bonus(6); return 'Estaba torcido de verdad. Nadie dormirá mejor que un cantero con razón.'; }], ['Regalarle una regla', G => { G.mood(3, 'reglas para todos', 1); return 'Ahora mide a la gente. Tú no llegas.'; }], ['Torcer los demás', G => { G.mood(4, 'arte moderno', 2); G.bonus(-4); return 'Problema resuelto: ahora todos están igual. Lo llaman «estilo».'; }]] },
  { id: 'cabras', t: 'Embajada de cabras', x: () => 'Cuernotorcido envía doce cabras «en señal de respeto». Ya se han comido la carta.', c: G => G.S.day > 2, o: [
    ['Aceptarlas con honores', G => { G.add('guiso', 18); G.mood(3, 'hay cabras', 2); return 'Queso, estofado y un olor inolvidable.'; }], ['Devolverlas con lacito', G => { G.bonus(8); return 'Hild se ha reído. Dicen que por primera vez.'; }]] },
  { id: 'cerveza', t: 'La gran disputa', x: d => `Media taberna defiende que la cerveza se sirve fría. ${d} ha roto un taburete en defensa de la templada.`, c: G => G.roomsOf('taberna').length, o: [
    ['Fría, por decreto', G => { G.mood(4, 'cerveza fría por ley', 3); return 'Los templados beben en silencio y planean algo.'; }], ['Templada, como los antiguos', G => { G.mood(4, 'cerveza como los antiguos', 3); return 'Los ancianos lloran de alegría. O de la cerveza.'; }], ['Ronda para todos (10 cervezas)', G => { if (!G.pay({ cerveza: 10 })) return 'No queda cerveza. Se hace un silencio terrible.'; G.mood(11, 'el rey invitó', 3); return 'Nadie recuerda por qué discutían. Nadie recuerda nada.'; }]] },
  { id: 'mapa', t: 'Un mapa sospechoso', x: d => `${d} ha comprado un mapa del tesoro a un señor con bigote postizo. Pide 8 de oro para «la segunda mitad».`, o: [
    ['Pagar la segunda mitad (8 oro)', G => { if (!G.pay({ oro: 8 })) return 'Ni para estafas nos llega.'; if (Math.random() < .55) { G.revealVein(); return '¡Era auténtico! Hay una veta nueva marcada en la roca.'; } return 'Es una receta de guiso. Bastante buena, eso sí.'; }], ['Usarlo de mantel', G => { G.mood(3, 'mantel nuevo', 1); return 'El mantel más caro de la taberna.'; }]] },
  { id: 'ruido', t: 'Ruidos en la pared', x: d => `${d} oye golpes al otro lado de la roca. Tres golpes, pausa, tres golpes.`, c: G => G.S.day > 3, o: [
    ['Responder con tres golpes', G => { const n = G.gift(1); return n ? `¡Era ${n}, que se perdió hace un mes! Se queda a vivir.` : 'Contestan con cuatro. Nadie sabe qué significa cuatro.'; }], ['Tapar con una estantería', G => { G.mood(-2, 'algo golpea la pared', 2); return 'Los golpes siguen, pero ahora con libros.'; }]] },
  { id: 'poeta', t: 'Poeta de paso', x: () => 'Un poeta errante ofrece componer una oda a tu reino. Cobra por estrofa. Tiene muchas estrofas.', c: G => G.S.spl > 60, o: [
    ['Una oda larga (15 oro)', G => { if (!G.pay({ oro: 15 })) return 'El poeta compone una oda a tu pobreza. Es pegadiza.'; G.bonus(22); return 'Cuarenta estrofas, treinta dedicadas a las columnas. Ya se canta en tres reinos.'; }], ['Un pareado (4 oro)', G => { if (!G.pay({ oro: 4 })) return 'Se marcha sin rimar.'; G.bonus(6); return 'Corto, pero rimaba con barba. No es fácil.'; }], ['Que friegue y ya veremos', G => { G.mood(4, 'el poeta friega recitando', 2); return 'Friega fatal, pero en endecasílabos.'; }]] },
  { id: 'duelo', t: 'Duelo de barbas', x: d => `${d} afirma tener la barba más larga del reino. Otro ha sacado la cinta métrica. Hay público.`, o: [
    ['Hacer un concurso oficial', G => { G.mood(8, 'hubo concurso de barbas', 3); G.add('cerveza', -5); return 'Ganó una trenza dudosa. Se sospecha de lana de cabra.'; }], ['Medirse en persona', G => { G.mood(5, 'el rey compitió', 2); return 'Quedaste en segundo lugar. Nadie sabe cómo decírtelo.'; }]] },
  { id: 'huelga', t: 'Pliego de quejas', x: d => `${d} trae un rollo de cuatro metros titulado «Quejas, tomo primero».`, c: G => G.avgMood() < 55, o: [
    ['Leerlo entero', G => { G.mood(9, 'nos han escuchado', 3); return 'Tardaste siete horas. En la queja 212 os hicisteis amigos.'; }], ['Doble ración hoy (12 guisos)', G => { if (!G.pay({ guiso: 12 })) return 'Prometer guiso sin guiso: queja número 340.'; G.mood(12, 'doble ración', 2); return 'Con la boca llena no se protesta.'; }], ['Pedir el tomo segundo', G => { G.mood(-4, 'el rey se burla', 2); return 'Existe. Y el tercero.'; }]] },
  { id: 'gemafea', t: 'La gema fea', x: d => `${d} ha encontrado una gema rarísima: gris, torcida y con forma de nabo. Dice que es valiosa.`, c: G => G.S.stat.dug > 60, o: [
    ['Exponerla con orgullo', G => { G.bonus(10); return 'Viene gente a verla. Se van confundidos, pero vienen.'; }], ['Venderla como «arte»', G => { G.add('oro', 14); return 'Ojo de Cuarzo la compra. Ginna no pregunta: tasa.'; }], ['Es un nabo', G => { G.add('seta', 1); return 'Era un nabo. Sabía a nabo.'; }]] },
  { id: 'espia', t: 'Un espía muy malo', x: () => 'Han pillado a un espía de Montealtanero dibujando tus salas. Lleva la barba al revés.', c: G => G.S.spl > 300, o: [
    ['Hacerle una visita guiada', G => { G.bonus(25); return 'Volvió a casa llorando. El dibujo ya cuelga en su corte.'; }], ['Darle trabajo', G => { const n = G.gift(1); return n ? `Se llama ${n} y dibuja de maravilla. Ya es de los nuestros.` : 'No hay sitio para él. Se va, y deja propina.'; }], ['Corregirle los dibujos', G => { G.mood(5, 'nos copian', 2); return 'Se lleva los planos buenos. Nunca podrán pagar esas columnas.'; }]] },
  { id: 'puerta', t: 'La cabra cerrajera', x: d => `${d} ha visto a una cabra abrir el cerrojo del corral con los dientes. Jura que le guiñó un ojo.`, c: G => (G.S.an || []).some(a => a.st === 'corral'), o: [
    ['Cerrojo nuevo (2 lingotes)', G => { if (!G.pay({ lingote: 2 })) return 'No hay lingotes. La cabra toma nota.'; G.S.lock = G.S.time + 160 * 6; return 'La cabra lo estudia durante horas. Parece impresionada.'; }], ['Ascender a la cabra', G => { G.mood(5, 'hay una cabra cerrajera', 3); G.escape(1); return 'Ya tiene llave. Y se ha ido de paseo.'; }]] },
  { id: 'escuelaq', t: 'Exigencias infantiles', x: () => 'Una delegación de críos entra en fila y presenta un dibujo. Exigen una guerra de barro oficial.', c: G => G.S.dw.some(d => d.role === 'crio'), o: [
    ['Conceder la guerra de barro', G => { G.mood(9, 'hubo guerra de barro', 3); G.add('agua', -10); return 'Ganaron los críos. Nadie sabe de dónde salió tanto barro.'; }], ['Contraoferta: doble ración', G => { G.add('guiso', -4); G.mood(5, 'los críos están contentos', 2); return 'Firman con la mano manchada. El tratado huele a guiso.'; }]] },
  { id: 'impuesto', t: 'El interventor', x: () => 'Onar Cuentamonedas, interventor, trae el libro de cuentas. Falta un apunte. Lleva dos noches sin dormir por un cuarto de moneda.', c: G => G.S.day > 5, o: [
    ['Buscarlo juntos', G => { G.add('oro', 9); G.mood(3, 'cuadran las cuentas', 2); return 'Estaba en la página pegada con guiso. Y con él, otras nueve monedas.'; }], ['Fiscalizado y conforme', G => { G.bonus(6); return 'Lo sella con tanta fuerza que tiembla la bóveda. Las cuentas del reino son famosas.'; }]] },
  { id: 'temblor', t: 'La montaña bosteza', x: () => 'Un temblor suave. Cae polvo. Groa asegura que la montaña «se ha recolocado».', c: G => G.S.day > 4, o: [
    ['Ofrecerle cerveza (6)', G => { if (!G.pay({ cerveza: 6 })) return 'La montaña nota que no hay cerveza. Decepción geológica.'; G.revealVein(); return 'La montaña eructa y deja una veta a la vista.'; }], ['Revisar los puntales', G => { G.add('piedra', -15); G.mood(3, 'todo apuntalado', 2); return 'Todo en orden. Un poco menos de piedra, un poco más de sueño.'; }]] },
  { id: 'boda', t: '¡Boda!', x: d => `${d} se casa. La otra parte dijo «bueno, vale», que en enano es un poema.`, c: G => G.S.dw.length > 9, o: [
    ['Banquete por todo lo alto', G => { G.add('guiso', -8); G.add('cerveza', -8); G.mood(14, 'hubo boda', 4); G.bonus(8); return 'Tres días de baile. El tejón fue padrino.'; }], ['Discurso breve', G => { G.mood(6, 'hubo boda', 3); return 'Duró dos horas. Breve, para un rey enano.'; }]] },
  { id: 'cuervo', t: 'El cuervo confundido', x: () => 'Un cuervo mensajero entrega una carta de amor dirigida a Haugspori XII. Está abierta. Se ha abierto sola.', c: G => G.S.spl > 150, o: [
    ['Leerla en la taberna', G => { G.mood(10, 'la carta de Haugspori', 3); return '«Mi insoportable pichón…». Nadie pudo seguir cenando.'; }], ['Reenviarla con discreción', G => { G.add('oro', 18); return 'Haugspori manda oro y una nota: «No has visto nada».'; }]] },
  { id: 'nino', t: 'Aprendiz con ideas', x: d => `El sobrino de ${d} propone un tobogán que cruce todas las salas. Ha hecho una maqueta.`, o: [
    ['Construirlo (25 piedra)', G => { if (!G.pay({ piedra: 25 })) return 'Sin piedra no hay tobogán. El chaval guarda la maqueta y el rencor.'; G.mood(10, 'hay tobogán', 4); return 'Uso oficial: transporte. Uso real: todos, todo el rato.'; }], ['Que estudie runas', G => { G.add('saber', 5); return 'A regañadientes, aprende tres runas. Una significa «tobogán».'; }]] },
  { id: 'fantasma', t: 'El antepasado', x: d => `${d} asegura que su tatarabuelo se le aparece y critica la decoración.`, c: G => G.S.rooms.length > 5, o: [
    ['Pedirle consejo', G => { G.add('saber', 8); G.mood(3, 'los ancestros opinan', 2); return '«Más columnas». Coincide con lo que ya pensábamos.'; }], ['Dedicarle un brindis', G => { G.add('cerveza', -4); G.mood(6, 'brindis por los ancestros', 2); return 'Se oyó un eructo lejano. Está contento.'; }]] },
];

// ---------- Explicaciones ----------
export const TIPS = {
  ejercito: ['La leva', 'Forma escuadras con cualquiera: siguen con su oficio y pelean cuando los llamas. En «Dónde pelear» tienes unas maniobras para probar sin bajas.'],
  aventuras: ['Fama fuera de la montaña', 'Habla con la gente del valle: tienen problemas, rumores y premios. El diario te dice el siguiente paso y una flecha te guía al pasear.'],
  linaje: ['Nadie es eterno', 'Cada día es un año. El rey envejece, y un día la corona pasa. Busca consorte, ten herederos o nombra a alguien.'],
  excavar: ['Cavar', 'Arrastra sobre la roca y los mineros la abren. Lo que brilla son vetas. Con Control (o el botón Sumar) añades zonas sin perder las anteriores.'],
  salas: ['Salas', 'Elige una y arrastra su hueco sobre la roca o sobre suelo ya cavado. Suma más trozos para hacer salas en L, en T o como quieras. Los mineros abren, los canteros construyen y el pasillo sale solo.'],
  adornos: ['Adornos', 'Dan esplendor. El segundo igual en la misma sala vale la mitad, así que mezcla. Los puedes colocar también en persona, paseando.'],
  gente: ['Tu gente', 'En Oficios repartes la faena con + y −. En Enanos ves a cada cual, en Familias quién es de quién y en Animales, quién se ha escapado.'],
  sala: ['Esta sala', 'En Gestión decides qué hace, cuántos trabajan y quién. Debajo ves lo que ha gastado y producido hoy y ayer. En las otras pestañas cambias su aspecto.'],
  reino: ['El reino', 'Progreso enseña por dónde vas y qué toca. Consejo, qué va mal. Recursos, cuánto entra y sale de cada cosa. Runas, qué puedes aprender.'],
  paseo: ['Eres el rey', 'La cruz del centro es tu mano: pica, tala, pelea o coloca según lo que lleves en la barra. En Manos fabricas armas; en Bloques eliges con qué construir.'],
  mundo: ['El valle', 'Toca un pueblo para comerciar o mandar una carreta. Lo que pase fuera aparece aquí con un punto.'],
};
export const GUIA = [
  ['Aventuras y gente', `<p>Por el valle hay gente con nombre: Mila en La Barba Colgante, Brumelda la maga, Osorio en los Túmulos, y más que irás encontrando. Habla con ellos paseando (E, o el botón de la derecha).</p><ul><li>En <b>Aventuras</b> está el diario. La aventura elegida marca el camino con una flecha y en el mapa.</li><li>El <b>tablón</b> cambia cada día: caza, encargos y cosas perdidas.</li><li>Dan <b>fama</b>. Con más fama llegan más enanos y se abren aventuras mayores.</li><li>Algunas dan <b>reliquias</b>. Se llevan tres a la vez, desde la Bolsa.</li></ul>`],
  ['Ejército y batallas', `<p>En <b>Gente › Ejército</b> formas escuadras con cualquiera. Siguen con su oficio y pelean cuando los llamas. Con <b>Cuartel</b> aprenden mucho más rápido.</p><ul><li><b>Escudos</b> aguantan, sobre todo en muro. <b>Hachas</b> rompen por el flanco. <b>Lanzas</b> paran lobos y jinetes. <b>Ballestas</b> tiran de lejos. <b>Ponis</b> cargan por detrás.</li><li>Por la <b>espalda</b> se pega mucho más y el otro pierde el ánimo. Sin ánimo, huye.</li><li>Tu <b>arenga</b> y tu presencia levantan a los que flaquean.</li><li>Puedes pelear <b>en persona</b> en mitad de la batalla, o dejar que te la cuenten.</li><li>Desde «Amigos», los pueblos mandan gente a ayudarte.</li><li>Puede morir gente. Los remedios salvan a algunos.</li></ul>`],
  ['Linaje y vejez', `<p>Un día es un año. Los enanos viven entre 150 y 210; el rey, algo menos, por los disgustos.</p><ul><li>En <b>Reino › Linaje</b> buscas consorte, ves a los herederos y eliges quién va primero.</li><li>Si el rey muere sin nadie, el consejo elige. Tú sigues, con otra cara.</li><li>También puedes abdicar a tiempo, que es más elegante.</li><li>Los que se van tienen estatua en el <b>Santuario</b>, con su nombre y su frase.</li></ul>`],
  ['Primeros pasos', `<p>Eres un rey o una reina sin mina, con siete enanos y una hoguera. El plan:</p><ol><li><b>Excavar</b> unas casillas junto a la entrada.</li><li><b>Dormitorio, huerto, cisterna y taberna</b>, en ese orden. Con eso ya no se quejan de lo básico.</li><li><b>Oficios:</b> un hortelano, un aguador y un tabernero. El resto, mineros y canteros.</li><li><b>Fragua</b> y <b>sala de runas</b> para mejorar.</li><li>Y entonces, <b>columnas</b>.</li></ol><p>El encargo de abajo a la izquierda te lleva de la mano. Tócalo para ver cómo se hace cada paso.</p>`],
  ['Cavar y vetas', `<p>Pulsa <b>Excavar</b> y arrastra. Los mineros van solos a lo más cercano, siempre que haya camino.</p><ul><li>La roca del norte es más dura, y también más rica.</li><li>Cada casilla da piedra. Las que brillan dan además su mineral.</li><li>Los <b>filones madre</b> (grandes y luminosos) no se agotan nunca: márcalos y déjalos.</li><li>La <b>grieta</b>, el lago y la lava se cruzan con <b>Puente</b>.</li><li><b>Rellenar</b> vuelve a poner roca donde te hayas pasado.</li></ul>`],
  ['Seleccionar zonas', `<p>Con <b>Control</b> pulsado y arrastrando seleccionas una zona cualquiera, sin elegir antes herramienta. En el móvil, el botón de la derecha con el recuadro punteado.</p><ul><li>Arrastra otra vez con Control para <b>sumar</b>. Si empiezas sobre algo ya elegido, <b>quitas</b>.</li><li>Luego decides: excavar, rellenar, hacer una sala con esa forma o dar oficio de golpe a los enanos que hayan quedado dentro.</li><li>Al trazar salas y al excavar funciona igual.</li></ul>`],
  ['Salas y su gestión', `<p>Toca una sala y abre <b>Gestión</b>:</p><ul><li><b>Qué hace:</b> eliges la receta (por ejemplo, solo cerveza).</li><li><b>Abierta o cerrada</b> y su <b>prioridad</b>.</li><li><b>Cuántos trabajan</b> y <b>quién</b>: puedes asignar a alguien con nombre y apellidos.</li><li><b>Hoy y ayer:</b> lo que ha gastado y lo que ha dado.</li></ul><p>En <b>Forma</b> puedes ampliarla o recortarla sin derribarla.</p><p>Cuantas más estrellas tiene una sala, algo más rápido se trabaja en ella.</p>@SALAS@`],
  ['Oficios', `<p>Cada enano mejora en lo que hace. Quien no tiene oficio ayuda a cavar y construir, a medio gas. Un especialista sin material también echa una mano.</p>@OFICIOS@`],
  ['Comida, bebida y sueño', `<ul><li><b>Setas</b> del huerto: se comen crudas (con morros) o se cocinan.</li><li><b>Guiso</b> y <b>queso:</b> suben el ánimo.</li><li><b>Cerveza:</b> quita la sed y alegra. A los cerveceros de corazón les es vital.</li><li><b>Camas:</b> una por cabeza. Quien duerme en el suelo lo cuenta a todos.</li></ul><p>Cuentas aproximadas: un hortelano alimenta a unos diez enanos y un aguador da de beber a otros tantos, sin contar el riego.</p><p>Duermen <b>por turnos</b>, así la mina no se para de noche. En <b>Gente › Jornada</b> eliges si van tranquilos o a destajo, y ves en qué se les va el día. Si andan mucho, acércales las camas y la taberna.</p>`],
  ['Ánimo', `<p>Toca a un enano y verás, con números, qué le alegra y qué le enfada. Por debajo de 11 durante un rato, hace el petate y se va.</p><ul><li>Lo suben: cama, guiso, cerveza, bardos, banquetes, salas bonitas, familia y elogios del rey.</li><li>Lo bajan: hambre, sed, dormir en el suelo, demasiada gente y un diezmo alto.</li><li>Cada cual tiene dos manías que lo cambian todo.</li></ul>`],
  ['Familias', `<p>Si hay buen ánimo y sitio, los enanos se casan. Las parejas contentas tienen críos, hasta tres.</p><ul><li>Un crío come la mitad, no trabaja y tarda unos siete días en hacerse mayor. Con <b>Escuela</b>, unos cinco.</li><li>Hereda el apellido, algún rasgo y parte del oficio de casa.</li><li>Los padres trabajan más contentos. Los demás oyen más gritos.</li></ul>`],
  ['Animales', `<p>Por el valle hay cabras, ovejas y jabalíes sueltos. En Vado Largo venden ovejas y gallinas; en Martillejo, cabras. Dos del mismo tipo en el corral crían.</p><p>Los de fuera se atrapan de dos maneras:</p><ul><li><b>En persona:</b> pasea, elige el <b>lazo</b>, acércate y dispara. El animal te sigue: llévalo al corral, o mándalo con un pastor.</li><li><b>Con pastores:</b> salen solos si el corral tiene sitio.</li></ul><p>Los del corral se <b>escapan</b> si están apretados o nadie los cuida. Sueltos por los túneles se comen las setas. Un tejón en casa ayuda a que no pase.</p>`],
  ['Cuentas del reino', `<p>En <b>Reino › Cuentas</b> está el libro mayor: ingresos y gastos por concepto, hoy, ayer, este año y el pasado. Un año son doce días, tres por estación.</p><ul><li><b>Ingresos de oro:</b> diezmo, ventas, vetas, encargos y cartas de rivales vencidos.</li><li><b>Gastos de oro:</b> soldadas de guardias, bardos y pastores, compras, obras y adornos.</li><li>El diezmo lo decides tú. A más diezmo, más gruñidos.</li></ul>`],
  ['Recursos: qué entra y qué sale', `<p>Toca cualquier recurso de arriba y verás cuánto tienes, cuánto entra y sale al día, quién lo hace y cuándo se acaba. La flechita verde o roja dice si sube o baja.</p><p>En <b>Reino › Recursos</b> está la tabla entera. Las cifras son la media de los tres últimos días.</p><p>Lo que viene de fuera (encargos, regalos, comercio, cartas) llega en <b>cajas al portón</b> y no cuenta hasta que alguien las mete dentro. Van primero los que no tienen oficio. También puedes cogerlas tú.</p>`],
  ['Alturas y runas', `<p>Toca una sala y abre <b>Altura</b>:</p><ul><li><b>Digna</b> (4,4 m): la de siempre.</li><li><b>Señorial</b> (8 m): solo cuesta piedra. Sin runas.</li><li><b>Colosal</b> (13 m): hace falta la runa <b>Bóveda</b>, la más barata: 8 de saber.</li></ul><p>El <b>saber</b> lo reúnen los escribas en la sala de runas. En <b>Reino › Runas</b> ves el mapa: qué abre cada una, cuál va antes y cuántos días faltan al ritmo que llevas. La runa Obra colosal deja las alturas a mitad de precio.</p>`],
  ['El valle y los pueblos', `<p>En <b>Mapa</b> ves lo que hay fuera:</p><ul><li><b>Vado Largo:</b> humanos con molino. Quieren queso, metal y piedra.</li><li><b>Martillejo:</b> enanos sin rey. Venden metal y compran bebida y lana. Con confianza, alguno se viene a vivir.</li><li><b>Los Carrizos:</b> pescadores sobre el lago. Hacen los remedios.</li></ul><p><b>Mandar una carreta:</b> toca el pueblo, carga lo que te sobra, elige qué traer y si lleva escolta. Tarda algo más de medio día.</p><p>Cada pueblo tiene existencias de verdad: si compras mucho de algo, sube de precio y se acaba. Los <b>encargos</b> pagan bien y dan confianza. Con confianza bajan los precios y llegan regalos.</p>`],
  ['Monstruos, armas y heridas', `<p>De noche, fuera, salen <b>lobos</b> y <b>trasgos</b>. La luz los espanta: un par de bloques de luz hacen maravillas. En la <b>Torre Rota</b> vive el <b>Ojáncano</b>, que pega muy fuerte y duerme sobre un tesoro.</p><ul><li>En <b>Bolsa › Manos</b> fabricas espada, lanza, maza, ballesta y armadura por piezas, y las mejoras.</li><li><b>Cubrirse</b> gasta aliento. Si subes el escudo justo cuando pegan, el otro se queda aturdido.</li><li>El <b>tercer golpe</b> seguido pega más fuerte. La <b>esquiva</b> te libra de todo durante un instante.</li><li>Tienes diez corazones. Se curan comiendo o con calma. Si caes, despiertas en casa con menos oro.</li><li>Si caes sobre el bicho desde un salto, pegas la mitad más.</li><li>Los <b>guardias armados</b> salen solos cuando hay peligro cerca del portón, escoltan carretas y pueden ir a limpiar la torre.</li><li>Un enano herido o con fiebre pasa un día en cama. Un <b>remedio</b> lo cura al momento.</li></ul>`],
  ['Sucesos', `<p>Los avisos de la izquierda son cosas que están pasando. Tócalos para ver qué es, cuánto dura e ir allí.</p><ul><li><b>Buenos:</b> mercader en el portón, estrella caída, ovejas perdidas, ferias.</li><li><b>Malos:</b> fuego, derrumbes, ratas, asaltos de trasgos, fiebre y críos perdidos.</li></ul><p>Los malos se resuelven solos si el reino está preparado (agua, guardias, un tejón, remedios). Si no, cuestan. En montaña cómoda pasan muchas menos desgracias.</p>`],
  ['Esplendor y rivales', `<p>El esplendor mide lo que impresiona tu reino. Cuenta el tamaño de las salas, su altura, los materiales, los adornos, el tesoro, el ejército y la puerta.</p><ul><li>La <b>altura</b> multiplica: una sala colosal vale más del doble.</li><li>Una sala asomada a la grieta, al lago o a la lava tiene premio por las vistas.</li><li>Con más esplendor llegan más enanos y caen los seis reinos rivales.</li></ul>`],
  ['Pasear en persona', `<p><b>Ordenador:</b> WASD para andar, Mayúsculas para correr, Espacio para saltar, ratón para mirar. Clic izquierdo usa lo que llevas, clic derecho coloca, E habla o actúa, 1 a 9 o rueda cambian de objeto, R come, V cambia de vista, F arenga, I abre la bolsa. Con un arma en la mano, el clic derecho cubre. X esquiva, Z usa la reliquia, G llama al poni y J abre el diario. <b>Tab</b> suelta y coge el ratón sin salir de la pantalla completa.</p><p><b>Móvil:</b> la palanca anda y arrastrando miras. Toca para usar lo que llevas y deja el dedo quieto para seguir. El botón redondo salta.</p><ul><li><b>Pico:</b> rompe roca y bloques, y recoge adornos.</li><li><b>Hacha:</b> tala árboles en tres golpes. Dan madera y vuelven a crecer.</li><li><b>Bloques:</b> cubos de un metro para levantar lo que quieras, dentro o fuera. Al romperlos los recuperas.</li><li><b>Muro de roca:</b> tapa un túnel, o hace puente si apuntas al vacío.</li><li><b>Lazo:</b> atrapa animales.</li><li>Los demás huecos de la barra los llenas tú con lo que quieras.</li></ul>`],
];
// Cómo se hace cada encargo: selector que se ilumina
export const GLOW = { 0: '#dock [data-k=excavar]', 1: '#dock [data-k=salas]', 2: '#dock [data-k=salas]', 3: '#dock [data-k=salas]', 4: '#dock [data-k=salas]', 5: '#dock [data-k=excavar]', 6: '#dock [data-k=salas]', 7: '#dock [data-k=pasear]', 8: '#btnReino', 9: '#dock [data-k=salas]', 11: '#dock [data-k=salas]', 13: '#dock [data-k=excavar]', 12: '#dock [data-k=salas]', 14: '#dock [data-k=gente]' };
export const rn = d => { const r = ROLES[d.role] || ROLES.libre; return d.look && d.look.f ? r.nf : r.n; };
export const tn = (d, t) => d.look && d.look.f ? TRAITS[t].nf : TRAITS[t].n;
