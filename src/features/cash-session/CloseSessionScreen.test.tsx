import { screen } from '@testing-library/react';
import { addProduct, emptyCart } from '../../domain/cart';
import { cashPayment } from '../../domain/payment';
import { openCashSession, recordSale } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

function dbWithSales() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  recordSale(s, { cart: addProduct(emptyCart, coca), payments: [cashPayment(400, 500)!], employeeId: 'emp-caissier' });
  return s.get();
}

test('clôture : espèces attendues, saisie du comptage, écart', async () => {
  const { user, store } = await renderApp({ db: dbWithSales(), as: 'cashier', path: '/caisse/cloture' });
  expect(screen.getByText('Espèces attendues').parentElement).toHaveTextContent('10 400 F');
  for (const k of ['1', '0', '00', '0']) await user.click(screen.getByRole('button', { name: k }));
  expect(screen.getByLabelText('Espèces comptées')).toHaveTextContent('10 000 F');
  await user.click(screen.getByRole('button', { name: 'Clôturer la caisse' }));
  expect(screen.getByRole('heading', { name: 'Caisse clôturée' })).toBeInTheDocument();
  expect(screen.getByText('Écart').parentElement).toHaveTextContent('-400 F');
  expect(store.get().cashSessions[0]).toMatchObject({ countedCash: 10000, expectedCash: 10400 });
});

test('aucune caisse ouverte', async () => {
  await renderApp({ as: 'cashier', path: '/caisse/cloture' });
  expect(screen.getByText('Aucune caisse ouverte.')).toBeInTheDocument();
});
