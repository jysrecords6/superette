import { screen, within } from '@testing-library/react';
import { stockLevels, stockOf } from '../../domain/stock';
import { renderApp } from '../../test/renderApp';

test('enregistrer une livraison', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/achats/nouvelle' });
  await user.selectOptions(screen.getByRole('combobox', { name: 'Fournisseur' }), 'Grossiste Central');
  await user.type(screen.getByRole('searchbox', { name: 'Ajouter un produit' }), 'riz');
  await user.click(screen.getByRole('button', { name: /Riz parfumé 1 kg/ }));
  const qty = screen.getByRole('textbox', { name: 'Quantité Riz parfumé 1 kg' });
  await user.clear(qty);
  await user.type(qty, '20');
  const cost = screen.getByRole('textbox', { name: 'Prix d’achat Riz parfumé 1 kg' });
  expect(cost).toHaveValue('700');
  await user.clear(cost);
  await user.type(cost, '750');
  expect(screen.getByLabelText('Total de la livraison')).toHaveTextContent('15 000 F');
  await user.click(screen.getByRole('button', { name: 'Valider la livraison' }));
  expect(await screen.findByText('Grossiste Central')).toBeInTheDocument();
  expect(stockOf(stockLevels(store.get().movements), 'riz')).toBe(20);
  expect(store.get().products.find((p) => p.id === 'riz')?.costPrice).toBe(750);
});

test('quantité invalide refusée', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/achats/nouvelle' });
  await user.selectOptions(screen.getByRole('combobox', { name: 'Fournisseur' }), 'Grossiste Central');
  await user.type(screen.getByRole('searchbox', { name: 'Ajouter un produit' }), 'coca');
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  const qty = screen.getByRole('textbox', { name: 'Quantité Coca-Cola 33 cl' });
  await user.clear(qty);
  await user.type(qty, '0');
  await user.click(screen.getByRole('button', { name: 'Valider la livraison' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Quantité invalide');
  expect(store.get().purchases).toHaveLength(0);
});

test('ajouter un fournisseur', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/achats' });
  await user.click(screen.getByRole('tab', { name: 'Fournisseurs' }));
  await user.click(screen.getByRole('button', { name: 'Nouveau fournisseur' }));
  const dialog = screen.getByRole('dialog', { name: 'Nouveau fournisseur' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Nom' }), 'Fournisseur Test');
  await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(screen.getByText('Fournisseur Test')).toBeInTheDocument();
  expect(store.get().suppliers).toHaveLength(2);
});
