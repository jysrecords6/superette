import { screen } from '@testing-library/react';
import { closeCashSession, openCashSession } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

test('menu : Ouverture / Fermeture ouvre la caisse avec le montant du tiroir', async () => {
  const { user, store } = await renderApp({ as: 'cashier', path: '/caisse/session' });
  expect(screen.getByRole('heading', { name: 'Ouverture de caisse' })).toBeInTheDocument();
  for (const k of ['2', '5', '00', '0']) await user.click(screen.getByRole('button', { name: k }));
  expect(screen.getByLabelText('Fond de caisse')).toHaveTextContent('25 000 F');
  await user.click(screen.getByRole('button', { name: 'Ouvrir la caisse' }));
  expect(store.get().cashSessions[0].openingFloat).toBe(25000);
  expect(screen.getByRole('region', { name: 'Produits' })).toBeInTheDocument();
});

test('reprendre le fond de caisse de la dernière ouverture', async () => {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000, now: '2026-12-04T08:00:00.000Z' });
  closeCashSession(s, { employeeId: 'emp-caissier', countedCash: 12500, now: '2026-12-04T21:00:00.000Z' });
  const { user } = await renderApp({ db: s.get(), as: 'cashier', path: '/caisse/session' });
  await user.click(screen.getByRole('button', { name: /Même fond que la dernière fois/ }));
  expect(screen.getByLabelText('Fond de caisse')).toHaveTextContent('10 000 F');
  expect(screen.getByRole('heading', { name: 'Derniers jours' })).toBeInTheDocument();
});

test('caisse ouverte : résumé et bouton Fermer la caisse', async () => {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const { user } = await renderApp({ db: s.get(), as: 'cashier', path: '/caisse/session' });
  expect(screen.getByRole('heading', { name: 'Caisse ouverte' })).toBeInTheDocument();
  expect(screen.getByText('Fond de caisse (ouverture)').parentElement).toHaveTextContent('10 000 F');
  expect(screen.queryByRole('alert')).toBeNull();
  await user.click(screen.getByRole('link', { name: 'Fermer la caisse' }));
  expect(screen.getByRole('heading', { name: 'Fermeture de caisse' })).toBeInTheDocument();
});

test('caisse restée ouverte depuis hier : avertissement', async () => {
  const s = createStore(makeTestDb());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000, now: yesterday.toISOString() });
  await renderApp({ db: s.get(), as: 'cashier', path: '/caisse/session' });
  expect(screen.getByRole('alert')).toHaveTextContent('pas été fermée hier');
});
