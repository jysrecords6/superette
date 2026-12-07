import { screen, within } from '@testing-library/react';
import { openCashSession, recordSale } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { addPack, addProduct, addWeight, emptyCart } from '../../domain/cart';
import { cashPayment, mobilePayment } from '../../domain/payment';
import { stockLevels, stockOf } from '../../domain/stock';
import { renderApp } from '../../test/renderApp';

function dbWithTwoSales() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 0 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  const riz = s.get().products.find((p) => p.id === 'riz')!;
  recordSale(s, { cart: addProduct(emptyCart, coca), payments: [cashPayment(400, 400)!], employeeId: 'emp-caissier' });
  recordSale(s, { cart: addProduct(emptyCart, riz), payments: [mobilePayment('wave', 900, 900, 'TX9')!], employeeId: 'emp-gerante' });
  return s.get();
}

test('le caissier ne voit que ses ventes', async () => {
  await renderApp({ db: dbWithTwoSales(), as: 'cashier', path: '/ventes' });
  expect(screen.getByText('C1-000001')).toBeInTheDocument();
  expect(screen.queryByText('C1-000002')).not.toBeInTheDocument();
});

test('la gérante filtre par mode de paiement', async () => {
  const { user } = await renderApp({ db: dbWithTwoSales(), as: 'manager', path: '/ventes' });
  expect(screen.getByText('C1-000001')).toBeInTheDocument();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Paiement' }), 'Wave');
  expect(screen.queryByText('C1-000001')).not.toBeInTheDocument();
  expect(screen.getByText('C1-000002')).toBeInTheDocument();
});

test('annulation par la gérante : motif et remise en stock', async () => {
  const db = dbWithTwoSales();
  const { user, store } = await renderApp({ db, as: 'manager', path: `/ventes/${db.sales[0].id}` });
  await user.click(screen.getByRole('button', { name: 'Annuler la vente' }));
  const dialog = screen.getByRole('dialog', { name: 'Annuler la vente' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Motif' }), 'Erreur');
  await user.click(within(dialog).getByRole('button', { name: 'Confirmer l’annulation' }));
  expect(await screen.findByText('Annulée — Erreur (Aïcha)')).toBeInTheDocument();
  expect(stockOf(stockLevels(store.get().movements), 'coca')).toBe(10);
});

test('le caissier doit saisir le PIN de la gérante', async () => {
  const db = dbWithTwoSales();
  const { user, store } = await renderApp({ db, as: 'cashier', path: `/ventes/${db.sales[0].id}` });
  await user.click(screen.getByRole('button', { name: 'Annuler la vente' }));
  const dialog = screen.getByRole('dialog', { name: 'Annuler la vente' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Motif' }), 'Client parti');
  for (const d of '1111') await user.click(within(dialog).getByRole('button', { name: d }));
  await user.click(within(dialog).getByRole('button', { name: 'Confirmer l’annulation' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('PIN de la gérante incorrect');
  for (const d of '1234') await user.click(within(dialog).getByRole('button', { name: d }));
  await user.click(within(dialog).getByRole('button', { name: 'Confirmer l’annulation' }));
  await screen.findByText('Annulée — Client parti (Aïcha)');
  expect(store.get().sales[0].voidedById).toBe('emp-gerante');
});

test('détail : « le paquet » pour un paquet, « Pesée » pour un produit au poids', async () => {
  const t = '2026-01-01T00:00:00.000Z';
  const s = createStore(makeTestDb());
  s.update((d) => ({
    ...d,
    products: [
      ...d.products.map((p) => (p.id === 'coca' ? { ...p, packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }] } : p)),
      { id: 'oig', name: 'Oignons', categoryId: 'cat-epicerie', salePrice: 600, costPrice: 450, alertThreshold: 5000, unit: 'kg' as const, favorite: false, photo: null, active: true, barcodes: ['700'], createdAt: t, updatedAt: t },
    ],
  }));
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 0 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  const oig = s.get().products.find((p) => p.id === 'oig')!;
  recordSale(s, { cart: addWeight(addPack(emptyCart, coca, coca.packs![0]), oig, 750), payments: [cashPayment(2650, 2650)!], employeeId: 'emp-caissier' });
  const db = s.get();
  await renderApp({ db, as: 'manager', path: `/ventes/${db.sales[0].id}` });
  expect(screen.getByText('2 200 F le paquet')).toBeInTheDocument();
  expect(screen.getByText('Pesée')).toBeInTheDocument();
  expect(screen.queryByText(/l’unité/)).toBeNull();
});

test('ventes : logo Wave ou icône espèces sur le ticket et dans la liste', async () => {
  const db = dbWithTwoSales();
  const { user } = await renderApp({ db, as: 'manager', path: '/ventes' });
  const rows = screen.getAllByRole('link', { name: /C1-/ });
  expect(within(rows.find((r) => r.textContent!.includes('Wave'))!).getByRole('img', { name: 'Wave' })).toBeInTheDocument();
  expect(within(rows.find((r) => r.textContent!.includes('Espèces'))!).getByRole('img', { name: 'Espèces' })).toBeInTheDocument();
  await user.click(rows.find((r) => r.textContent!.includes('Wave'))!);
  expect(screen.getByRole('img', { name: 'Wave' }).style.backgroundImage).toContain('wave');
  expect(screen.getByRole('img', { name: 'Logo de la supérette' })).toBeInTheDocument();
});
