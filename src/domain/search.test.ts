import { findByBarcode, matchesProduct, normalize } from './search';
import type { Product } from './types';

const p = (over: Partial<Product>): Product => ({
  id: 'p1', name: 'Café soluble 50 g', categoryId: 'c1', salePrice: 1500, costPrice: 1200,
  alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: ['6100000000017'],
  createdAt: '', updatedAt: '', ...over,
});

test('normalize retire accents et majuscules', () => {
  expect(normalize('  Café SOLUBLE ')).toBe('cafe soluble');
});

test('recherche par mots, sans accents, dans le désordre', () => {
  expect(matchesProduct(p({}), 'cafe')).toBe(true);
  expect(matchesProduct(p({}), 'soluble caf')).toBe(true);
  expect(matchesProduct(p({}), 'thé')).toBe(false);
  expect(matchesProduct(p({}), '')).toBe(true);
});

test('recherche par début de code-barres', () => {
  expect(matchesProduct(p({}), '610000')).toBe(true);
});

test('findByBarcode ignore les produits archivés', () => {
  const products = [p({ id: 'a', active: false }), p({ id: 'b', barcodes: ['999'] })];
  expect(findByBarcode(products, '6100000000017')).toBeNull();
  expect(findByBarcode(products, ' 999 ')?.id).toBe('b');
});
