import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { stockLevels } from '../domain/stock';
import type { Db, Id } from '../domain/types';
import type { Store } from './store';

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ store, children }: { store: Store; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('StoreProvider manquant');
  return store;
}

export function useDb(): Db {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.get);
}

export function useStockLevels(): Map<Id, number> {
  const db = useDb();
  return useMemo(() => stockLevels(db.movements), [db.movements]);
}
