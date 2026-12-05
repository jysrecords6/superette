import { findOpenSession } from '../domain/cashSession';
import { verifyPin } from '../domain/pin';
import { stockLevels, stockOf } from '../domain/stock';
import { createDemoDb } from './seed';

const now = new Date(2026, 11, 5, 9, 0);
const db = createDemoDb(now);

test('catalogue : 8 catégories, 105 produits, codes-barres uniques, 17 favoris', () => {
  expect(db.categories).toHaveLength(8);
  expect(db.products).toHaveLength(105);
  const codes = db.products.flatMap((p) => p.barcodes);
  expect(new Set(codes).size).toBe(105);
  expect(db.products.filter((p) => p.favorite)).toHaveLength(17);
  for (const p of db.products) {
    expect(Number.isInteger(p.salePrice) && p.salePrice > 0).toBe(true);
    expect(p.costPrice).toBeLessThan(p.salePrice);
  }
});

test('historique : sessions clôturées, ventes payées, tickets cohérents', () => {
  expect(db.cashSessions).toHaveLength(60);
  expect(findOpenSession(db.cashSessions)).toBeNull();
  for (const s of db.sales) {
    const paid = db.payments.filter((p) => p.saleId === s.id).reduce((sum, p) => sum + p.amount, 0);
    expect(paid).toBe(s.total);
  }
  expect(db.sales.filter((s) => s.status === 'voided')).toHaveLength(1);
  expect(db.settings.nextTicketNumber).toBe(db.sales.length + 1);
  expect(db.sales.every((s) => new Date(s.createdAt) < now)).toBe(true);
});

test('stock : jamais négatif, produits multiples de 9 à 2 unités (2 kg au poids)', () => {
  const levels = stockLevels(db.movements);
  db.products.forEach((p, i) => {
    const level = stockOf(levels, p.id);
    expect(level).toBeGreaterThanOrEqual(0);
    if (i % 9 === 0) expect(level).toBe(p.unit === 'kg' ? 2000 : 2);
  });
});

test('PIN de démonstration', async () => {
  const aicha = db.employees.find((e) => e.id === 'emp-gerante')!;
  const moussa = db.employees.find((e) => e.id === 'emp-caissier')!;
  expect(await verifyPin(aicha, '1234')).toBe(true);
  expect(await verifyPin(moussa, '0000')).toBe(true);
});

test('déterministe', () => {
  expect(JSON.stringify(createDemoDb(now))).toBe(JSON.stringify(db));
});

test('démo : formats AWA, paquets et produits au poids cohérents', () => {
  const awa = db.products.filter((p) => p.groupName === 'Eau AWA');
  expect(awa.map((p) => p.variantLabel)).toEqual(['30 cl', '50 cl', '1 L', '1,5 L', '15 L']);
  expect(db.products.find((p) => p.name === 'Coca-Cola 33 cl')!.packs).toHaveLength(1);
  const oig = db.products.find((p) => p.name === 'Oignons')!;
  expect(oig.unit).toBe('kg');
  const levels = stockLevels(db.movements);
  expect(stockOf(levels, oig.id) % 250).toBe(0); // grammes
  for (const s of db.sales.filter((x) => x.status === 'completed')) {
    const total = db.saleLines.filter((l) => l.saleId === s.id).reduce((n, l) => n + l.qty * l.unitPrice, 0);
    expect(total).toBe(s.total);
  }
});
