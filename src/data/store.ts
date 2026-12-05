import type { Db } from '../domain/types';

export const STORAGE_KEY = 'superette-demo-v1';

type Listener = () => void;

export interface Store {
  get(): Db;
  update(fn: (db: Db) => Db): void;
  subscribe(listener: Listener): () => void;
}

export function createStore(initial: Db, persistKey: string | null = null): Store {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    get: () => state,
    update(fn) {
      state = fn(state);
      if (persistKey) {
        try {
          localStorage.setItem(persistKey, JSON.stringify(state));
        } catch {
          // Stockage plein ou indisponible : on continue en mémoire.
        }
      }
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function loadPersisted(key: string): Db | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const db = JSON.parse(raw) as Db;
    return db.version === 1 ? db : null;
  } catch {
    return null;
  }
}
