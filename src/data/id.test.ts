import { newId } from './id';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => vi.unstubAllGlobals());

test('newId sans randomUUID (contexte non sécurisé) : repli getRandomValues', () => {
  vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array) => a.fill(7) });
  expect(newId()).toMatch(UUID);
});

test('newId sans crypto : repli Math.random, ids distincts', () => {
  vi.stubGlobal('crypto', undefined);
  const a = newId();
  expect(a).toMatch(UUID);
  expect(newId()).not.toBe(a);
});

test('newId utilise randomUUID quand il existe', () => {
  expect(newId()).toMatch(/^[0-9a-f-]{36}$/);
});
