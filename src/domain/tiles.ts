import { normalize } from './search';
import type { Product } from './types';

export type Tile = { kind: 'product'; product: Product } | { kind: 'group'; name: string; products: Product[] };

const keyOf = (p: Product) => (p.groupName?.trim() ? normalize(p.groupName) : null);

/** `visible` = produits filtrés (onglet/recherche) ; `pool` = produits actifs, pour compléter un groupe. */
export function buildTiles(visible: Product[], pool: Product[]): Tile[] {
  const tiles: Tile[] = [];
  const seen = new Set<string>();
  for (const p of visible) {
    const key = keyOf(p);
    if (!key) { tiles.push({ kind: 'product', product: p }); continue; }
    if (seen.has(key)) continue;
    seen.add(key);
    const members = pool.filter((x) => keyOf(x) === key).sort((a, b) => a.salePrice - b.salePrice || a.name.localeCompare(b.name, 'fr'));
    if (members.length <= 1) tiles.push({ kind: 'product', product: p });
    else tiles.push({ kind: 'group', name: p.groupName!.trim(), products: members });
  }
  return tiles;
}
