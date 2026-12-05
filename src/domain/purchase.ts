import type { Id, Purchase, PurchaseLine, StockMovement } from './types';

export interface PurchaseLineDraft {
  productId: Id;
  qty: number;
  unitCost: number;
  /** Diviseur du coût : 1000 pour un produit au poids (quantité en grammes, coût au kg). */
  scale?: number;
}

export function purchaseLineError(l: PurchaseLineDraft): string | null {
  if (!Number.isInteger(l.qty) || l.qty <= 0) return 'Quantité invalide';
  if (!Number.isInteger(l.unitCost) || l.unitCost < 0) return 'Prix invalide';
  return null;
}

export const purchaseLineTotal = (l: PurchaseLineDraft): number => Math.round((l.qty * l.unitCost) / (l.scale ?? 1));

export function purchaseTotal(lines: PurchaseLineDraft[]): number {
  return lines.reduce((sum, l) => sum + purchaseLineTotal(l), 0);
}

export interface PurchaseInput {
  supplierId: Id;
  date: string;
  lines: PurchaseLineDraft[];
  employeeId: Id;
  now: string;
  newId: () => Id;
}

export function buildPurchase(i: PurchaseInput): {
  purchase: Purchase;
  lines: PurchaseLine[];
  movements: StockMovement[];
} {
  if (!i.supplierId) throw new Error('Fournisseur obligatoire');
  if (i.lines.length === 0) throw new Error('Aucune ligne');
  for (const l of i.lines) {
    const error = purchaseLineError(l);
    if (error) throw new Error(error);
  }
  const purchase: Purchase = {
    id: i.newId(),
    supplierId: i.supplierId,
    date: i.date,
    total: purchaseTotal(i.lines),
    employeeId: i.employeeId,
    createdAt: i.now,
  };
  const lines: PurchaseLine[] = i.lines.map((l) => ({
    id: i.newId(),
    purchaseId: purchase.id,
    productId: l.productId,
    qty: l.qty,
    unitCost: l.unitCost,
  }));
  const movements: StockMovement[] = lines.map((l) => ({
    id: i.newId(),
    productId: l.productId,
    qty: l.qty,
    type: 'purchase',
    refId: purchase.id,
    reason: null,
    employeeId: i.employeeId,
    createdAt: i.now,
  }));
  return { purchase, lines, movements };
}
