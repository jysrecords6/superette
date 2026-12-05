import { buildTiles } from './tiles';
import type { Product } from './types';

const base = { categoryId: 'c', costPrice: 0, alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: [], createdAt: '', updatedAt: '' };
const p = (id: string, salePrice: number, groupName: string | null = null, favorite = false): Product => ({ ...base, id, name: id, salePrice, groupName, variantLabel: groupName ? id : null, favorite });

test('regroupe par groupName, formats triés par prix, groupe à un seul format = tuile produit', () => {
  const a15 = p('awa15', 400, 'Eau AWA'), a30 = p('awa30', 150, 'Eau AWA', true), coca = p('coca', 400), solo = p('solo', 100, 'Seul');
  const pool = [a15, coca, a30, solo];
  const tiles = buildTiles([a15, coca, a30, solo], pool);
  expect(tiles.map((t) => (t.kind === 'group' ? `G:${t.name}:${t.products.map((x) => x.id).join(',')}` : t.product.id))).toEqual(['G:Eau AWA:awa30,awa15', 'coca', 'solo']);
});

test('un format favori fait apparaître tout son groupe', () => {
  const a15 = p('awa15', 400, 'Eau AWA'), a30 = p('awa30', 150, 'Eau AWA', true);
  const tiles = buildTiles([a30], [a15, a30]);
  expect(tiles).toHaveLength(1);
  expect(tiles[0].kind === 'group' && tiles[0].products.map((x) => x.id)).toEqual(['awa30', 'awa15']);
});
