import { screen, within } from '@testing-library/react';
import { renderApp } from './test/renderApp';

test('écran de verrouillage : choix de la personne puis PIN', async () => {
  const { user } = await renderApp();
  expect(screen.getByRole('heading', { name: 'Supérette Test' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Moussa/ }));
  for (const d of '1111') await user.click(screen.getByRole('button', { name: d }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Code incorrect');
  for (const d of '0000') await user.click(screen.getByRole('button', { name: d }));
  const nav = await screen.findByRole('navigation', { name: 'Navigation principale' });
  expect(within(nav).getByRole('link', { name: 'Caisse' })).toBeInTheDocument();
  expect(within(nav).getByRole('link', { name: 'Ventes' })).toBeInTheDocument();
  expect(within(nav).queryByRole('link', { name: 'Rapports' })).not.toBeInTheDocument();
});

test('la gérante voit tous les menus', async () => {
  await renderApp({ as: 'manager' });
  const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
  for (const label of ['Caisse', 'Ventes', 'Produits', 'Stock', 'Achats', 'Rapports', 'Réglages']) {
    expect(within(nav).getByRole('link', { name: label })).toBeInTheDocument();
  }
});

test('verrouiller revient à l’écran de PIN', async () => {
  const { user } = await renderApp({ as: 'cashier' });
  await user.click(screen.getAllByRole('button', { name: /Verrouiller/ })[0]);
  expect(screen.getByText('Qui êtes-vous ?')).toBeInTheDocument();
});

test('Plus n’affiche que les écrans autorisés', async () => {
  await renderApp({ as: 'cashier', path: '/plus' });
  expect(screen.getByRole('heading', { name: 'Plus' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Réglages' })).not.toBeInTheDocument();
});

test('écran de verrouillage : rappel des codes de démonstration', async () => {
  await renderApp();
  expect(screen.getByText('Démo : Aïcha 1234 · Moussa 0000')).toBeInTheDocument();
});

test('PIN sans crypto.subtle (HTTP) : message explicite et points remis à zéro', async () => {
  const spy = vi.spyOn(crypto.subtle, 'digest').mockRejectedValue(new Error('indisponible'));
  const { user } = await renderApp();
  await user.click(screen.getByRole('button', { name: /Moussa/ }));
  for (const d of '0000') await user.click(screen.getByRole('button', { name: d }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Connexion impossible : ouvrez l’application en HTTPS');
  expect(screen.getByLabelText('0 chiffres saisis')).toBeInTheDocument();
  spy.mockRestore();
});
