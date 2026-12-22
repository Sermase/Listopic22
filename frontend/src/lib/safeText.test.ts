import { describe, expect, it } from 'vitest';
import { cleanUserText, safeHref } from './safeText';

describe('cleanUserText', () => {
    it('quita scripts y etiquetas HTML', () => {
        expect(cleanUserText('Rico<script>alert(1)</script> de verdad')).toBe('Rico de verdad');
        expect(cleanUserText('<img src=x onerror=alert(1)>Hola <b>tú</b>')).toBe('Hola tú');
        expect(cleanUserText('<!-- nada -->ok')).toBe('ok');
    });

    it('respeta emojis, acentos, ñ y comparaciones', () => {
        expect(cleanUserText('a < b y c > d')).toBe('a < b y c > d');
        const text = 'Ñam 😋🍕 la croqueta de jamón es <3 y 4 < 5 👨‍👩‍👧 1️⃣ 👍🏽';
        expect(cleanUserText(text)).toBe(text);
    });

    it('quita controles, invisibles y texto al revés', () => {
        expect(cleanUserText('ho\u0000la\u200B que\u202Etal\uFEFF')).toBe('hola quetal');
        expect(cleanUserText('a\uE000b')).toBe('ab');
    });

    it('recorta el zalgo pero no las tildes', () => {
        expect(cleanUserText('e\u0301\u0302\u0303\u0304\u0305')).toBe('é\u0302\u0303');
        expect(cleanUserText('café')).toBe('café');
    });

    it('líneas: une en una sola o limita los huecos', () => {
        expect(cleanUserText('uno\n\ndos')).toBe('uno dos');
        expect(cleanUserText('uno\r\n\n\n\n\ndos  ', { multiline: true })).toBe('uno\n\ndos');
        expect(cleanUserText('abcdef', { maxLength: 3 })).toBe('abc');
        expect(cleanUserText(42)).toBe('');
    });
});

describe('safeHref', () => {
    it('solo deja http(s)', () => {
        expect(safeHref('https://listopic.es/x')).toBe('https://listopic.es/x');
        expect(safeHref('javascript:alert(1)')).toBeUndefined();
        expect(safeHref(' JaVaScRiPt:alert(1)')).toBeUndefined();
        expect(safeHref('data:text/html,hola')).toBeUndefined();
        expect(safeHref('no es url')).toBeUndefined();
        expect(safeHref(undefined)).toBeUndefined();
    });
});
