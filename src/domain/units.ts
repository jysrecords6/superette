import type { Pack, Product, ProductUnit } from './types';

export const GRAMS_PER_KG = 1000;

export const unitOf = (p: Pick<Product, 'unit'>): ProductUnit => p.unit ?? 'piece';
export const isWeighed = (p: Pick<Product, 'unit'>): boolean => unitOf(p) === 'kg';
export const packsOf = (p: Pick<Product, 'unit' | 'packs'>): Pack[] => (isWeighed(p) ? [] : p.packs ?? []);
export const stockUnitsOf = (l: { stockUnits?: number }): number => l.stockUnits ?? 1;

/** 750 → « 0,75 » (sans unité). */
export function kgInput(grams: number): string {
  return (grams / GRAMS_PER_KG).toFixed(3).replace(/\.?0+$/, '').replace('.', ',');
}

/** 750 → « 0,75 kg ». */
export function formatKg(grams: number): string {
  return `${kgInput(grams)} kg`;
}

/** « 0,750 » → 750 g ; null si vide ou invalide (au plus 3 décimales). */
export function parseKg(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{0,3})?$/.test(t)) return null;
  return Math.round(Number(t) * GRAMS_PER_KG);
}

export const weighedPrice = (perKg: number, grams: number): number => Math.round((perKg * grams) / GRAMS_PER_KG);

export const formatStock = (p: Pick<Product, 'unit'>, level: number): string =>
  isWeighed(p) ? formatKg(level) : String(level);
