import { stockUnitsOf } from './units';
import type { Payment, Sale, SaleLine } from './types';

export type Period = '1D' | '1W' | '1M' | '3M' | '1Y';

export const PERIODS: { id: Period; label: string }[] = [
  { id: '1D', label: '1J' },
  { id: '1W', label: '1S' },
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: '1Y', label: '1A' },
];

const DAYS: Record<Period, number> = { '1D': 1, '1W': 7, '1M': 30, '3M': 90, '1Y': 365 };

export interface Range {
  start: Date;
  end: Date;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
}

export function periodRanges(period: Period, now: Date): { current: Range; previous: Range } {
  const end = addDays(startOfDay(now), 1);
  const start = addDays(end, -DAYS[period]);
  return { current: { start, end }, previous: { start: addDays(start, -DAYS[period]), end: start } };
}

export interface ReportData {
  sales: Sale[];
  saleLines: SaleLine[];
  payments: Payment[];
}

const inRange = (iso: string, r: Range) => {
  const t = new Date(iso).getTime();
  return t >= r.start.getTime() && t < r.end.getTime();
};

function salesIn(d: ReportData, r: Range): Sale[] {
  return d.sales.filter((s) => s.status === 'completed' && inRange(s.createdAt, r));
}

export interface SalesSummary {
  gross: number;
  count: number;
  average: number;
  margin: number;
  byMethod: Record<string, number>;
}

export function summarize(d: ReportData, r: Range): SalesSummary {
  const sales = salesIn(d, r);
  const ids = new Set(sales.map((s) => s.id));
  const gross = sales.reduce((sum, s) => sum + s.total, 0);
  const margin = d.saleLines
    .filter((l) => ids.has(l.saleId))
    .reduce((sum, l) => sum + (l.unitPrice - l.unitCost) * l.qty, 0);
  const byMethod: Record<string, number> = {};
  for (const p of d.payments) {
    if (ids.has(p.saleId)) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
  }
  return { gross, count: sales.length, average: sales.length ? Math.round(gross / sales.length) : 0, margin, byMethod };
}

export function variation(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export interface TopProduct {
  key: string;
  label: string;
  /** Unités de stock (grammes pour un produit au poids). */
  qty: number;
  revenue: number;
}

export function topProducts(d: ReportData, r: Range, limit = 10): TopProduct[] {
  const ids = new Set(salesIn(d, r).map((s) => s.id));
  const byKey = new Map<string, TopProduct>();
  for (const l of d.saleLines) {
    if (!ids.has(l.saleId)) continue;
    const key = l.productId ?? `libre:${l.label}`;
    const t = byKey.get(key) ?? { key, label: l.label, qty: 0, revenue: 0 };
    t.qty += l.qty * stockUnitsOf(l);
    t.revenue += l.qty * l.unitPrice;
    byKey.set(key, t);
  }
  return [...byKey.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

export interface Bucket {
  label: string;
  gross: number;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function salesSeries(d: ReportData, r: Range): Bucket[] {
  const days = Math.round((r.end.getTime() - r.start.getTime()) / 86_400_000);
  const sales = salesIn(d, r);
  if (days <= 1) {
    const buckets = Array.from({ length: 24 }, (_, h) => ({ label: `${h}h`, gross: 0 }));
    for (const s of sales) buckets[new Date(s.createdAt).getHours()].gross += s.total;
    return buckets;
  }
  const buckets = Array.from({ length: days }, (_, i) => {
    const day = addDays(r.start, i);
    return { label: `${pad2(day.getDate())}/${pad2(day.getMonth() + 1)}`, gross: 0 };
  });
  for (const s of sales) {
    const index = Math.round((startOfDay(new Date(s.createdAt)).getTime() - r.start.getTime()) / 86_400_000);
    if (index >= 0 && index < days) buckets[index].gross += s.total;
  }
  return buckets;
}

/** Nombre maximal de jours d'une période personnalisée (un graphique par jour). */
export const MAX_CUSTOM_DAYS = 366;

const parseDayKey = (key: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

/**
 * Période choisie par dates (« AAAA-MM-JJ », fin incluse), comparée à la période
 * de même durée juste avant. Renvoie un message d'erreur si les dates sont invalides.
 */
export function customRanges(fromKey: string, toKey: string): { current: Range; previous: Range } | string {
  const from = parseDayKey(fromKey);
  const to = parseDayKey(toKey);
  if (!from || !to) return 'Choisissez une date de début et une date de fin';
  if (to < from) return 'La date de fin doit être après la date de début';
  const end = addDays(to, 1);
  const days = Math.round((end.getTime() - from.getTime()) / 86_400_000);
  if (days > MAX_CUSTOM_DAYS) return `Période trop longue (${MAX_CUSTOM_DAYS} jours au maximum)`;
  return { current: { start: from, end }, previous: { start: addDays(from, -days), end: from } };
}
