import { screen, within } from '@testing-library/react';
import { makeTestDb } from '../../data/testDb';
import { stockLevels, stockOf } from '../../domain/stock';
import { renderApp } from '../../test/renderApp';

const t = '2026-01-01T00:00:00.000Z';
function dbWithOnions(stock = 0) {
  const db = makeTestDb();
  return {
    ...db,
    products: [
      ...db.products,
      { id: 'oig', name: 'Oignons', categoryId: 'cat-epicerie', salePrice: 600, costPrice: 450, alertThreshold: 5000, unit: 'kg' as const, favorite: false, photo: null, active: true, barcodes: ['700'], createdAt: t, updatedAt: t },
    ],
    movements: stock
      ? [...db.movements, { id: 'm-oig', productId: 'oig', qty: stock, type: 'adjustment' as const, refId: null, reason: null, employeeId: 'emp-gerante', createdAt: t }]
      : db.movements,
  };
}

test('liste et filtre « À commander »', async () => {
  const { user } = await renderApp({ as: 'manager', path: '/stock' });
  expect(screen.getByLabelText('Stock de Coca-Cola 33 cl')).toHaveTextContent('10');
  await user.click(screen.getByRole('checkbox', { name: 'À commander (1)' }));
  expect(screen.queryByLabelText('Stock de Coca-Cola 33 cl')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Stock de Riz parfumé 1 kg')).toHaveTextContent('0');
});

test('ajustement avec motif', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/stock' });
  await user.click(screen.getByRole('button', { name: 'Ajuster Coca-Cola 33 cl' }));
  const dialog = screen.getByRole('dialog', { name: 'Ajuster Coca-Cola 33 cl' });
  await user.click(within(dialog).getByRole('button', { name: '2' }));
  await user.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(screen.getByLabelText('Stock de Coca-Cola 33 cl')).toHaveTextContent('8');
  expect(store.get().movements.at(-1)).toMatchObject({ qty: -2, reason: 'Casse', type: 'adjustment' });
});

test('inventaire : brouillon puis validation', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/stock/inventaire' });
  const pad = () => screen.getByRole('complementary', { name: 'Comptage' });
  await user.click(screen.getByRole('button', { name: /Riz parfumé 1 kg/ }));
  await user.click(within(pad()).getByRole('button', { name: '3' }));
  await user.click(screen.getByRole('button', { name: 'Enregistrer le brouillon' }));
  expect(store.get().inventoryDraft).toEqual({ riz: 3 });
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(pad()).getByRole('button', { name: '7' }));
  await user.click(screen.getByRole('button', { name: 'Valider' }));
  await screen.findByRole('heading', { name: 'Stock' });
  const levels = stockLevels(store.get().movements);
  expect(stockOf(levels, 'coca')).toBe(7);
  expect(stockOf(levels, 'riz')).toBe(3);
  expect(store.get().inventoryDraft).toBeNull();
});

test('inventaire : les comptages sont conservés en quittant l’écran', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/stock/inventaire' });
  const pad = () => screen.getByRole('complementary', { name: 'Comptage' });
  await user.click(screen.getByRole('button', { name: /Riz parfumé 1 kg/ }));
  await user.click(within(pad()).getByRole('button', { name: '4' }));
  expect(store.get().inventoryDraft).toEqual({ riz: 4 });
  expect(store.get().inventoryBase).toEqual({ riz: 0 });
  await user.click(screen.getByRole('link', { name: '← Stock' }));
  await screen.findByRole('heading', { name: 'Stock' });
  await user.click(screen.getByRole('link', { name: /Inventaire/ }));
  expect(await screen.findByText('1 produit(s) compté(s)')).toBeInTheDocument();
});

test('inventaire : une vente entre comptage et validation reste décomptée', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/stock/inventaire' });
  const pad = () => screen.getByRole('complementary', { name: 'Comptage' });
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(pad()).getByRole('button', { name: '1' }));
  await user.click(within(pad()).getByRole('button', { name: '0' }));
  // vente de 2 après le comptage
  store.update((d) => ({
    ...d,
    movements: [...d.movements, { id: 'm-sale', productId: 'coca', qty: -2, type: 'sale', refId: null, reason: null, employeeId: 'emp-caissier', createdAt: 'T' }],
  }));
  await user.click(screen.getByRole('button', { name: 'Valider' }));
  await screen.findByRole('heading', { name: 'Stock' });
  expect(stockOf(stockLevels(store.get().movements), 'coca')).toBe(8);
});

test('produit au poids : stock en kg, seuil et ajustement décimal', async () => {
  const { user, store } = await renderApp({ db: dbWithOnions(2500), as: 'manager', path: '/stock' });
  const stock = screen.getByLabelText('Stock de Oignons');
  expect(stock).toHaveTextContent('2,5 kg');
  expect(stock.closest('.list-row')).toHaveTextContent('Seuil 5 kg');
  await user.click(screen.getByRole('button', { name: 'Ajuster Oignons' }));
  const dialog = screen.getByRole('dialog', { name: 'Ajuster Oignons' });
  await user.click(within(dialog).getByRole('button', { name: '0' }));
  await user.click(within(dialog).getByRole('button', { name: 'Virgule' }));
  await user.click(within(dialog).getByRole('button', { name: '5' }));
  expect(dialog).toHaveTextContent('2,5 kg → 2 kg');
  expect(within(dialog).getByLabelText('Quantité')).toHaveTextContent(/^0,5 kg$/);
  await user.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(store.get().movements.at(-1)).toMatchObject({ productId: 'oig', qty: -500, type: 'adjustment' });
  expect(screen.getByLabelText('Stock de Oignons')).toHaveTextContent('2 kg');
});

test('inventaire d’un produit au poids : saisie décimale en kg', async () => {
  const { user, store } = await renderApp({ db: dbWithOnions(2500), as: 'manager', path: '/stock/inventaire' });
  const pad = () => screen.getByRole('complementary', { name: 'Comptage' });
  await user.click(screen.getByRole('button', { name: /Oignons/ }));
  expect(screen.getByRole('button', { name: /Oignons/ })).toHaveTextContent('Système : 2,5 kg');
  await user.click(within(pad()).getByRole('button', { name: '1' }));
  await user.click(within(pad()).getByRole('button', { name: 'Virgule' }));
  await user.click(within(pad()).getByRole('button', { name: '2' }));
  expect(store.get().inventoryDraft).toEqual({ oig: 1200 });
  expect(screen.getByRole('button', { name: /Oignons/ })).toHaveTextContent('1,2 kg');
  await user.click(within(pad()).getByRole('button', { name: 'Plus un' }));
  expect(store.get().inventoryDraft).toEqual({ oig: 1300 });
});
