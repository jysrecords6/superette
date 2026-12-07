import type { Id, PriceChange, PriceField } from './types';

export const PRICE_REASONS = ['Hausse fournisseur', 'Baisse fournisseur', 'Promotion', 'Correction', 'Autre'] as const;

/**
 * Coût moyen pondéré après une livraison : le stock restant garde son ancien coût,
 * la livraison arrive à son prix. Sans stock restant, on prend le prix de la livraison.
 * (Pour les produits au poids, stock et quantités sont en grammes et les coûts au kg : le ratio reste juste.)
 */
export function averageCost(stockBefore: number, oldCost: number, qtyIn: number, newCost: number): number {
  if (qtyIn <= 0) return oldCost;
  if (stockBefore <= 0) return newCost;
  return Math.round((stockBefore * oldCost + qtyIn * newCost) / (stockBefore + qtyIn));
}

export function validatePriceChange(field: PriceField, oldPrice: number, newPrice: number, reason: string): string | null {
  if (!Number.isInteger(newPrice) || newPrice < 0) return 'Prix invalide';
  if (field === 'sale' && newPrice === 0) return 'Le prix de vente doit être supérieur à 0';
  if (newPrice === oldPrice) return 'Le prix n’a pas changé';
  if (!reason.trim()) return 'Motif obligatoire';
  return null;
}

export function buildPriceChange(i: {
  productId: Id;
  field: PriceField;
  oldPrice: number;
  newPrice: number;
  reason: string;
  refId?: Id | null;
  employeeId: Id;
  now: string;
  newId: () => Id;
}): PriceChange {
  return {
    id: i.newId(),
    productId: i.productId,
    field: i.field,
    oldPrice: i.oldPrice,
    newPrice: i.newPrice,
    reason: i.reason.trim(),
    refId: i.refId ?? null,
    employeeId: i.employeeId,
    createdAt: i.now,
  };
}
