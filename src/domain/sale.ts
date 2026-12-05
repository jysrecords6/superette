import { cartTotal } from './cart';
import { changeOf, isCovered, type PaymentDraft } from './payment';
import type { Cart, Id, Payment, Sale, SaleLine, StockMovement } from './types';
import { stockUnitsOf } from './units';

export interface SaleInput {
  cart: Cart;
  payments: PaymentDraft[];
  employeeId: Id;
  sessionId: Id;
  ticketNumber: string;
  now: string;
  newId: () => Id;
}

export interface SaleRecords {
  sale: Sale;
  lines: SaleLine[];
  payments: Payment[];
  movements: StockMovement[];
}

export function buildSale(i: SaleInput): SaleRecords {
  if (i.cart.lines.length === 0) throw new Error('Panier vide');
  const total = cartTotal(i.cart);
  if (!isCovered(total, i.payments)) throw new Error('Paiement insuffisant');

  const sale: Sale = {
    id: i.newId(),
    ticketNumber: i.ticketNumber,
    sessionId: i.sessionId,
    employeeId: i.employeeId,
    total,
    status: 'completed',
    createdAt: i.now,
    voidedAt: null,
    voidedById: null,
    voidReason: null,
  };
  const lines: SaleLine[] = i.cart.lines.map((l) => ({
    id: i.newId(),
    saleId: sale.id,
    productId: l.productId,
    label: l.label,
    qty: l.qty,
    unitPrice: l.unitPrice,
    unitCost: l.unitCost,
    stockUnits: stockUnitsOf(l),
  }));
  const payments: Payment[] = i.payments.map((p) => ({
    id: i.newId(),
    saleId: sale.id,
    method: p.method,
    amount: p.amount,
    received: p.received,
    change: changeOf(p),
    reference: p.reference,
  }));
  const movements: StockMovement[] = lines
    .filter((l) => l.productId !== null)
    .map((l) => ({
      id: i.newId(),
      productId: l.productId as Id,
      qty: -(l.qty * stockUnitsOf(l)),
      type: 'sale',
      refId: sale.id,
      reason: null,
      employeeId: i.employeeId,
      createdAt: i.now,
    }));
  return { sale, lines, payments, movements };
}

export interface VoidInput {
  sale: Sale;
  lines: SaleLine[];
  reason: string;
  employeeId: Id;
  now: string;
  newId: () => Id;
}

export function buildVoid(i: VoidInput): { sale: Sale; movements: StockMovement[] } {
  if (i.sale.status === 'voided') throw new Error('Vente déjà annulée');
  const reason = i.reason.trim();
  if (!reason) throw new Error('Motif obligatoire');
  const sale: Sale = { ...i.sale, status: 'voided', voidedAt: i.now, voidedById: i.employeeId, voidReason: reason };
  const movements: StockMovement[] = i.lines
    .filter((l) => l.saleId === i.sale.id && l.productId !== null)
    .map((l) => ({
      id: i.newId(),
      productId: l.productId as Id,
      qty: l.qty * stockUnitsOf(l),
      type: 'void',
      refId: i.sale.id,
      reason,
      employeeId: i.employeeId,
      createdAt: i.now,
    }));
  return { sale, movements };
}
