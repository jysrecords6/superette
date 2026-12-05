import { formatMoney } from './money';

export const RECEIPT_WIDTH = 32;
const W = RECEIPT_WIDTH;
const RULE = '-'.repeat(W);
const pad2 = (n: number) => String(n).padStart(2, '0');

export function center(s: string): string {
  const t = s.slice(0, W);
  return ' '.repeat(Math.floor((W - t.length) / 2)) + t;
}

export function twoCols(left: string, right: string): string {
  const r = right.slice(0, W);
  const max = Math.max(0, W - r.length - 1);
  const l = left.length > max ? left.slice(0, max) : left;
  return l + ' '.repeat(Math.max(1, W - l.length - r.length)) + r;
}

export function formatDateTime(d: Date): string {
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export interface ReceiptData {
  shopName: string;
  address: string;
  phone: string;
  footer: string;
  ticketNumber: string;
  date: Date;
  cashierName: string;
  lines: { label: string; qty: number; unitPrice: number }[];
  total: number;
  payments: { label: string; amount: number; received: number | null; change: number }[];
  symbol: string;
  voided: boolean;
}

export function renderReceipt(d: ReceiptData): string[] {
  const money = (n: number) => formatMoney(n, d.symbol);
  const out: string[] = [center(d.shopName)];
  if (d.address) out.push(center(d.address));
  if (d.phone) out.push(center(d.phone));
  out.push(RULE);
  if (d.voided) out.push(center('*** VENTE ANNULÉE ***'));
  out.push(`Ticket ${d.ticketNumber}`, formatDateTime(d.date), `Caissier : ${d.cashierName}`, RULE);
  for (const l of d.lines) {
    out.push(l.label, twoCols(`  ${l.qty} x ${money(l.unitPrice)}`, money(l.qty * l.unitPrice)));
  }
  out.push(RULE, twoCols('TOTAL', money(d.total)));
  for (const p of d.payments) {
    out.push(twoCols(p.label, money(p.amount)));
    if (p.received !== null) out.push(twoCols('  Reçu', money(p.received)), twoCols('  Rendu', money(p.change)));
  }
  out.push(RULE);
  if (d.footer) out.push(center(d.footer));
  return out.map((l) => l.slice(0, W));
}

export interface ClosureData {
  shopName: string;
  openedAt: Date;
  closedAt: Date;
  employeeName: string;
  openingFloat: number;
  cashSales: number;
  expected: number;
  counted: number;
  byMethod: { label: string; amount: number }[];
  symbol: string;
}

export function renderClosure(d: ClosureData): string[] {
  const money = (n: number) => formatMoney(n, d.symbol);
  const out = [
    center(d.shopName),
    center('CLÔTURE DE CAISSE'),
    RULE,
    `Ouverture : ${formatDateTime(d.openedAt)}`,
    `Clôture   : ${formatDateTime(d.closedAt)}`,
    `Par : ${d.employeeName}`,
    RULE,
    twoCols('Fond de caisse', money(d.openingFloat)),
    twoCols('Ventes espèces', money(d.cashSales)),
    twoCols('Espèces attendues', money(d.expected)),
    twoCols('Espèces comptées', money(d.counted)),
    twoCols('Écart', money(d.counted - d.expected)),
    RULE,
    'Ventes par paiement',
    ...d.byMethod.map((m) => twoCols(m.label, money(m.amount))),
    RULE,
  ];
  return out.map((l) => l.slice(0, W));
}
