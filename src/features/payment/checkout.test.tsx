import { screen, within } from '@testing-library/react';
import { openCashSession } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

test('parcours complet : tuiles → espèces → vente terminée', async () => {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 0 });
  const { user, store } = await renderApp({ db: s.get(), as: 'cashier', path: '/caisse' });
  const products = screen.getByRole('region', { name: 'Produits' });
  await user.click(within(products).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(products).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(screen.getAllByRole('button', { name: 'Encaisser 800 F' })[0]);
  await user.click(screen.getByRole('button', { name: '1 000 F' }));
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  const done = screen.getByRole('dialog', { name: 'Vente terminée' });
  expect(done).toHaveTextContent('C1-000001');
  expect(done).toHaveTextContent('200 F');
  expect(store.get().sales).toHaveLength(1);
  await user.click(within(done).getByRole('button', { name: 'Nouvelle vente' }));
  expect(within(screen.getByRole('region', { name: 'Panier' })).getByText('Scannez ou touchez un produit')).toBeInTheDocument();
});

test('double appui sur « Terminer la vente » : une seule vente enregistrée', async () => {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 0 });
  const next = s.get().settings.nextTicketNumber;
  const { user, store } = await renderApp({ db: s.get(), as: 'cashier', path: '/caisse' });
  await user.click(within(screen.getByRole('region', { name: 'Produits' })).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(screen.getAllByRole('button', { name: /^Encaisser/ })[0]);
  await user.click(screen.getByRole('button', { name: '1 000 F' }));
  await user.dblClick(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(store.get().sales).toHaveLength(1);
  expect(store.get().settings.nextTicketNumber).toBe(next + 1);
});

async function sellOneCoca(autoPrint: boolean) {
  const db = makeTestDb();
  db.settings.autoPrint = autoPrint;
  db.settings.printerName = 'Imprimante démo 58 mm';
  const s = createStore(db);
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 0 });
  const r = await renderApp({ db: s.get(), as: 'cashier', path: '/caisse' });
  await r.user.click(within(screen.getByRole('region', { name: 'Produits' })).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await r.user.click(screen.getAllByRole('button', { name: /^Encaisser/ })[0]);
  await r.user.click(screen.getByRole('button', { name: '1 000 F' }));
  await r.user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  return r;
}

test('facture : pas d’impression automatique par défaut, bouton « Imprimer la facture »', async () => {
  const { user } = await sellOneCoca(false);
  expect(screen.queryByRole('dialog', { name: 'Ticket imprimé (aperçu)' })).not.toBeInTheDocument();
  await user.click(within(screen.getByRole('dialog', { name: 'Vente terminée' })).getByRole('button', { name: 'Imprimer la facture' }));
  expect(await screen.findByRole('dialog', { name: 'Ticket imprimé (aperçu)' })).toHaveTextContent('Coca-Cola 33 cl');
});

test('facture : impression automatique si activée dans les réglages', async () => {
  await sellOneCoca(true);
  expect(await screen.findByRole('dialog', { name: 'Ticket imprimé (aperçu)' })).toBeInTheDocument();
});
