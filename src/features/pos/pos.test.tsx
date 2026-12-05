import { screen, within } from '@testing-library/react';
import { openCashSession } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

function dbWithOpenSession() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  return s.get();
}

const products = () => screen.getByRole('region', { name: 'Produits' });
const cart = () => screen.getByRole('region', { name: 'Panier' });

test('caisse fermée : ouverture avec fond de caisse', async () => {
  const { user, store } = await renderApp({ as: 'cashier', path: '/caisse' });
  expect(screen.getByRole('heading', { name: 'Ouverture de caisse' })).toBeInTheDocument();
  for (const k of ['1', '00', '00']) await user.click(screen.getByRole('button', { name: k }));
  await user.click(screen.getByRole('button', { name: 'Ouvrir la caisse' }));
  expect(products()).toBeInTheDocument();
  expect(store.get().cashSessions[0].openingFloat).toBe(10000);
});

test('toucher une tuile ajoute au panier ; toucher la ligne change la quantité', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  await user.click(within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  expect(within(cart()).getByText('2×')).toBeInTheDocument();
  expect(within(cart()).getByRole('button', { name: 'Encaisser 800 F' })).toBeEnabled();
  await user.click(within(cart()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  const dialog = screen.getByRole('dialog', { name: 'Coca-Cola 33 cl' });
  await user.click(within(dialog).getByRole('button', { name: 'Effacer' }));
  await user.click(within(dialog).getByRole('button', { name: '5' }));
  await user.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(within(cart()).getByText('5×')).toBeInTheDocument();
});

test('recherche par nom et douchette (code + Entrée)', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  const search = screen.getByRole('searchbox', { name: 'Rechercher un produit' });
  await user.type(search, 'riz');
  expect(within(products()).getByRole('button', { name: /Riz parfumé 1 kg/ })).toBeInTheDocument();
  expect(within(products()).queryByRole('button', { name: /Coca-Cola/ })).not.toBeInTheDocument();
  await user.clear(search);
  await user.type(search, '222{Enter}');
  expect(search).toHaveValue('');
  expect(within(cart()).getByRole('button', { name: /Riz parfumé 1 kg/ })).toBeInTheDocument();
});

test('scan simulé : produit connu ajouté, code inconnu signalé au caissier', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  await user.click(screen.getByRole('button', { name: 'Scanner' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Scanner (simulation)' })).getByRole('button', { name: /Riz parfumé/ }));
  expect(within(cart()).getByRole('button', { name: /Riz parfumé 1 kg/ })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Scanner' }));
  await user.click(screen.getByRole('button', { name: 'Simuler un code inconnu' }));
  expect(await screen.findByText('Produit inconnu (9999999999999)')).toBeInTheDocument();
});

test('vente libre et panier en attente', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  await user.click(within(products()).getByRole('button', { name: 'Vente libre' }));
  const dialog = screen.getByRole('dialog', { name: 'Vente libre' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Libellé' }), 'Sachet de glace');
  await user.click(within(dialog).getByRole('button', { name: '2' }));
  await user.click(within(dialog).getByRole('button', { name: '5' }));
  await user.click(within(dialog).getByRole('button', { name: '0' }));
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  expect(within(cart()).getByRole('button', { name: /Sachet de glace/ })).toBeInTheDocument();

  await user.click(within(products()).getByRole('button', { name: 'Mettre en attente' }));
  expect(within(cart()).getByText('Scannez ou touchez un produit')).toBeInTheDocument();
  await user.click(within(products()).getByRole('button', { name: 'Paniers en attente (1)' }));
  await user.click(screen.getByRole('button', { name: /^Panier 1/ }));
  expect(within(cart()).getByRole('button', { name: /Sachet de glace/ })).toBeInTheDocument();
});

test('boîte de quantité : la première touche remplace la valeur, les suivantes s’ajoutent', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  await user.click(within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(cart()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  const dialog = screen.getByRole('dialog', { name: 'Coca-Cola 33 cl' });
  expect(within(dialog).getByLabelText('Quantité')).toHaveTextContent('1');
  await user.click(within(dialog).getByRole('button', { name: '3' }));
  expect(within(dialog).getByLabelText('Quantité')).toHaveTextContent(/^3$/);
  await user.click(within(dialog).getByRole('button', { name: '2' }));
  expect(within(dialog).getByLabelText('Quantité')).toHaveTextContent(/^32$/);
});

test('code inconnu + Entrée dans la recherche : signalé et champ vidé', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  const search = screen.getByRole('searchbox', { name: 'Rechercher un produit' });
  await user.type(search, '9999999999999{Enter}');
  expect(await screen.findByText('Produit inconnu (9999999999999)')).toBeInTheDocument();
  expect(search).toHaveValue('');
});

test('douchette après un toucher sur une tuile : pas de ligne en trop, code inconnu signalé', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  const tile = within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ });
  await user.click(tile);
  expect(tile).not.toHaveFocus();
  await user.keyboard('9999999999999{Enter}');
  expect(await screen.findByText('Produit inconnu (9999999999999)')).toBeInTheDocument();
  expect(within(cart()).getByText('1×')).toBeInTheDocument();
  expect(within(cart()).getAllByRole('button', { name: /×|l’unité/ })).toHaveLength(1);
});

test('douchette hors champ : code connu ajouté au panier', async () => {
  const db = dbWithOpenSession();
  db.products = db.products.map((p) => (p.id === 'riz' ? { ...p, barcodes: ['6001234567'] } : p));
  const { user } = await renderApp({ db, as: 'cashier', path: '/caisse' });
  await user.keyboard('6001234567{Enter}');
  expect(within(cart()).getByRole('button', { name: /Riz parfumé 1 kg/ })).toBeInTheDocument();
});
