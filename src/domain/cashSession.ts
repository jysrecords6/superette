import { CASH, type CashSession, type Id, type Payment, type Sale } from './types';

export function findOpenSession(sessions: CashSession[]): CashSession | null {
  return sessions.find((s) => s.closedAt === null) ?? null;
}

export function sessionCashSales(sessionId: Id, sales: Sale[], payments: Payment[]): number {
  const ids = new Set(sales.filter((s) => s.sessionId === sessionId && s.status === 'completed').map((s) => s.id));
  return payments.filter((p) => p.method === CASH && ids.has(p.saleId)).reduce((sum, p) => sum + p.amount, 0);
}

export function expectedCash(session: CashSession, sales: Sale[], payments: Payment[]): number {
  return session.openingFloat + sessionCashSales(session.id, sales, payments);
}

export function buildOpenSession(i: {
  employeeId: Id;
  openingFloat: number;
  now: string;
  newId: () => Id;
}): CashSession {
  if (!Number.isInteger(i.openingFloat) || i.openingFloat < 0) throw new Error('Fond de caisse invalide');
  return {
    id: i.newId(),
    openedAt: i.now,
    openedById: i.employeeId,
    openingFloat: i.openingFloat,
    closedAt: null,
    closedById: null,
    expectedCash: null,
    countedCash: null,
  };
}

export function buildCloseSession(
  session: CashSession,
  i: { employeeId: Id; countedCash: number; expected: number; now: string },
): CashSession {
  if (session.closedAt !== null) throw new Error('Caisse déjà clôturée');
  if (!Number.isInteger(i.countedCash) || i.countedCash < 0) throw new Error('Montant compté invalide');
  return { ...session, closedAt: i.now, closedById: i.employeeId, expectedCash: i.expected, countedCash: i.countedCash };
}

export function discrepancy(s: CashSession): number {
  if (s.countedCash === null || s.expectedCash === null) return 0;
  return s.countedCash - s.expectedCash;
}
