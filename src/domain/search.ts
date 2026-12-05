import type { Product } from './types';

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function matchesProduct(p: Pick<Product, 'name' | 'barcodes'>, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  if (p.barcodes.some((b) => b.startsWith(q))) return true;
  const name = normalize(p.name);
  return q.split(/\s+/).every((word) => name.includes(word));
}

export function findByBarcode(products: Product[], code: string): Product | null {
  const c = code.trim();
  return products.find((p) => p.active && p.barcodes.includes(c)) ?? null;
}
