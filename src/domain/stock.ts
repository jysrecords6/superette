import type { Id, Product, StockMovement } from './types';

export const ADJUSTMENT_REASONS = ['Casse', 'Périmé', 'Vol', 'Correction'] as const;

export function stockLevels(ms: Pick<StockMovement, 'productId' | 'qty'>[]): Map<Id, number> {
  const levels = new Map<Id, number>();
  for (const m of ms) levels.set(m.productId, (levels.get(m.productId) ?? 0) + m.qty);
  return levels;
}

export function stockOf(levels: Map<Id, number>, id: Id): number {
  return levels.get(id) ?? 0;
}

export function needsRestock(p: Pick<Product, 'alertThreshold'>, level: number): boolean {
  return level <= p.alertThreshold;
}

export function buildAdjustment(i: {
  productId: Id;
  qty: number;
  reason: string;
  employeeId: Id;
  now: string;
  newId: () => Id;
}): StockMovement {
  if (!Number.isInteger(i.qty) || i.qty === 0) throw new Error('Quantité invalide');
  const reason = i.reason.trim();
  if (!reason) throw new Error('Motif obligatoire');
  return {
    id: i.newId(),
    productId: i.productId,
    qty: i.qty,
    type: 'adjustment',
    refId: null,
    reason,
    employeeId: i.employeeId,
    createdAt: i.now,
  };
}
