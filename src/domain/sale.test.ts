import { addCustomLine, addPack, addProduct, addWeight, emptyCart } from './cart';
import { cashPayment, mobilePayment } from './payment';
import { buildSale, buildVoid } from './sale';

let n = 0;
const newId = () => `id-${++n}`;
const coca = { id: 'coca', name: 'Coca', salePrice: 400, costPrice: 300 };

function sampleSale() {
  let cart = addProduct(addProduct(emptyCart, coca), coca);
  cart = addCustomLine(cart, 'Glace', 200);
  return buildSale({
    cart,
    payments: [cashPayment(1000, 2000)!],
    employeeId: 'e1', sessionId: 's1', ticketNumber: 'C1-000001',
    now: '2026-12-05T10:00:00.000Z', newId,
  });
}

test('construit vente, lignes, paiements et mouvements', () => {
  const r = sampleSale();
  expect(r.sale).toMatchObject({ total: 1000, status: 'completed', ticketNumber: 'C1-000001', sessionId: 's1' });
  expect(r.lines).toHaveLength(2);
  expect(r.lines[0]).toMatchObject({ productId: 'coca', qty: 2, unitPrice: 400, unitCost: 300, saleId: r.sale.id });
  expect(r.payments[0]).toMatchObject({ method: 'cash', amount: 1000, received: 2000, change: 1000 });
  expect(r.movements).toEqual([
    expect.objectContaining({ productId: 'coca', qty: -2, type: 'sale', refId: r.sale.id }),
  ]);
});

test('refuse panier vide et paiement insuffisant', () => {
  const base = { employeeId: 'e1', sessionId: 's1', ticketNumber: 'T', now: '', newId };
  expect(() => buildSale({ ...base, cart: emptyCart, payments: [] })).toThrow('Panier vide');
  const cart = addProduct(emptyCart, coca);
  expect(() => buildSale({ ...base, cart, payments: [mobilePayment('wave', 400, 100, '')!] })).toThrow(
    'Paiement insuffisant',
  );
});

test('annulation : statut, motif et remise en stock', () => {
  const r = sampleSale();
  const v = buildVoid({ sale: r.sale, lines: r.lines, reason: ' Erreur de caisse ', employeeId: 'm1', now: 'T2', newId });
  expect(v.sale).toMatchObject({ status: 'voided', voidReason: 'Erreur de caisse', voidedById: 'm1', voidedAt: 'T2' });
  expect(v.movements).toEqual([expect.objectContaining({ productId: 'coca', qty: 2, type: 'void', refId: r.sale.id })]);
});

test('mouvements en unités de stock : paquet et pesée, annulation symétrique', () => {
  const pack = { id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: null };
  const oignons = { id: 'oig', name: 'Oignons', salePrice: 600, costPrice: 450, unit: 'kg' as const };
  const riz = { id: 'riz', name: 'Riz', salePrice: 900, costPrice: 700 };
  let cart = addPack(addPack(emptyCart, coca, pack), coca, pack);
  cart = addWeight(cart, oignons, 750);
  // ancienne ligne sans stockUnits : compte pour une unité
  cart = { lines: [...cart.lines, { productId: riz.id, label: 'Riz', unitPrice: 900, unitCost: 700, qty: 1 }] };
  const r = buildSale({
    cart,
    payments: [cashPayment(5750, 5750)!],
    employeeId: 'e1', sessionId: 's1', ticketNumber: 'C1-000002',
    now: 'n', newId,
  });
  expect(r.lines.map((l) => l.stockUnits)).toEqual([6, 750, 1]);
  expect(r.movements.map((m) => [m.productId, m.qty])).toEqual([
    ['coca', -12],
    ['oig', -750],
    ['riz', -1],
  ]);
  const v = buildVoid({ sale: r.sale, lines: r.lines, reason: 'Erreur', employeeId: 'e1', now: 'n2', newId });
  expect(v.movements.map((m) => [m.productId, m.qty])).toEqual([
    ['coca', 12],
    ['oig', 750],
    ['riz', 1],
  ]);
});

test('annulation refusée deux fois ou sans motif', () => {
  const r = sampleSale();
  expect(() => buildVoid({ sale: r.sale, lines: r.lines, reason: '  ', employeeId: 'm1', now: '', newId })).toThrow(
    'Motif obligatoire',
  );
  const v = buildVoid({ sale: r.sale, lines: r.lines, reason: 'x', employeeId: 'm1', now: '', newId });
  expect(() => buildVoid({ sale: v.sale, lines: r.lines, reason: 'x', employeeId: 'm1', now: '', newId })).toThrow(
    'Vente déjà annulée',
  );
});
