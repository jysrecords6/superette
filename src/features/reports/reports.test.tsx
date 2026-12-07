import { fireEvent, screen } from '@testing-library/react';
import { closeCashSession, openCashSession, recordSale } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { addPack, addProduct, addWeight, emptyCart } from '../../domain/cart';
import { cashPayment, mobilePayment } from '../../domain/payment';
import { renderApp } from '../../test/renderApp';

function storeWithSales() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  const riz = s.get().products.find((p) => p.id === 'riz')!;
  recordSale(s, { cart: addProduct(addProduct(emptyCart, coca), coca), payments: [cashPayment(800, 1000)!], employeeId: 'emp-caissier' });
  recordSale(s, { cart: addProduct(emptyCart, riz), payments: [mobilePayment('wave', 900, 900, '')!], employeeId: 'emp-caissier' });
  return s;
}

// « Ventes » et « Chiffre d’affaires » apparaissent aussi dans le menu, les titres et le tableau : on garde l'élément situé dans une tuile.
const kpi = (label: string) =>
  screen.getAllByText(label).map((e) => e.closest('.kpi')).find((e): e is HTMLElement => e instanceof HTMLElement)!;

test('chiffres clés du jour, répartition et top produits', async () => {
  await renderApp({ db: storeWithSales().get(), as: 'manager', path: '/rapports' });
  expect(kpi('Chiffre d’affaires')).toHaveTextContent('1 700 F');
  expect(kpi('Ventes')).toHaveTextContent('2');
  expect(kpi('Panier moyen')).toHaveTextContent('850 F');
  expect(kpi('Marge brute')).toHaveTextContent('400 F');
  expect(screen.getByRole('region', { name: 'Par mode de paiement' })).toHaveTextContent('Espèces');
  expect(screen.getByRole('region', { name: 'Par mode de paiement' })).toHaveTextContent('Wave');
  const top = screen.getAllByRole('row');
  expect(top[1]).toHaveTextContent('Riz parfumé 1 kg');
  expect(top[2]).toHaveTextContent('Coca-Cola 33 cl');
});

test('tiroir-caisse en cours', async () => {
  const { user } = await renderApp({ db: storeWithSales().get(), as: 'manager', path: '/rapports' });
  await user.click(screen.getByRole('button', { name: 'Tiroir-caisse' }));
  expect(screen.getByText('Espèces attendues').parentElement).toHaveTextContent('10 800 F');
});

test('historique des clôtures avec écart', async () => {
  const s = storeWithSales();
  closeCashSession(s, { employeeId: 'emp-gerante', countedCash: 10300 });
  const { user } = await renderApp({ db: s.get(), as: 'manager', path: '/rapports' });
  await user.click(screen.getByRole('button', { name: 'Clôtures' }));
  expect(screen.getByText('Écart -500 F')).toBeInTheDocument();
});

test('le caissier n’a pas accès aux rapports', async () => {
  await renderApp({ db: storeWithSales().get(), as: 'cashier', path: '/rapports' });
  expect(screen.queryByRole('heading', { name: 'Rapports' })).not.toBeInTheDocument();
});

test('meilleures ventes : quantité au poids en kg', async () => {
  const s = createStore(makeTestDb());
  const t = '2026-01-01T00:00:00.000Z';
  s.update((d) => ({
    ...d,
    products: [...d.products, { id: 'oig', name: 'Oignons', categoryId: 'cat-epicerie', salePrice: 600, costPrice: 450, alertThreshold: 5000, unit: 'kg', favorite: false, photo: null, active: true, barcodes: ['700'], createdAt: t, updatedAt: t }],
  }));
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const oig = s.get().products.find((p) => p.id === 'oig')!;
  recordSale(s, { cart: addWeight(emptyCart, oig, 750), payments: [cashPayment(450, 500)!], employeeId: 'emp-caissier' });
  await renderApp({ db: s.get(), as: 'manager', path: '/rapports' });
  const row = screen.getAllByRole('row').find((r) => r.textContent?.includes('Oignons'))!;
  expect(row.querySelector('td.num')).toHaveTextContent(/^0,75 kg$/);
});

test('meilleures ventes : une ligne paquet est nommée par le produit', async () => {
  const s = createStore(makeTestDb());
  s.update((d) => ({
    ...d,
    products: d.products.map((p) => (p.id === 'coca' ? { ...p, packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }] } : p)),
  }));
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  recordSale(s, { cart: addPack(emptyCart, coca, coca.packs![0]), payments: [cashPayment(2200, 2200)!], employeeId: 'emp-caissier' });
  await renderApp({ db: s.get(), as: 'manager', path: '/rapports' });
  const row = screen.getAllByRole('row').find((r) => r.textContent?.includes('Coca-Cola'))!;
  expect(row.querySelector('td')).toHaveTextContent(/^Coca-Cola 33 cl$/);
  expect(row.querySelector('td.num')).toHaveTextContent(/^6$/);
});

test('période personnalisée : choix des dates, erreur si la fin est avant le début', async () => {
  const { user } = await renderApp({ db: storeWithSales().get(), as: 'manager', path: '/rapports' });
  await user.click(screen.getByRole('tab', { name: 'Dates' }));
  const today = new Date();
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const [from, to] = screen.getAllByDisplayValue(/\d{4}-\d{2}-\d{2}/) as HTMLInputElement[];
  expect(to.value).toBe(key(today));
  expect(kpi('Chiffre d’affaires')).toHaveTextContent('1 700 F');

  // Seulement hier : aucune vente.
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  fireEvent.change(to, { target: { value: key(yesterday) } });
  expect(kpi('Chiffre d’affaires')).toHaveTextContent('0 F');

  // Fin avant le début : message, pas de chiffres.
  fireEvent.change(from, { target: { value: key(today) } });
  expect(screen.getByRole('alert')).toHaveTextContent('La date de fin doit être après la date de début');
  expect(screen.queryByRole('region', { name: 'Évolution' })).not.toBeInTheDocument();
});
