/**
 * Limpieza de los textos que escribe la gente (reseñas, bio, chat, listas…).
 * React ya escapa todo al pintarlo, así que esto no es la única defensa: quita
 * lo que no pinta nada en un texto (etiquetas HTML, caracteres de control o
 * invisibles, letras «zalgo») sin tocar emojis, acentos ni ñ.
 */

// Controles C0/C1 salvo \t y \n (\r se normaliza aparte).
// eslint-disable-next-line no-control-regex -- quitarlos es justo lo que se busca
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
// Invisibles y de dirección (suplantan texto). Se conserva U+200D (une emojis).
const INVISIBLE = /[\u00AD\u061C\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB]/g;
// Uso privado: símbolos que cada sistema pinta distinto (o como cuadritos).
const PRIVATE_USE = /[\p{Co}]/gu;
// Bloques que no deben dejar ni su contenido.
const DANGEROUS_BLOCKS = /<(script|style|iframe|object|embed|svg|math|template)\b[\s\S]*?<\/\1\s*>/gi;
// Etiquetas HTML (<b>, </div>, <img onerror=…>, <!-- -->): el nombre va pegado al «<»,
// así que «<3», «a < b» o «a < b y c > d» se quedan.
const TAGS = /<!--[\s\S]*?-->|<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?\/?>|<![a-z][^<>]*>/gi;
// Más de 2 marcas combinadas seguidas = «zalgo». Las tildes y los emojis usan 1–2.
const ZALGO = /(\p{M}{2})\p{M}+/gu;

export interface CleanTextOptions {
    /** Permite saltos de línea (reseñas, bio, chat). Si no, se vuelven espacios. */
    multiline?: boolean;
    /** Longitud máxima tras limpiar. */
    maxLength?: number;
}

export function cleanUserText(value: unknown, options: CleanTextOptions = {}): string {
    if (typeof value !== 'string' || !value) return '';
    let text = value.normalize('NFC').replace(/\r\n?/g, '\n');
    text = text
        .replace(DANGEROUS_BLOCKS, '')
        .replace(TAGS, '')
        .replace(CONTROL, '')
        .replace(INVISIBLE, '')
        .replace(PRIVATE_USE, '')
        .replace(ZALGO, '$1')
        .replace(/\t/g, ' ');
    if (options.multiline) {
        text = text.replace(/[ \u00A0]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    } else {
        text = text.replace(/\s*\n\s*/g, ' ');
    }
    text = text.replace(/ {2,}/g, ' ').trim();
    if (options.maxLength && text.length > options.maxLength) text = text.slice(0, options.maxLength).trim();
    return text;
}

/** Solo enlaces http(s); cualquier otro (javascript:, data:…) se descarta. */
export function safeHref(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const raw = value.trim();
    if (!raw) return undefined;
    try {
        const url = new URL(raw);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
    } catch {
        return undefined;
    }
}
