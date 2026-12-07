import { addProduct, emptyCart } from '../domain/cart';
import { cashPayment, mobilePayment } from '../domain/payment';
import { draftFromProduct, emptyProductDraft } from '../domain/product';
import { hashPin } from '../domain/pin';
import { needsRestock, stockLevels, stockOf } from '../domain/stock';
import type { Db } from '../domain/types';
import {
  adjustPrice, adjustStock, applyInventory, closeCashSession, holdCart, openCashSession, recordPurchase,
  recordSale, resumeHeldCart, saveEmployee, saveInventoryDraft, saveProduct, voidSale,
} from './actions';
import { createStore, type Store } from './store';
import { makeTestDb } from './testDb';

const level = (db: Db, id: string) => stockOf(stockLevels(db.movements), id);
const product = (store: Store, id: string) => store.get().products.find((p) => p.id === id)!;

function sell(store: Store, productId: string, qty = 1) {
  let cart = emptyCart;
  for (let i = 0; i < qty; i++) cart = addProduct(cart, product(store, productId));
  const total = cart.lines[0].unitPrice * qty;
  return recordSale(store, { cart, payments: [cashPayment(total, total)!], employeeId: 'emp-caissier' });
}

let store: Store;
beforeEach(() => {
  store = createStore(makeTestDb());
});

test('impossible d’encaisser caisse fermée', () => {
  expect(() => sell(store, 'coca')).toThrow('Caisse fermée');
});

test('une vente numérote le ticket et décrémente le stock', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const r = sell(store, 'coca', 2);
  expect(r.sale.ticketNumber).toBe('C1-000001');
  expect(store.get().settings.nextTicketNumber).toBe(2);
  expect(level(store.get(), 'coca')).toBe(8);
  expect(store.get().sales).toHaveLength(1);
  expect(store.get().payments).toHaveLength(1);
});

test('deux ventes du même produit : stock correct', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  sell(store, 'coca');
  sell(store, 'coca');
  expect(level(store.get(), 'coca')).toBe(8);
  expect(store.get().sales.map((s) => s.ticketNumber)).toEqual(['C1-000001', 'C1-000002']);
});

test('vente d’un produit à stock 0 : autorisée, stock négatif, à commander', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  sell(store, 'riz');
  expect(level(store.get(), 'riz')).toBe(-1);
  expect(needsRestock(product(store, 'riz'), -1)).toBe(true);
});

test('annulation : statut et remise en stock', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  const r = sell(store, 'coca', 3);
  voidSale(store, { saleId: r.sale.id, reason: 'Erreur', employeeId: 'emp-gerante' });
  expect(store.get().sales[0]).toMatchObject({ status: 'voided', voidReason: 'Erreur', voidedById: 'emp-gerante' });
  expect(level(store.get(), 'coca')).toBe(10);
});

test('clôture : espèces attendues = fond + ventes espèces', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 10000 });
  sell(store, 'coca', 2);
  const cart = addProduct(emptyCart, product(store, 'riz'));
  recordSale(store, { cart, payments: [mobilePayment('wave', 900, 900, '')!], employeeId: 'emp-caissier' });
  const closed = closeCashSession(store, { employeeId: 'emp-caissier', countedCash: 10500 });
  expect(closed).toMatchObject({ expectedCash: 10800, countedCash: 10500 });
  expect(() => closeCashSession(store, { employeeId: 'emp-caissier', countedCash: 0 })).toThrow('Aucune caisse ouverte');
  expect(() => openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 })).not.toThrow();
  expect(() => openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 })).toThrow('Caisse déjà ouverte');
});

test('fiche produit : erreurs puis création avec codes nettoyés', () => {
  const bad = saveProduct(store, { ...emptyProductDraft('cat-boissons'), name: 'Fanta', salePrice: 400, barcodes: ['111'] }, null);
  expect(bad).toEqual({ ok: false, errors: { barcodes: 'Code 111 déjà utilisé par Coca-Cola 33 cl' } });
  const ok = saveProduct(store, { ...emptyProductDraft('cat-boissons'), name: ' Fanta ', salePrice: 400, barcodes: [' 333 ', '333'] }, null);
  expect(ok.ok).toBe(true);
  expect(store.get().products.find((p) => p.name === 'Fanta')?.barcodes).toEqual(['333']);
});

test('livraison : stock et prix d’achat mis à jour', () => {
  recordPurchase(store, { supplierId: 'sup-1', date: '2026-12-05', lines: [{ productId: 'riz', qty: 20, unitCost: 750 }], employeeId: 'emp-gerante' });
  expect(level(store.get(), 'riz')).toBe(20);
  expect(product(store, 'riz').costPrice).toBe(750);
  expect(store.get().purchases[0].total).toBe(15000);
});

