import { sessionCashSales } from '../domain/cashSession';
import type { ClosureData, ReceiptData } from '../domain/receipt';
import type { Db, Id } from '../domain/types';
import { employeeName, methodLabel } from '../data/labels';

export function receiptDataForSale(db: Db, saleId: Id): ReceiptData {
  const sale = db.sales.find((s) => s.id === saleId);
  if (!sale) throw new Error('Vente introuvable');
  const s = db.settings;
  return {
    shopName: s.shopName,
    address: s.address,
    phone: s.phone,
    footer: s.receiptFooter,
    ticketNumber: sale.ticketNumber,
    date: new Date(sale.createdAt),
    cashierName: employeeName(db, sale.employeeId),
    lines: db.saleLines.filter((l) => l.saleId === saleId).map((l) => ({ label: l.label, qty: l.qty, unitPrice: l.unitPrice })),
    total: sale.total,
    payments: db.payments
      .filter((p) => p.saleId === saleId)
      .map((p) => ({ label: methodLabel(s, p.method), amount: p.amount, received: p.received, change: p.change })),
    symbol: s.currencySymbol,
    voided: sale.status === 'voided',
  };
}

export function closureDataForSession(db: Db, sessionId: Id): ClosureData {
  const session = db.cashSessions.find((x) => x.id === sessionId);
  if (!session || session.closedAt === null) throw new Error('Session non clôturée');
  const saleIds = new Set(
    db.sales.filter((x) => x.sessionId === sessionId && x.status === 'completed').map((x) => x.id),
  );
  const totals = new Map<string, number>();
  for (const p of db.payments) {
    if (saleIds.has(p.saleId)) totals.set(p.method, (totals.get(p.method) ?? 0) + p.amount);
  }
  return {
    shopName: db.settings.shopName,
    openedAt: new Date(session.openedAt),
    closedAt: new Date(session.closedAt),
    employeeName: employeeName(db, session.closedById),
    openingFloat: session.openingFloat,
    cashSales: sessionCashSales(sessionId, db.sales, db.payments),
    expected: session.expectedCash ?? 0,
    counted: session.countedCash ?? 0,
    byMethod: [...totals.entries()].map(([method, amount]) => ({ label: methodLabel(db.settings, method), amount })),
    symbol: db.settings.currencySymbol,
  };
}
