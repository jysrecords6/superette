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

test('modifier un produit existant (les prix ne changent que par « Ajuster »)', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/coca' });
  const name = screen.getByRole('textbox', { name: 'Nom' });
  await user.clear(name);
  await user.type(name, 'Coca-Cola canette 33 cl');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await screen.findByRole('heading', { name: 'Produits' });
  expect(store.get().products.find((p) => p.id === 'coca')).toMatchObject({ name: 'Coca-Cola canette 33 cl', salePrice: 400 });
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

test('ajouter un format depuis une fiche du groupe', async () => {
  const db = makeTestDb();
  db.products[0] = { ...db.products[0], groupName: 'Coca-Cola', variantLabel: '33 cl' };
  const { user, store } = await renderApp({ db, as: 'manager', path: '/produits/coca' });
  await user.click(screen.getByRole('button', { name: 'Ajouter un format' }));
  expect(screen.getByLabelText('Nom du groupe')).toHaveValue('Coca-Cola');
  await user.clear(screen.getByLabelText('Nom'));
  await user.type(screen.getByLabelText('Nom'), 'Coca-Cola 1,5 L');
  await user.type(screen.getByLabelText('Format'), '1,5 L');
  await user.type(screen.getByLabelText('Prix de vente'), '1000');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(store.get().products.find((p) => p.name === 'Coca-Cola 1,5 L')).toMatchObject({ groupName: 'Coca-Cola', variantLabel: '1,5 L', categoryId: 'cat-boissons' });
});

test('ajouter un paquet', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/coca' });
  await user.click(screen.getByRole('button', { name: 'Ajouter un paquet' }));
  await user.type(screen.getByLabelText('Libellé du paquet 1'), 'Pack de 6');
  await user.type(screen.getByLabelText('Unités du paquet 1'), '6');
  await user.type(screen.getByLabelText('Prix du paquet 1'), '2200');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(store.get().products.find((p) => p.id === 'coca')!.packs).toEqual([expect.objectContaining({ label: 'Pack de 6', size: 6, price: 2200, barcode: null })]);
});

test('vendu au poids : seuil en kg', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/nouveau' });
  await user.type(screen.getByLabelText('Nom'), 'Oignons');
  await user.selectOptions(screen.getByLabelText('Catégorie'), 'cat-epicerie');
  await user.click(screen.getByLabelText('Vendu au poids (prix au kg)'));
  await user.type(screen.getByLabelText('Prix de vente (par kg)'), '600');
  await user.clear(screen.getByLabelText('Seuil d’alerte (kg)'));
  await user.type(screen.getByLabelText('Seuil d’alerte (kg)'), '2,5');
  expect(screen.queryByRole('button', { name: 'Ajouter un paquet' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(store.get().products.find((p) => p.name === 'Oignons')).toMatchObject({ unit: 'kg', salePrice: 600, alertThreshold: 2500 });
});

test('passage au poids refusé si le produit a déjà du stock', async () => {
  const { user } = await renderApp({ as: 'manager', path: '/produits/coca' });
  await user.click(screen.getByLabelText('Vendu au poids (prix au kg)'));
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(screen.getByText('Impossible de passer au poids : ce produit a déjà du stock ou des ventes')).toBeInTheDocument();
});

test('liste : produit au poids avec stock en kg et prix au kg', async () => {
  const t = '2026-01-01T00:00:00.000Z';
  const db = makeTestDb();
  db.products.push({ id: 'oig', name: 'Oignons', categoryId: 'cat-epicerie', salePrice: 600, costPrice: 450, alertThreshold: 5000, unit: 'kg', favorite: false, photo: null, active: true, barcodes: ['700'], createdAt: t, updatedAt: t });
  db.movements.push({ id: 'm-oig', productId: 'oig', qty: 23500, type: 'adjustment', refId: null, reason: null, employeeId: 'emp-gerante', createdAt: t });
  await renderApp({ db, as: 'manager', path: '/produits' });
  const row = screen.getByRole('link', { name: /Oignons/ });
  expect(row).toHaveTextContent('Stock 23,5 kg');
  expect(row).toHaveTextContent('600 F/kg');
});

test('fiche existante : ajuster le prix d’achat avec motif, historique affiché', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/coca' });
  expect(screen.queryByRole('textbox', { name: 'Prix d’achat' })).toBeNull();
  const cost = screen.getByRole('group', { name: 'Prix d’achat' });
  expect(cost).toHaveTextContent('300 F');
  await user.click(within(cost).getByRole('button', { name: 'Ajuster' }));
  const dialog = screen.getByRole('dialog', { name: 'Ajuster le prix d’achat' });
  await user.click(within(dialog).getByRole('button', { name: 'Effacer' }));
  await user.click(within(dialog).getByRole('button', { name: 'Effacer' }));
  await user.click(within(dialog).getByRole('button', { name: 'Effacer' }));
  for (const k of ['3', '5', '0']) await user.click(within(dialog).getByRole('button', { name: k }));
  expect(dialog).toHaveTextContent('300 F → 350 F (+50 F)');
  await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Motif' }), 'Hausse fournisseur');
  await user.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(store.get().products.find((p) => p.id === 'coca')!.costPrice).toBe(350);
  expect(within(screen.getByRole('group', { name: 'Prix d’achat' })).getByText('350 F')).toBeInTheDocument();
  const history = screen.getByRole('region', { name: 'Historique des prix' });
  expect(history).toHaveTextContent('Prix d’achat');
  expect(history).toHaveTextContent('300 F → 350 F');
  expect(history).toHaveTextContent('Hausse fournisseur');
  expect(history).toHaveTextContent('Aïcha');
});

test('fiche existante : ajuster le prix de vente, même prix refusé', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/coca' });
  await user.click(within(screen.getByRole('group', { name: 'Prix de vente' })).getByRole('button', { name: 'Ajuster' }));
  const dialog = screen.getByRole('dialog', { name: 'Ajuster le prix de vente' });
  expect(within(dialog).getByRole('button', { name: 'Valider' })).toBeDisabled();
  await user.click(within(dialog).getByRole('button', { name: 'Effacer' }));
  await user.click(within(dialog).getByRole('button', { name: 'Effacer' }));
  for (const k of ['5', '0']) await user.click(within(dialog).getByRole('button', { name: k }));
  expect(within(dialog).getByRole('button', { name: 'Valider' })).toBeDisabled(); // motif obligatoire
  await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Motif' }), 'Promotion');
  await user.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(store.get().products.find((p) => p.id === 'coca')!.salePrice).toBe(450);
});
