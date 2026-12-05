import { quickCashAmounts } from '../domain/cash';
import { stockLevels, stockOf } from '../domain/stock';
import { formatTicketNumber } from '../domain/ticket';
import { demoProductImage } from './productArt';
import {
  CASH, type CashSession, type Category, type Db, type Employee, type Payment, type Product,
  type Purchase, type PurchaseLine, type Sale, type SaleLine, type StockMovement, type Supplier,
} from '../domain/types';

export const DEMO_PINS = { gerante: '1234', caissier: '0000' };

export const CATALOG: { name: string; color: string; items: [string, number][] }[] = [
  { name: 'Boissons', color: '#2563EB', items: [
    ['Coca-Cola 33 cl', 400], ['Coca-Cola 1,5 L', 1000], ['Fanta orange 33 cl', 400], ['Sprite 33 cl', 400],
    ['Eau minérale 0,5 L', 200], ['Eau minérale 1,5 L', 400], ['Jus de bissap 1 L', 1000], ['Jus de gingembre 1 L', 1000],
    ['Malta 33 cl', 500], ['Youki 30 cl', 350], ['Bière locale 65 cl', 800], ["Jus d'orange 1 L", 1500],
    ['Boisson énergisante 25 cl', 600],
  ] },
  { name: 'Épicerie', color: '#D97706', items: [
    ['Riz parfumé 1 kg', 900], ['Riz brisé 5 kg', 3750], ['Huile végétale 1 L', 1500], ['Sucre en poudre 1 kg', 800],
    ['Sucre en morceaux 1 kg', 1000], ['Farine de blé 1 kg', 700], ['Spaghetti 500 g', 450], ['Macaroni 500 g', 450],
    ['Sel 500 g', 200], ['Bouillon cube (boîte)', 1000], ['Concentré de tomate 400 g', 650], ['Oignons 1 kg', 600],
    ['Mayonnaise 250 g', 900], ['Vinaigre 1 L', 500],
  ] },
  { name: 'Produits laitiers', color: '#0891B2', items: [
    ['Lait concentré sucré 397 g', 650], ['Lait en poudre 400 g', 2500], ['Lait UHT 1 L', 1000], ['Yaourt nature 125 g', 300],
    ['Yaourt sucré 500 ml', 900], ['Beurre 250 g', 1500], ['Fromage en portions x8', 1200], ['Crème fraîche 200 ml', 1100],
    ['Lait caillé 500 ml', 600], ['Lait en poudre sachet 25 g', 100], ['Fromage râpé 100 g', 1300],
  ] },
  { name: 'Petit-déjeuner', color: '#9333EA', items: [
    ['Café soluble 50 g', 1500], ['Thé vert 25 sachets', 600], ['Chocolat en poudre 400 g', 2000], ['Pain de mie 500 g', 1000],
    ['Confiture 370 g', 1300], ['Pâte à tartiner 400 g', 2500], ['Céréales 375 g', 2200], ['Biscottes 300 g', 1100],
    ['Miel 250 g', 2000], ['Kinkéliba sachet', 250], ['Baguette', 150], ['Croissant', 300],
  ] },
  { name: 'Hygiène', color: '#DB2777', items: [
    ['Savon de toilette', 100], ['Savon de Marseille 300 g', 500], ['Dentifrice 75 ml', 700], ['Brosse à dents', 400],
    ['Shampooing 250 ml', 1500], ['Gel douche 250 ml', 1500], ['Déodorant', 1800], ['Papier toilette x4', 1200],
    ['Mouchoirs x10', 500], ['Coton-tiges', 600], ['Rasoirs jetables x5', 1000], ['Serviettes hygiéniques', 900],
    ['Crème corporelle 400 ml', 2500],
  ] },
  { name: 'Entretien', color: '#059669', items: [
    ['Lessive en poudre 500 g', 750], ['Lessive en poudre 3 kg', 4000], ['Eau de Javel 1 L', 500], ['Liquide vaisselle 500 ml', 800],
    ['Éponges x3', 400], ['Insecticide 300 ml', 2000], ['Allumettes x10', 250], ['Bougies x6', 600],
    ['Sacs poubelle x20', 700], ['Piles AA x4', 1000], ['Désodorisant', 1500], ['Serpillière', 1000],
  ] },
  { name: 'Snacks', color: '#EA580C', items: [
    ['Biscuits secs', 100], ['Biscuits fourrés', 250], ['Chips 45 g', 300], ['Cacahuètes grillées', 200],
    ['Bonbons (sachet)', 500], ['Chewing-gum', 100], ['Chocolat tablette 100 g', 1000], ['Gaufrettes', 200],
    ['Crackers', 400], ['Galettes', 150], ['Arachides caramélisées', 250], ['Popcorn', 300], ['Barre chocolatée', 500],
  ] },
  { name: 'Conserves', color: '#65A30D', items: [
    ["Sardines à l'huile", 500], ['Thon en boîte', 1000], ['Maquereau à la tomate', 700], ['Petits pois 400 g', 700],
    ['Haricots verts 400 g', 750], ['Maïs doux 300 g', 800], ['Corned-beef', 1500], ['Lait de coco 400 ml', 900],
    ['Pâté de foie', 600], ['Champignons 400 g', 900], ['Tomates pelées 400 g', 600], ['Pois chiches 400 g', 700],
  ] },
];

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const costOf = (price: number) => Math.max(25, Math.round((price * 0.78) / 25) * 25);
const pad2 = (n: number) => String(n).padStart(2, '0');

