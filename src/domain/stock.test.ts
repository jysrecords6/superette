import { buildAdjustment, needsRestock, stockLevels, stockOf } from './stock';

test('le stock est la somme des mouvements', () => {
  const levels = stockLevels([
    { productId: 'a', qty: 10 },
    { productId: 'a', qty: -1 },
    { productId: 'a', qty: -1 },
    { productId: 'b', qty: -3 },
  ]);
  expect(stockOf(levels, 'a')).toBe(8);
  expect(stockOf(levels, 'b')).toBe(-3);
  expect(stockOf(levels, 'inconnu')).toBe(0);
});

test('alerte quand le stock est au seuil ou en dessous', () => {
  expect(needsRestock({ alertThreshold: 5 }, 5)).toBe(true);
  expect(needsRestock({ alertThreshold: 5 }, 6)).toBe(false);
  expect(needsRestock({ alertThreshold: 0 }, -2)).toBe(true);
});

test('ajustement : quantité entière non nulle et motif', () => {
  const newId = () => 'm1';
  const m = buildAdjustment({ productId: 'a', qty: -2, reason: 'Casse', employeeId: 'e', now: 'T', newId });
  expect(m).toEqual({ id: 'm1', productId: 'a', qty: -2, type: 'adjustment', refId: null, reason: 'Casse', employeeId: 'e', createdAt: 'T' });
  expect(() => buildAdjustment({ productId: 'a', qty: 0, reason: 'Casse', employeeId: 'e', now: 'T', newId })).toThrow('Quantité invalide');
  expect(() => buildAdjustment({ productId: 'a', qty: 1.5, reason: 'Casse', employeeId: 'e', now: 'T', newId })).toThrow('Quantité invalide');
  expect(() => buildAdjustment({ productId: 'a', qty: 1, reason: ' ', employeeId: 'e', now: 'T', newId })).toThrow('Motif obligatoire');
});
