import { CATALOG } from './seed';
import { demoProductImage } from './productArt';

test('chaque produit de démonstration a une illustration SVG', () => {
  const names = CATALOG.flatMap((c) => c.items.map(([n]) => n));
  const missing = names.filter((n) => demoProductImage(n) === null);
  expect(missing).toEqual([]);
  expect(demoProductImage('Coca-Cola 33 cl')).toMatch(/^data:image\/svg\+xml/);
  expect(demoProductImage('Produit inconnu')).toBeNull();
});
