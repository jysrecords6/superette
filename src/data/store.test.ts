import { createStore, loadPersisted } from './store';
import { makeTestDb } from './testDb';

test('update notifie les abonnés et persiste', () => {
  const store = createStore(makeTestDb(), 'cle-test');
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  store.update((db) => ({ ...db, settings: { ...db.settings, shopName: 'Nouveau nom' } }));
  expect(listener).toHaveBeenCalledTimes(1);
  expect(loadPersisted('cle-test')?.settings.shopName).toBe('Nouveau nom');
  unsubscribe();
  store.update((db) => db);
  expect(listener).toHaveBeenCalledTimes(1);
});

test('stockage plein ou indisponible : l’application continue en mémoire', () => {
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });
  const store = createStore(makeTestDb(), 'cle-test');
  expect(() => store.update((db) => ({ ...db, settings: { ...db.settings, shopName: 'X' } }))).not.toThrow();
  expect(store.get().settings.shopName).toBe('X');
  spy.mockRestore();
});

test('loadPersisted ignore une sauvegarde absente, illisible ou d’une autre version', () => {
  expect(loadPersisted('absente')).toBeNull();
  localStorage.setItem('illisible', '{pas du json');
  expect(loadPersisted('illisible')).toBeNull();
  localStorage.setItem('ancienne', JSON.stringify({ version: 0 }));
  expect(loadPersisted('ancienne')).toBeNull();
});
