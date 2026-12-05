import { screen, within } from '@testing-library/react';
import { openCashSession } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

test('création d’un produit avec validation', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits' });
  expect(screen.getByRole('link', { name: /Coca-Cola 33 cl/ })).toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Nouveau produit' }));
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(screen.getByText('Nom obligatoire')).toBeInTheDocument();
  expect(screen.getByText('Catégorie obligatoire')).toBeInTheDocument();
  expect(screen.getByText('Prix de vente invalide')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'Nom' }), 'Fanta 33 cl');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Catégorie' }), 'Boissons');
  await user.type(screen.getByRole('textbox', { name: 'Prix de vente' }), '400');
  await user.type(screen.getByRole('textbox', { name: 'Prix d’achat' }), '300');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(await screen.findByRole('link', { name: /Fanta 33 cl/ })).toBeInTheDocument();
  expect(store.get().products.find((p) => p.name === 'Fanta 33 cl')).toMatchObject({ salePrice: 400, costPrice: 300 });
});

test('code pré-rempli depuis la caisse et code déjà utilisé', async () => {
  const { user } = await renderApp({ as: 'manager', path: '/produits/nouveau?code=111' });
  expect(screen.getByText('111')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'Nom' }), 'Fanta');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Catégorie' }), 'Boissons');
  await user.type(screen.getByRole('textbox', { name: 'Prix de vente' }), '400');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(screen.getByText('Code 111 déjà utilisé par Coca-Cola 33 cl')).toBeInTheDocument();
});

test('modifier un produit existant', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/coca' });
  const price = screen.getByRole('textbox', { name: 'Prix de vente' });
  await user.clear(price);
  await user.type(price, '450');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await screen.findByRole('heading', { name: 'Produits' });
  expect(store.get().products.find((p) => p.id === 'coca')?.salePrice).toBe(450);
});

test('le caissier n’a pas accès aux produits', async () => {
  await renderApp({ as: 'cashier', path: '/produits' });
  expect(screen.getByRole('heading', { name: 'Ouverture de caisse' })).toBeInTheDocument();
});

test('produit créé depuis un scan inconnu : retour à la caisse avec le produit au panier', async () => {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-gerante', openingFloat: 0 });
  const { user } = await renderApp({ db: s.get(), as: 'manager', path: '/produits/nouveau?code=777' });
  await user.type(screen.getByRole('textbox', { name: 'Nom' }), 'Fanta');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Catégorie' }), 'Boissons');
  await user.type(screen.getByRole('textbox', { name: 'Prix de vente' }), '400');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  const cart = await screen.findByRole('region', { name: 'Panier' });
  expect(within(cart).getByRole('button', { name: /Fanta/ })).toBeInTheDocument();
});
