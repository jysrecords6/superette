import { customRanges, periodRanges, salesSeries, summarize, topProducts, variation, type ReportData } from './reports';
import type { Payment, Sale, SaleLine } from './types';

const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).toISOString();
const sale = (id: string, createdAt: string, total: number, status: Sale['status'] = 'completed'): Sale => ({
  id, ticketNumber: id, sessionId: 's', employeeId: 'e', total, status, createdAt,
  voidedAt: null, voidedById: null, voidReason: null,
});
const line = (saleId: string, productId: string | null, label: string, qty: number, unitPrice: number, unitCost: number): SaleLine => ({
  id: `${saleId}-${label}`, saleId, productId, label, qty, unitPrice, unitCost,
});
const pay = (saleId: string, method: string, amount: number): Payment => ({
  id: `${saleId}-${method}`, saleId, method, amount, received: null, change: 0, reference: null,
});

const data: ReportData = {
  sales: [
    sale('a', at(5, 9), 1200),
    sale('b', at(5, 14), 900),
    sale('c', at(5, 15), 5000, 'voided'),
    sale('d', at(4, 10), 1000),
  ],
  saleLines: [
    line('a', 'coca', 'Coca', 3, 400, 300),
    line('b', 'riz', 'Riz', 1, 900, 700),
    line('c', 'riz', 'Riz', 5, 1000, 700),
    line('d', 'coca', 'Coca', 2, 500, 300),
  ],
  payments: [pay('a', 'cash', 1200), pay('b', 'wave', 900), pay('c', 'cash', 5000), pay('d', 'cash', 1000)],
};
const now = new Date(2026, 11, 5, 18, 0);

test('périodes : jour courant et jour précédent', () => {
  const { current, previous } = periodRanges('1D', now);
  expect(current.start).toEqual(new Date(2026, 11, 5));
  expect(current.end).toEqual(new Date(2026, 11, 6));
  expect(previous.start).toEqual(new Date(2026, 11, 4));
  expect(previous.end).toEqual(new Date(2026, 11, 5));
});

test('périodes : 7 jours glissants', () => {
  const { current, previous } = periodRanges('1W', now);
  expect(current.start).toEqual(new Date(2026, 10, 29));
  expect(previous.start).toEqual(new Date(2026, 10, 22));
});

test('résumé : ventes annulées exclues', () => {
  const { current, previous } = periodRanges('1D', now);
  expect(summarize(data, current)).toEqual({
    gross: 2100, count: 2, average: 1050, margin: 500, byMethod: { cash: 1200, wave: 900 },
  });
  expect(summarize(data, previous).gross).toBe(1000);
});

test('variation en % à une décimale ; nulle si pas de période précédente', () => {
  expect(variation(110, 100)).toBe(10);
  expect(variation(90, 100)).toBe(-10);
  expect(variation(1, 3)).toBe(-66.7);
  expect(variation(5, 0)).toBeNull();
});

test('top produits par chiffre d’affaires', () => {
  const { current } = periodRanges('1W', now);
  expect(topProducts(data, current)).toEqual([
    { key: 'coca', label: 'Coca', qty: 5, revenue: 2200 },
    { key: 'riz', label: 'Riz', qty: 1, revenue: 900 },
  ]);
});

test('série horaire pour 1 jour, journalière sinon', () => {
  const day = salesSeries(data, periodRanges('1D', now).current);
  expect(day).toHaveLength(24);
  expect(day[9]).toEqual({ label: '9h', gross: 1200 });
  expect(day[14]).toEqual({ label: '14h', gross: 900 });
  const week = salesSeries(data, periodRanges('1W', now).current);
  expect(week).toHaveLength(7);
  expect(week[5]).toEqual({ label: '04/12', gross: 1000 });
  expect(week[6]).toEqual({ label: '05/12', gross: 2100 });
});

test('top produits : quantités en unités de stock', () => {
  const d: ReportData = {
    sales: [sale('a', at(5, 9), 3000), sale('b', at(5, 10), 400)],
    saleLines: [
      { ...line('a', 'coca', 'Coca', 2, 1500, 1000), stockUnits: 6 },
      line('b', 'coca', 'Coca', 1, 400, 300),
    ],
    payments: [],
  };
  const { current } = periodRanges('1W', now);
  expect(topProducts(d, current)[0].qty).toBe(13);
});

test('période personnalisée : dates incluses, comparée à la période d’avant', () => {
  const r = customRanges('2026-12-04', '2026-12-05');
  if (typeof r === 'string') throw new Error(r);
  expect(r.current).toEqual({ start: new Date(2026, 11, 4), end: new Date(2026, 11, 6) });
  expect(r.previous).toEqual({ start: new Date(2026, 11, 2), end: new Date(2026, 11, 4) });
  expect(summarize(data, r.current).gross).toBe(3100);
  expect(salesSeries(data, r.current)).toHaveLength(2);
});

test('période personnalisée : un seul jour, dates invalides ou trop longues', () => {
  const day = customRanges('2026-12-05', '2026-12-05');
  if (typeof day === 'string') throw new Error(day);
  expect(summarize(data, day.current).gross).toBe(2100);
  expect(customRanges('2026-12-05', '2026-12-04')).toBe('La date de fin doit être après la date de début');
  expect(customRanges('', '2026-12-04')).toBe('Choisissez une date de début et une date de fin');
  expect(customRanges('2024-01-01', '2026-12-04')).toMatch(/trop longue/);
});
