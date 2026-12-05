import { buildInventoryMovements, inventoryDiffs } from './inventory';

const levels = new Map([['a', 10], ['b', 4]]);

test('seuls les écarts produisent un mouvement', () => {
  expect(inventoryDiffs({ a: 8, b: 4, c: 3 }, levels)).toEqual([
    { productId: 'a', diff: -2 },
    { productId: 'c', diff: 3 },
  ]);
});

test('les comptages invalides sont ignorés', () => {
  expect(inventoryDiffs({ a: -1, b: 2.5 }, levels)).toEqual([]);
});

test('mouvements de type inventaire', () => {
  let i = 0;
  const ms = buildInventoryMovements({ a: 12 }, levels, {}, 'e1', 'T', () => `m${++i}`);
  expect(ms).toEqual([
    { id: 'm1', productId: 'a', qty: 2, type: 'inventory', refId: null, reason: 'Inventaire', employeeId: 'e1', createdAt: 'T' },
  ]);
});

test('référence au comptage : les ventes faites entre-temps sont conservées', () => {
  // compté 10 quand le système disait 10 ; 2 vendus depuis (système = 8)
  const now = new Map([['a', 8]]);
  expect(inventoryDiffs({ a: 10 }, now, { a: 10 })).toEqual([]);
  expect(inventoryDiffs({ a: 9 }, now, { a: 10 })).toEqual([{ productId: 'a', diff: -1 }]);
});

test('brouillon ancien sans référence : repli sur le stock actuel', () => {
  expect(inventoryDiffs({ a: 8 }, new Map([['a', 10]]), {})).toEqual([{ productId: 'a', diff: -2 }]);
});
