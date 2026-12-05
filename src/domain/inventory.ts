import { stockOf } from './stock';
import type { Id, StockMovement } from './types';

/** `base` = stock système relevé au moment du comptage de chaque produit ; à défaut, stock actuel. */
export function inventoryDiffs(
  counts: Record<Id, number>,
  levels: Map<Id, number>,
  base: Record<Id, number> = {},
): { productId: Id; diff: number }[] {
  return Object.entries(counts)
    .filter(([, counted]) => Number.isInteger(counted) && counted >= 0)
    .map(([productId, counted]) => ({ productId, diff: counted - (base[productId] ?? stockOf(levels, productId)) }))
    .filter((d) => d.diff !== 0);
}

export function buildInventoryMovements(
  counts: Record<Id, number>,
  levels: Map<Id, number>,
  base: Record<Id, number>,
  employeeId: Id,
  now: string,
  newId: () => Id,
): StockMovement[] {
  return inventoryDiffs(counts, levels, base).map((d) => ({
    id: newId(),
    productId: d.productId,
    qty: d.diff,
    type: 'inventory',
    refId: null,
    reason: 'Inventaire',
    employeeId,
    createdAt: now,
  }));
}
