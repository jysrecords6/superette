import { screen, within } from '@testing-library/react';
import { renderApp } from '../../test/renderApp';

test('modifier les informations de la boutique', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/reglages' });
  const name = screen.getByRole('textbox', { name: 'Nom de la boutique' });
  await user.clear(name);
  await user.type(name, 'Chez Awa');
  await user.click(screen.getByRole('button', { name: 'Enregistrer la boutique' }));
  expect(store.get().settings.shopName).toBe('Chez Awa');
});

test('ajouter un employé : PIN de 4 chiffres obligatoire', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/reglages' });
  await user.click(screen.getByRole('button', { name: 'Ajouter un employé' }));
  const dialog = screen.getByRole('dialog', { name: 'Nouvel employé' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Nom' }), 'Awa');
  await user.type(within(dialog).getByLabelText('PIN (4 chiffres)'), '12');
  await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Le PIN doit contenir 4 chiffres');
  await user.type(within(dialog).getByLabelText('PIN (4 chiffres)'), '34');
  await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(await screen.findByText('Awa')).toBeInTheDocument();
  expect(store.get().employees.find((e) => e.name === 'Awa')?.role).toBe('cashier');
});

test('associer l’imprimante (simulation)', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/reglages' });
  expect(screen.getByText('Aucune imprimante associée')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Rechercher une imprimante' }));
  await user.click(screen.getByRole('button', { name: 'Connecter Imprimante démo 58 mm' }));
  expect(store.get().settings.printerName).toBe('Imprimante démo 58 mm');
  await user.click(screen.getByRole('button', { name: 'Imprimer un test' }));
  expect(screen.getByRole('dialog', { name: 'Ticket imprimé (aperçu)' })).toHaveTextContent('Test d’impression');
});
