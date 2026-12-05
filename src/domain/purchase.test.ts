import { buildPurchase, purchaseLineError, purchaseLineTotal, purchaseTotal } from './purchase';

let n = 0;
const newId = () => `id-${++n}`;
const base = { supplierId: 'sup1', date: '2026-12-05', employeeId: 'e1', now: 'T', newId };

test('livraison : achat, lignes et entrées de stock', () => {
  const r = buildPurchase({ ...base, lines: [{ productId: 'riz', qty: 20, unitCost: 700 }, { productId: 'huile', qty: 12, unitCost: 1200 }] });
  expect(r.purchase).toMatchObject({ supplierId: 'sup1', total: 28400, date: '2026-12-05' });
  expect(r.lines).toHaveLength(2);
  expect(r.movements.map((m) => [m.productId, m.qty, m.type, m.refId])).toEqual([
    ['riz', 20, 'purchase', r.purchase.id],
    ['huile', 12, 'purchase', r.purchase.id],
  ]);
});

test('validation des lignes', () => {
  expect(purchaseLineError({ productId: 'a', qty: 0, unitCost: 100 })).toBe('Quantité invalide');
  expect(purchaseLineError({ productId: 'a', qty: 2.5, unitCost: 100 })).toBe('Quantité invalide');
  expect(purchaseLineError({ productId: 'a', qty: 1, unitCost: -1 })).toBe('Prix invalide');
  expect(purchaseLineError({ productId: 'a', qty: 1, unitCost: 0 })).toBeNull();
  expect(purchaseTotal([{ productId: 'a', qty: 3, unitCost: 250 }])).toBe(750);
});

test('refus sans fournisseur, sans ligne ou avec une ligne invalide', () => {
  expect(() => buildPurchase({ ...base, supplierId: '', lines: [{ productId: 'a', qty: 1, unitCost: 1 }] })).toThrow('Fournisseur obligatoire');
  expect(() => buildPurchase({ ...base, lines: [] })).toThrow('Aucune ligne');
  expect(() => buildPurchase({ ...base, lines: [{ productId: 'a', qty: -1, unitCost: 1 }] })).toThrow('Quantité invalide');
});

test('ligne au poids : quantité en grammes, prix au kg, total arrondi', () => {
  const l = { productId: 'oig', qty: 25_000, unitCost: 450, scale: 1000 };
  expect(purchaseLineTotal(l)).toBe(11_250);
  expect(purchaseTotal([l, { productId: 'coca', qty: 24, unitCost: 300 }])).toBe(11_250 + 7_200);
});
