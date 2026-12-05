import { buildCloseSession, buildOpenSession, discrepancy, expectedCash, findOpenSession, lastClosedSession, openedBeforeToday, sessionCashSales } from './cashSession';
import type { Payment, Sale } from './types';

const sale = (id: string, sessionId: string, status: Sale['status'] = 'completed'): Sale => ({
  id, ticketNumber: id, sessionId, employeeId: 'e', total: 0, status, createdAt: '',
  voidedAt: null, voidedById: null, voidReason: null,
});
const pay = (saleId: string, method: string, amount: number): Payment => ({
  id: `p-${saleId}-${method}`, saleId, method, amount, received: null, change: 0, reference: null,
});

test('ouverture : fond de caisse entier positif ou nul', () => {
  const s = buildOpenSession({ employeeId: 'e1', openingFloat: 10000, now: 'T', newId: () => 's1' });
  expect(s).toEqual({ id: 's1', openedAt: 'T', openedById: 'e1', openingFloat: 10000, closedAt: null, closedById: null, expectedCash: null, countedCash: null });
  expect(() => buildOpenSession({ employeeId: 'e1', openingFloat: -1, now: 'T', newId: () => 'x' })).toThrow('Fond de caisse invalide');
});

test('espèces attendues = fond + ventes espèces non annulées de la session', () => {
  const s = buildOpenSession({ employeeId: 'e1', openingFloat: 10000, now: 'T', newId: () => 's1' });
  const sales = [sale('a', 's1'), sale('b', 's1', 'voided'), sale('c', 's2')];
  const payments = [pay('a', 'cash', 3000), pay('a', 'wave', 2000), pay('b', 'cash', 500), pay('c', 'cash', 700)];
  expect(sessionCashSales('s1', sales, payments)).toBe(3000);
  expect(expectedCash(s, sales, payments)).toBe(13000);
});

test('clôture et écart', () => {
  const s = buildOpenSession({ employeeId: 'e1', openingFloat: 10000, now: 'T', newId: () => 's1' });
  expect(findOpenSession([s])).toBe(s);
  const closed = buildCloseSession(s, { employeeId: 'e2', countedCash: 12500, expected: 13000, now: 'T2' });
  expect(closed).toMatchObject({ closedAt: 'T2', closedById: 'e2', expectedCash: 13000, countedCash: 12500 });
  expect(discrepancy(closed)).toBe(-500);
  expect(findOpenSession([closed])).toBeNull();
  expect(() => buildCloseSession(closed, { employeeId: 'e2', countedCash: 1, expected: 1, now: 'T3' })).toThrow('Caisse déjà clôturée');
  expect(() => buildCloseSession(s, { employeeId: 'e2', countedCash: -5, expected: 1, now: 'T3' })).toThrow('Montant compté invalide');
});


const ses = (id: string, openedAt: string, closedAt: string | null, countedCash: number | null = null) => ({
  id, openedAt, openedById: 'e', openingFloat: 0, closedAt, closedById: closedAt ? 'e' : null, expectedCash: null, countedCash,
});

test('lastClosedSession : la plus récente clôturée', () => {
  expect(lastClosedSession([])).toBeNull();
  const a = ses('a', '2026-12-01T08:00:00', '2026-12-01T21:00:00', 1000);
  const b = ses('b', '2026-12-02T08:00:00', '2026-12-02T21:00:00', 2000);
  const c = ses('c', '2026-12-03T08:00:00', null);
  expect(lastClosedSession([b, a, c])?.id).toBe('b');
});

test('openedBeforeToday', () => {
  const now = new Date(2026, 11, 5, 9, 0);
  expect(openedBeforeToday(ses('x', new Date(2026, 11, 4, 20, 0).toISOString(), null), now)).toBe(true);
  expect(openedBeforeToday(ses('y', new Date(2026, 11, 5, 7, 30).toISOString(), null), now)).toBe(false);
});
