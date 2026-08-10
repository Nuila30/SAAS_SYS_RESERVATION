import { describe, expect, it } from 'vitest';
import { fromYmd, rangeForView, toYmd } from './dates';
describe('rangos del calendario', () => {
    it('crea un rango diario exclusivo en la salida', () => {
        expect(rangeForView(fromYmd('2026-08-10'), 'day')).toEqual({
            from: '2026-08-10',
            to: '2026-08-11',
        });
    });
    it('mantiene formato local al convertir fechas', () => {
        expect(toYmd(fromYmd('2026-01-03'))).toBe('2026-01-03');
    });
});
