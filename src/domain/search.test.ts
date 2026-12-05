import { findByBarcode, findCode, matchesProduct, normalize } from './search';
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

test('findCode : produit ou paquet', () => {
  const ps = [p({ id: 'coca', barcodes: ['111'], packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }] })];
  expect(findCode(ps, '111')).toEqual({ product: ps[0], pack: null });
  expect(findCode(ps, '666')?.pack?.id).toBe('p6');
  expect(findCode(ps, '999')).toBeNull();
});

test('la recherche trouve un format par groupe ou libellé de format', () => {
  const q = p({ name: 'Eau AWA 1,5 L', groupName: 'Eau AWA', variantLabel: '1,5 L' });
  expect(matchesProduct(q, 'awa')).toBe(true);
  expect(matchesProduct(q, '1,5')).toBe(true);
});