export function createDemoDb(now: Date = new Date()): Db {
  const rand = mulberry32(2026);
  const pick = <T,>(list: T[]): T => list[Math.floor(rand() * list.length)];
  let seq = 0;
  const id = (prefix: string) => `${prefix}-${++seq}`;
  const day = (daysAgo: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo);
  const at = (daysAgo: number, hour: number, minute = 0) => {
    const d = day(daysAgo);
    d.setHours(hour, minute);
    return d.toISOString();
  };
  const isoDay = (daysAgo: number) => {
    const d = day(daysAgo);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  };

  const employees: Employee[] = [
    { id: 'emp-gerante', name: 'Aïcha', role: 'manager', pinHash: '96c699407d76b947b03c2f9eaccb3743603f135ea61d81828a281f8d76e6ec60', active: true, createdAt: at(90, 8) },
    { id: 'emp-caissier', name: 'Moussa', role: 'cashier', pinHash: '5f715112f53f3f161faccd00a1b5e370c2769d3e8fa4a7fb07f2b089400f8b8d', active: true, createdAt: at(90, 8) },
  ];

  const categories: Category[] = CATALOG.map((c, i) => ({ id: `cat-${i + 1}`, name: c.name, color: c.color, position: i }));

  const products: Product[] = [];
  CATALOG.forEach((c, ci) =>
    c.items.forEach(([name, price], ii) => {
      const n = products.length + 1;
      products.push({
        id: `prod-${n}`, name, categoryId: categories[ci].id, salePrice: price, costPrice: costOf(price),
        alertThreshold: 5, favorite: ii < 2, photo: demoProductImage(name), active: true,
        barcodes: [`61${String(n).padStart(11, '0')}`], createdAt: at(90, 8), updatedAt: at(90, 8),
      });
    }),
  );

  const suppliers: Supplier[] = [
    { id: 'sup-1', name: 'Grossiste Central', phone: '77 111 11 11', note: 'Livraison le lundi', createdAt: at(90, 8) },
    { id: 'sup-2', name: 'Boissons & Co', phone: '77 222 22 22', note: '', createdAt: at(90, 8) },
    { id: 'sup-3', name: 'Laiterie du Quartier', phone: '77 333 33 33', note: 'Payer à la livraison', createdAt: at(90, 8) },
  ];

  const movements: StockMovement[] = products.map((p) => ({
    id: id('mv'), productId: p.id, qty: 200 + Math.floor(rand() * 100), type: 'adjustment', refId: null,
    reason: 'Stock initial', employeeId: 'emp-gerante', createdAt: at(90, 7),
  }));

  const purchases: Purchase[] = [];
  const purchaseLines: PurchaseLine[] = [];
  for (const daysAgo of [56, 42, 28, 14]) {
    const purchase: Purchase = {
      id: id('pur'), supplierId: pick(suppliers).id, date: isoDay(daysAgo), total: 0,
      employeeId: 'emp-gerante', createdAt: at(daysAgo, 7),
    };
    for (let k = 0; k < 6; k++) {
      const prod = pick(products);
      const line: PurchaseLine = { id: id('pl'), purchaseId: purchase.id, productId: prod.id, qty: 24, unitCost: prod.costPrice };
      purchaseLines.push(line);
      purchase.total += line.qty * line.unitCost;
      movements.push({
        id: id('mv'), productId: prod.id, qty: line.qty, type: 'purchase', refId: purchase.id, reason: null,
        employeeId: 'emp-gerante', createdAt: at(daysAgo, 7),
      });
    }
    purchases.push(purchase);
  }

  const sales: Sale[] = [];
  const saleLines: SaleLine[] = [];
  const payments: Payment[] = [];
  const cashSessions: CashSession[] = [];
  const operators = ['orange', 'wave', 'mtn'];
  let ticket = 1;

  for (let daysAgo = 60; daysAgo >= 1; daysAgo--) {
    const session: CashSession = {
      id: id('ses'), openedAt: at(daysAgo, 8), openedById: 'emp-caissier', openingFloat: 10000,
      closedAt: at(daysAgo, 21), closedById: 'emp-caissier', expectedCash: 0, countedCash: 0,
    };
    let cash = 0;
    const count = 15 + Math.floor(rand() * 20);
    for (let k = 0; k < count; k++) {
      const createdAt = at(daysAgo, 8 + Math.floor(rand() * 13), Math.floor(rand() * 60));
      const employeeId = rand() < 0.7 ? 'emp-caissier' : 'emp-gerante';
      const sale: Sale = {
        id: id('sale'), ticketNumber: formatTicketNumber('C1', ticket++), sessionId: session.id, employeeId,
        total: 0, status: 'completed', createdAt, voidedAt: null, voidedById: null, voidReason: null,
      };
      const used = new Set<string>();
      const lineCount = 1 + Math.floor(rand() * 4);
      const lines: SaleLine[] = [];
      for (let j = 0; j < lineCount; j++) {
        const prod = pick(products);
        if (used.has(prod.id)) continue;
        used.add(prod.id);
        const qty = 1 + Math.floor(rand() * 3);
        lines.push({ id: id('sl'), saleId: sale.id, productId: prod.id, label: prod.name, qty, unitPrice: prod.salePrice, unitCost: prod.costPrice });
        movements.push({ id: id('mv'), productId: prod.id, qty: -qty, type: 'sale', refId: sale.id, reason: null, employeeId, createdAt });
        sale.total += qty * prod.salePrice;
      }
      saleLines.push(...lines);

      const paidCash = rand() < 0.7;
      if (paidCash) {
        const received = pick(quickCashAmounts(sale.total));
        payments.push({ id: id('pay'), saleId: sale.id, method: CASH, amount: sale.total, received, change: received - sale.total, reference: null });
      } else {
        payments.push({
          id: id('pay'), saleId: sale.id, method: pick(operators), amount: sale.total, received: null, change: 0,
          reference: `TX${100000 + Math.floor(rand() * 900000)}`,
        });
      }

      if (daysAgo === 2 && k === 3) {
        sale.status = 'voided';
        sale.voidedAt = createdAt;
        sale.voidedById = 'emp-gerante';
        sale.voidReason = 'Erreur de saisie';
        for (const l of lines) {
          movements.push({ id: id('mv'), productId: l.productId as string, qty: l.qty, type: 'void', refId: sale.id, reason: 'Erreur de saisie', employeeId: 'emp-gerante', createdAt });
        }
      } else if (paidCash) {
        cash += sale.total;
      }
      sales.push(sale);
    }
    session.expectedCash = session.openingFloat + cash;
    session.countedCash = session.expectedCash - (daysAgo % 7 === 0 ? 500 : 0);
    cashSessions.push(session);
  }

  const levels = stockLevels(movements);
  products.forEach((p, i) => {
    if (i % 9 !== 0) return;
    const diff = 2 - stockOf(levels, p.id);
    if (diff !== 0) {
      movements.push({ id: id('mv'), productId: p.id, qty: diff, type: 'adjustment', refId: null, reason: 'Correction', employeeId: 'emp-gerante', createdAt: at(1, 21, 30) });
    }
  });

  return {
    version: 1,
    settings: {
      shopName: 'Supérette du Quartier',
      address: 'Rue 10, Quartier Centre',
      phone: '77 000 00 00',
      receiptFooter: 'Merci de votre visite !',
      currencySymbol: 'F',
      operators: [
        { id: 'orange', name: 'Orange Money', color: '#FF7900' },
        { id: 'wave', name: 'Wave', color: '#1DC8F2' },
        { id: 'mtn', name: 'MTN MoMo', color: '#FFCC00' },
      ],
      autoPrint: true,
      deviceName: 'Caisse 1',
      ticketPrefix: 'C1',
      nextTicketNumber: ticket,
      printerName: 'Imprimante démo 58 mm',
    },
    employees,
    categories,
    products,
    suppliers,
    cashSessions,
    sales,
    saleLines,
    payments,
    purchases,
    purchaseLines,
    movements,
    heldCarts: [],
    inventoryDraft: null,
  };
}
