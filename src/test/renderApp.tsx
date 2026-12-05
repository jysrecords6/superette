import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createStore } from '../data/store';
import { makeTestDb } from '../data/testDb';
import type { Db } from '../domain/types';

export async function renderApp(opts: { db?: Db; path?: string; as?: 'manager' | 'cashier' } = {}) {
  window.history.pushState({}, '', opts.path ?? '/');
  const store = createStore(opts.db ?? makeTestDb());
  const user = userEvent.setup();
  render(<App store={store} />);
  if (opts.as) {
    const manager = opts.as === 'manager';
    await user.click(screen.getByRole('button', { name: manager ? /Aïcha/ : /Moussa/ }));
    for (const digit of manager ? '1234' : '0000') {
      await user.click(screen.getByRole('button', { name: digit }));
    }
    await screen.findByRole('navigation', { name: 'Navigation principale' });
  }
  return { store, user };
}
