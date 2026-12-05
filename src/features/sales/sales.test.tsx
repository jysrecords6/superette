import { screen, within } from '@testing-library/react';
import { openCashSession, recordSale } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { addProduct, emptyCart } from '../../domain/cart';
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