test('ajustement et inventaire', () => {
  adjustStock(store, { productId: 'coca', qty: -2, reason: 'Casse', employeeId: 'emp-gerante' });
  expect(level(store.get(), 'coca')).toBe(8);
  saveInventoryDraft(store, { coca: 6, riz: 0 });
  expect(store.get().inventoryDraft).toEqual({ coca: 6, riz: 0 });
  expect(applyInventory(store, { employeeId: 'emp-gerante' })).toBe(1);
  expect(level(store.get(), 'coca')).toBe(6);
  expect(store.get().inventoryDraft).toBeNull();
});

test('inventaire : une vente faite après le comptage n’est pas annulée', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  saveInventoryDraft(store, { coca: 10 }, { coca: 10 });
  sell(store, 'coca', 2);
  expect(level(store.get(), 'coca')).toBe(8);
  expect(applyInventory(store, { employeeId: 'emp-gerante' })).toBe(0);
  expect(level(store.get(), 'coca')).toBe(8);
  expect(store.get().inventoryBase).toBeNull();
});

test('paniers en attente', () => {
  const cart = addProduct(emptyCart, product(store, 'coca'));
  expect(() => holdCart(store, emptyCart, '')).toThrow('Panier vide');
  const held = holdCart(store, cart, '');
  expect(held.label).toBe('Panier 1');
  expect(resumeHeldCart(store, held.id)).toEqual(cart);
  expect(store.get().heldCarts).toHaveLength(0);
});

test('employés : PIN obligatoire et au moins une gérante active', async () => {
  await expect(saveEmployee(store, { name: 'Awa', role: 'cashier', pin: '', active: true }, null)).rejects.toThrow('Le PIN doit contenir 4 chiffres');
  const awa = await saveEmployee(store, { name: 'Awa', role: 'cashier', pin: '5678', active: true }, null);
  expect(awa.pinHash).toHaveLength(64);
  await expect(saveEmployee(store, { name: 'Aïcha', role: 'manager', pin: '', active: false }, 'emp-gerante')).rejects.toThrow('Il faut au moins une gérante active');
});

test('les PIN de la base de test correspondent à SHA-256 de « id:pin »', async () => {
  expect(makeTestDb().employees.find((e) => e.id === 'emp-gerante')?.pinHash).toBe(await hashPin('emp-gerante', '1234'));
  expect(makeTestDb().employees.find((e) => e.id === 'emp-caissier')?.pinHash).toBe(await hashPin('emp-caissier', '0000'));
});

test('annulation d’une vente : seules ses lignes sont remises en stock', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  const first = sell(store, 'coca', 2);
  sell(store, 'coca', 3);
  voidSale(store, { saleId: first.sale.id, reason: 'Erreur', employeeId: 'emp-gerante' });
  expect(level(store.get(), 'coca')).toBe(7);
});

test('employés : une écriture concurrente pendant le hachage du PIN n’est pas perdue', async () => {
  const pending = saveEmployee(store, { name: 'Moussa', role: 'cashier', pin: '4321', active: true }, 'emp-caissier');
  store.update((d) => ({
    ...d,
    employees: [...d.employees, { id: 'emp-new', name: 'Awa', role: 'cashier', pinHash: 'y', active: true, createdAt: '2026-12-01T08:00:00.000Z' }],
  }));
  const saved = await pending;
  const employees = store.get().employees;
  expect(employees.find((e) => e.id === 'emp-new')?.name).toBe('Awa');
  expect(employees.find((e) => e.id === 'emp-caissier')?.pinHash).toBe(saved.pinHash);
  expect(employees).toHaveLength(3);
});

test('employés : la règle « une gérante active » vérifie l’état frais après l’attente', async () => {
  store.update((d) => ({
    ...d,
    employees: [...d.employees, { id: 'emp-g2', name: 'Fatou', role: 'manager', pinHash: 'x', active: true, createdAt: '2026-12-01T08:00:00.000Z' }],
  }));
  const pending = saveEmployee(store, { name: 'Aïcha', role: 'manager', pin: '1234', active: false }, 'emp-gerante');
  store.update((d) => ({
    ...d,
    employees: d.employees.map((e) => (e.id === 'emp-g2' ? { ...e, active: false } : e)),
  }));
  await expect(pending).rejects.toThrow('Il faut au moins une gérante active');
  expect(store.get().employees.find((e) => e.id === 'emp-gerante')?.active).toBe(true);
});

test('saveProduct enregistre formats et paquets', () => {
  const store = createStore(makeTestDb());
  const r = saveProduct(store, { ...emptyProductDraft('cat-boissons'), name: 'Eau AWA 1,5 L', salePrice: 400, groupName: 'Eau AWA', variantLabel: '1,5 L', packs: [{ id: 'k1', label: 'Pack de 6', size: 6, price: 2200, barcode: ' 999 ' }] }, null);
  expect(r.ok && r.product).toMatchObject({ groupName: 'Eau AWA', variantLabel: '1,5 L', unit: 'piece', packs: [{ barcode: '999' }] });
});

