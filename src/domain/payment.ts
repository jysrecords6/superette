import { CASH } from './types';

export interface PaymentDraft {
  method: string;
  amount: number;
  received: number | null;
  reference: string | null;
}

const isPositiveInt = (n: number) => Number.isInteger(n) && n > 0;

export function paidAmount(ps: PaymentDraft[]): number {
  return ps.reduce((sum, p) => sum + p.amount, 0);
}

export function remainingDue(total: number, ps: PaymentDraft[]): number {
  return Math.max(0, total - paidAmount(ps));
}

export function isCovered(total: number, ps: PaymentDraft[]): boolean {
  return total > 0 && paidAmount(ps) >= total;
}

export function cashPayment(remaining: number, received: number): PaymentDraft | null {
  if (!isPositiveInt(received) || remaining <= 0) return null;
  return { method: CASH, amount: Math.min(received, remaining), received, reference: null };
}

export function mobilePayment(
  operatorId: string,
  remaining: number,
  amount: number,
  reference: string,
): PaymentDraft | null {
  if (!isPositiveInt(amount) || amount > remaining) return null;
  const ref = reference.trim();
  return { method: operatorId, amount, received: null, reference: ref === '' ? null : ref };
}

export function changeOf(p: PaymentDraft): number {
  return p.received === null ? 0 : p.received - p.amount;
}

export function totalChange(ps: PaymentDraft[]): number {
  return ps.reduce((sum, p) => sum + changeOf(p), 0);
}
