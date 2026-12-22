import { describe, expect, it } from 'vitest';
import { listItemNoun, listRatedSubject, listRatesWholePlace } from './listNoun';

describe('qué se valora en una lista', () => {
    it('sin decirlo: Hmm... y las antiguas valoran platos; el resto, el sitio', () => {
        expect(listRatedSubject({ categoryId: 'comida_hmm' })).toBe('item');
        expect(listRatedSubject({})).toBe('item');
        expect(listRatedSubject({ categoryId: 'Wow! Puntos de interés' })).toBe('place');
    });
    it('lo que diga la lista manda sobre la categoría', () => {
        expect(listRatesWholePlace({ categoryId: 'Wow! Puntos de interés', ratedSubject: 'item' })).toBe(false);
        expect(listRatesWholePlace({ categoryId: 'comida_hmm', ratedSubject: 'place' })).toBe(true);
        expect(listRatedSubject({ categoryId: 'comida_hmm', ratedSubject: 'raro' })).toBe('item');
    });
    it('nombre de lo que hay', () => {
        expect(listItemNoun('place', 3)).toBe('sitios');
        expect(listItemNoun('item', 1)).toBe('plato');
        expect(listItemNoun('item', 2, 'place')).toBe('sitios');
    });
});