test("changer l'unité d'un produit qui a des mouvements est refusé", () => {
  const store = createStore(makeTestDb());
  const coca = store.get().products.find((p) => p.id === 'coca')!;
  const r = saveProduct(store, { ...draftFromProduct(coca), unit: 'kg' }, 'coca');
  expect(r.ok).toBe(false);
  expect(!r.ok && r.errors.unit).toBe('Impossible de passer au poids : ce produit a déjà du stock ou des ventes');
});

test('achat au poids : stock en grammes, total au kg', () => {
  const store = createStore(makeTestDb());
  saveProduct(store, { ...emptyProductDraft('cat-epicerie'), name: 'Oignons', salePrice: 600, costPrice: 450, unit: 'kg' }, null);
  const oig = store.get().products.find((p) => p.name === 'Oignons')!;
  const r = recordPurchase(store, { supplierId: 'sup-1', date: '2026-12-05', lines: [{ productId: oig.id, qty: 25_000, unitCost: 450 }], employeeId: 'emp-gerante' });
  expect(r.purchase.total).toBe(11_250);
  expect(stockOf(stockLevels(store.get().movements), oig.id)).toBe(25_000);
});

test('ajustement du prix de vente : prix mis à jour et historique', () => {
  adjustPrice(store, { productId: 'coca', field: 'sale', newPrice: 450, reason: 'Hausse fournisseur', employeeId: 'emp-gerante', now: '2026-12-07T10:00:00.000Z' });
  expect(product(store, 'coca').salePrice).toBe(450);
  expect(store.get().priceChanges).toEqual([
    expect.objectContaining({ productId: 'coca', field: 'sale', oldPrice: 400, newPrice: 450, reason: 'Hausse fournisseur', refId: null, employeeId: 'emp-gerante' }),
  ]);
});

test('ajustement du prix : erreur si invalide, rien n’est enregistré', () => {
  expect(() => adjustPrice(store, { productId: 'coca', field: 'sale', newPrice: 400, reason: 'Correction', employeeId: 'emp-gerante' })).toThrow('Le prix n’a pas changé');
  expect(store.get().priceChanges ?? []).toHaveLength(0);
});

test('une vente passée garde son coût et son prix après un ajustement', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  const r = sell(store, 'coca');
  adjustPrice(store, { productId: 'coca', field: 'cost', newPrice: 350, reason: 'Hausse fournisseur', employeeId: 'emp-gerante' });
  adjustPrice(store, { productId: 'coca', field: 'sale', newPrice: 450, reason: 'Hausse fournisseur', employeeId: 'emp-gerante' });
  const line = store.get().saleLines.find((l) => l.saleId === r.sale.id)!;
  expect([line.unitPrice, line.unitCost]).toEqual([400, 300]);
});

test('livraison à un nouveau prix : coût moyen pondéré, dernier prix fournisseur et historique', () => {
  const before = level(store.get(), 'coca');
  expect(before).toBeGreaterThan(0);
  recordPurchase(store, { supplierId: 'sup-1', date: '2026-12-07', lines: [{ productId: 'coca', qty: 24, unitCost: 350 }], employeeId: 'emp-gerante' });
  const expected = Math.round((before * 300 + 24 * 350) / (before + 24));
  expect(product(store, 'coca').costPrice).toBe(expected);
  expect(product(store, 'coca').lastSupplierCost).toBe(350);
  expect(store.get().priceChanges).toEqual([
    expect.objectContaining({ productId: 'coca', field: 'cost', oldPrice: 300, newPrice: expected, reason: 'Livraison — Grossiste Central', refId: store.get().purchases[0].id }),
  ]);
});

test('livraison au même coût : pas de ligne d’historique', () => {
  recordPurchase(store, { supplierId: 'sup-1', date: '2026-12-07', lines: [{ productId: 'coca', qty: 24, unitCost: 300 }], employeeId: 'emp-gerante' });
  expect(product(store, 'coca').costPrice).toBe(300);
  expect(store.get().priceChanges ?? []).toHaveLength(0);
});

test('enregistrer la fiche ne remplace pas des prix ajustés entre-temps', () => {
  const draft = draftFromProduct(product(store, 'coca'));
  adjustPrice(store, { productId: 'coca', field: 'sale', newPrice: 450, reason: 'Promotion', employeeId: 'emp-gerante' });
  saveProduct(store, { ...draft, name: 'Coca-Cola 33 cl canette' }, 'coca');
  expect(product(store, 'coca').salePrice).toBe(450);
  expect(product(store, 'coca').name).toBe('Coca-Cola 33 cl canette');
});
