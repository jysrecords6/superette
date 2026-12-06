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

function dbWithVariants() {
  const db = makeTestDb();
  const t = '2026-12-01T08:00:00.000Z';
  const base = { categoryId: 'cat-boissons', costPrice: 100, alertThreshold: 5, favorite: true, photo: null, active: true, createdAt: t, updatedAt: t };
  db.products.push(
    { ...base, id: 'awa05', name: 'Eau AWA 50 cl', salePrice: 200, barcodes: ['501'], groupName: 'Eau AWA', variantLabel: '50 cl' },
    { ...base, id: 'awa15', name: 'Eau AWA 1,5 L', salePrice: 400, barcodes: ['515'], groupName: 'Eau AWA', variantLabel: '1,5 L' },
    { ...base, id: 'oig', name: 'Oignons', categoryId: 'cat-epicerie', salePrice: 600, costPrice: 450, barcodes: ['700'], unit: 'kg', alertThreshold: 5000 },
  );
  db.products[0] = { ...db.products[0], packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }] }; // coca
  const s = createStore(db);
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  return s.get();
}

test('une tuile par groupe ; choisir le format ajoute ce format', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  expect(within(products()).queryByRole('button', { name: /Eau AWA 50 cl/ })).toBeNull();
  await user.click(within(products()).getByRole('button', { name: /Eau AWA.*2 formats/ }));
  const d = screen.getByRole('dialog', { name: 'Choisir le format' });
  await user.click(within(d).getByRole('button', { name: /1,5 L/ }));
  expect(within(cart()).getByRole('button', { name: /Eau AWA 1,5 L/ })).toBeInTheDocument();
});

test('unité ou paquet ; le scan du code paquet ajoute le paquet', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  await user.click(within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  const d = screen.getByRole('dialog', { name: 'À l’unité ou en paquet ?' });
  await user.click(within(d).getByRole('button', { name: /Pack de 6/ }));
  expect(within(cart()).getByRole('button', { name: /Coca-Cola 33 cl \(Pack de 6\)/ })).toBeInTheDocument();
  await user.type(screen.getByRole('searchbox', { name: 'Rechercher un produit' }), '666{Enter}');
  expect(within(cart()).getByText('2×')).toBeInTheDocument();
  expect(within(cart()).getByRole('button', { name: 'Encaisser 4 400 F' })).toBeEnabled();
});

test('pesée : 0,750 kg × 600 F = 450 F ; Ajouter désactivé à 0', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  await user.click(screen.getByRole('tab', { name: 'Épicerie' }));
  await user.click(within(products()).getByRole('button', { name: /Oignons/ }));
  const d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  expect(within(d).getByRole('button', { name: 'Ajouter' })).toBeDisabled();
  for (const k of ['0', 'Virgule', '7', '5']) await user.click(within(d).getByRole('button', { name: k }));
  expect(within(d).getByText('0,75 kg × 600 F/kg = 450 F')).toBeInTheDocument();
  await user.click(within(d).getByRole('button', { name: 'Ajouter' }));
  expect(within(cart()).getByRole('button', { name: /Oignons — 0,75 kg/ })).toBeInTheDocument();
  expect(within(cart()).getByRole('button', { name: 'Encaisser 450 F' })).toBeEnabled();
});

test('toucher une ligne pesée rouvre le poids', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  await user.type(screen.getByRole('searchbox', { name: 'Rechercher un produit' }), '700{Enter}');
  let d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  for (const k of ['1']) await user.click(within(d).getByRole('button', { name: k }));
  await user.click(within(d).getByRole('button', { name: 'Ajouter' }));
  await user.click(within(cart()).getByRole('button', { name: /Oignons — 1 kg/ }));
  d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  await user.click(within(d).getByRole('button', { name: 'Effacer' }));
  await user.click(within(d).getByRole('button', { name: '2' }));
  await user.click(within(d).getByRole('button', { name: 'Valider' }));
  expect(within(cart()).getByRole('button', { name: /Oignons — 2 kg/ })).toBeInTheDocument();
  expect(within(cart()).queryByRole('button', { name: /Oignons — 1 kg/ })).toBeNull();
});

test('rouvrir une pesée : la première touche remplace le poids', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  await user.type(screen.getByRole('searchbox', { name: 'Rechercher un produit' }), '700{Enter}');
  let d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  for (const k of ['0', 'Virgule', '7', '5']) await user.click(within(d).getByRole('button', { name: k }));
  await user.click(within(d).getByRole('button', { name: 'Ajouter' }));
  await user.click(within(cart()).getByRole('button', { name: /Oignons — 0,75 kg/ }));
  d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  await user.click(within(d).getByRole('button', { name: '1' }));
  expect(within(d).getByLabelText('Poids')).toHaveTextContent(/^1 kg$/);
});
