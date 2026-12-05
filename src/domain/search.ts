import { packsOf } from './units';
import type { Pack, Product } from './types';

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function matchesProduct(p: Pick<Product, 'name' | 'barcodes' | 'groupName' | 'variantLabel' | 'packs'>, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  const codes = [...p.barcodes, ...(p.packs ?? []).map((k) => k.barcode ?? '')];
  if (codes.some((b) => b !== '' && b.startsWith(q))) return true;
  const hay = normalize([p.name, p.groupName ?? '', p.variantLabel ?? ''].join(' '));
  return q.split(/\s+/).every((word) => hay.includes(word));
}

export function findByBarcode(products: Product[], code: string): Product | null {
  const c = code.trim();
  return products.find((p) => p.active && p.barcodes.includes(c)) ?? null;
}

export function findCode(products: Product[], code: string): { product: Product; pack: Pack | null } | null {
  const c = code.trim();
  if (!c) return null;
  for (const product of products) {
    if (!product.active) continue;
    if (product.barcodes.includes(c)) return { product, pack: null };
    const pack = packsOf(product).find((k) => k.barcode === c);
    if (pack) return { product, pack };
  }
  return null;
}
