import { buildCloseSession, buildOpenSession, expectedCash, findOpenSession } from '../domain/cashSession';
import { buildInventoryMovements } from '../domain/inventory';
import type { PaymentDraft } from '../domain/payment';
import { hashPin, isValidPin } from '../domain/pin';
import { cleanBarcodes, productFromDraft, validateProduct, type ProductDraft, type ProductErrors } from '../domain/product';
import { buildPurchase, type PurchaseLineDraft } from '../domain/purchase';
import { buildSale, buildVoid, type SaleRecords } from '../domain/sale';
import { averageCost, buildPriceChange, validatePriceChange } from '../domain/pricing';
import { buildAdjustment, stockLevels, stockOf } from '../domain/stock';
import { formatTicketNumber } from '../domain/ticket';
import { isWeighed, unitOf } from '../domain/units';
import type {
  Cart, CashSession, Category, Db, Employee, HeldCart, Id, PriceField, Product, Role, Settings, Supplier,
} from '../domain/types';
import { newId } from './id';
import type { Store } from './store';

const nowIso = () => new Date().toISOString();

export function recordSale(
  store: Store,
  i: { cart: Cart; payments: PaymentDraft[]; employeeId: Id; now?: string },
): SaleRecords {
  const db = store.get();
  const session = findOpenSession(db.cashSessions);
  if (!session) throw new Error('Caisse fermée');
  const records = buildSale({
    cart: i.cart,
    payments: i.payments,
    employeeId: i.employeeId,
    sessionId: session.id,
    ticketNumber: formatTicketNumber(db.settings.ticketPrefix, db.settings.nextTicketNumber),
    now: i.now ?? nowIso(),
    newId,
  });
  store.update((d) => ({
    ...d,
    settings: { ...d.settings, nextTicketNumber: d.settings.nextTicketNumber + 1 },
    sales: [...d.sales, records.sale],
    saleLines: [...d.saleLines, ...records.lines],
    payments: [...d.payments, ...records.payments],
    movements: [...d.movements, ...records.movements],
  }));
  return records;
}

export function voidSale(store: Store, i: { saleId: Id; reason: string; employeeId: Id; now?: string }): void {
  const db = store.get();
  const sale = db.sales.find((s) => s.id === i.saleId);
  if (!sale) throw new Error('Vente introuvable');
  const r = buildVoid({
    sale,
    lines: db.saleLines.filter((l) => l.saleId === sale.id),
    reason: i.reason,
    employeeId: i.employeeId,
    now: i.now ?? nowIso(),
    newId,
  });
  store.update((d) => ({
    ...d,
    sales: d.sales.map((s) => (s.id === sale.id ? r.sale : s)),
    movements: [...d.movements, ...r.movements],
  }));
}

export function openCashSession(store: Store, i: { employeeId: Id; openingFloat: number; now?: string }): CashSession {
  if (findOpenSession(store.get().cashSessions)) throw new Error('Caisse déjà ouverte');
  const session = buildOpenSession({ employeeId: i.employeeId, openingFloat: i.openingFloat, now: i.now ?? nowIso(), newId });
  store.update((d) => ({ ...d, cashSessions: [...d.cashSessions, session] }));
  return session;
}

export function closeCashSession(store: Store, i: { employeeId: Id; countedCash: number; now?: string }): CashSession {
  const db = store.get();
  const open = findOpenSession(db.cashSessions);
  if (!open) throw new Error('Aucune caisse ouverte');
  const closed = buildCloseSession(open, {
    employeeId: i.employeeId,
    countedCash: i.countedCash,
    expected: expectedCash(open, db.sales, db.payments),
    now: i.now ?? nowIso(),
  });
  store.update((d) => ({ ...d, cashSessions: d.cashSessions.map((s) => (s.id === closed.id ? closed : s)) }));
  return closed;
}

export type SaveProductResult = { ok: true; product: Product } | { ok: false; errors: ProductErrors };

export function saveProduct(store: Store, draft: ProductDraft, id: Id | null, now = nowIso()): SaveProductResult {
  const db = store.get();
  const d: ProductDraft = { ...draft, name: draft.name.trim(), barcodes: cleanBarcodes(draft.barcodes) };
  const errors = validateProduct(d, db.products, id);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const existing = id ? db.products.find((p) => p.id === id) : undefined;
  if (existing && unitOf(existing) !== d.unit && db.movements.some((m) => m.productId === existing.id)) {
    return {
      ok: false,
      errors: {
        unit: d.unit === 'kg'
          ? 'Impossible de passer au poids : ce produit a déjà du stock ou des ventes'
          : 'Impossible de repasser à l’unité : ce produit a déjà du stock ou des ventes',
      },
    };
  }
  const product: Product = {
    ...productFromDraft(d),
    // Les prix d'un produit existant ne changent que par « Ajuster » (historique) ou par une livraison.
    ...(existing ? { salePrice: existing.salePrice, costPrice: existing.costPrice, lastSupplierCost: existing.lastSupplierCost } : {}),
    id: existing?.id ?? newId(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  store.update((x) => ({
    ...x,
    products: existing ? x.products.map((p) => (p.id === product.id ? product : p)) : [...x.products, product],
  }));
  return { ok: true, product };
}

export function saveCategory(store: Store, i: { name: string; color: string }, id: Id | null): Category {
  const name = i.name.trim();
  if (!name) throw new Error('Nom obligatoire');
  const db = store.get();
  const existing = id ? db.categories.find((c) => c.id === id) : undefined;
  const category: Category = {
    id: existing?.id ?? newId(),
    name,
    color: i.color,
    position: existing?.position ?? db.categories.length,
  };
  store.update((d) => ({
    ...d,
    categories: existing ? d.categories.map((c) => (c.id === category.id ? category : c)) : [...d.categories, category],
  }));
  return category;
}

export function adjustStock(
  store: Store,
  i: { productId: Id; qty: number; reason: string; employeeId: Id; now?: string },
): void {
  const movement = buildAdjustment({ ...i, now: i.now ?? nowIso(), newId });
  store.update((d) => ({ ...d, movements: [...d.movements, movement] }));
}

export function adjustPrice(
  store: Store,
  i: { productId: Id; field: PriceField; newPrice: number; reason: string; employeeId: Id; now?: string },
): void {
  const now = i.now ?? nowIso();
  const p = store.get().products.find((x) => x.id === i.productId);
  if (!p) throw new Error('Produit introuvable');
  const oldPrice = i.field === 'sale' ? p.salePrice : p.costPrice;
  const error = validatePriceChange(i.field, oldPrice, i.newPrice, i.reason);
  if (error) throw new Error(error);
  const change = buildPriceChange({ ...i, oldPrice, now, newId });
  store.update((d) => ({
    ...d,
    products: d.products.map((x) =>
      x.id === p.id ? { ...x, ...(i.field === 'sale' ? { salePrice: i.newPrice } : { costPrice: i.newPrice }), updatedAt: now } : x,
    ),
    priceChanges: [...(d.priceChanges ?? []), change],
  }));
}

export function saveInventoryDraft(
  store: Store,
  counts: Record<Id, number> | null,
  base: Record<Id, number> | null = null,
): void {
  store.update((d) => ({ ...d, inventoryDraft: counts, inventoryBase: counts ? base : null }));
}

export function applyInventory(store: Store, i: { employeeId: Id; now?: string }): number {
  const db = store.get();
  const movements = buildInventoryMovements(
    db.inventoryDraft ?? {},
    stockLevels(db.movements),
    db.inventoryBase ?? {},
    i.employeeId,
    i.now ?? nowIso(),
    newId,
  );
  store.update((d) => ({ ...d, movements: [...d.movements, ...movements], inventoryDraft: null, inventoryBase: null }));
  return movements.length;
}

export function recordPurchase(
  store: Store,
  i: { supplierId: Id; date: string; lines: PurchaseLineDraft[]; employeeId: Id; now?: string },
) {
  const now = i.now ?? nowIso();
  const lines = i.lines.map((l) => {
    const p = store.get().products.find((x) => x.id === l.productId);
    return p && isWeighed(p) ? { ...l, scale: 1000 } : l;
  });
  const r = buildPurchase({ supplierId: i.supplierId, date: i.date, lines, employeeId: i.employeeId, now, newId });
  const supplier = store.get().suppliers.find((x) => x.id === i.supplierId);
  store.update((d) => {
    // Coût moyen pondéré : le stock restant garde son coût, chaque ligne livrée arrive à son prix.
    const levels = stockLevels(d.movements);
    const costs = new Map<Id, { cost: number; stock: number; last: number }>();
    for (const l of r.lines) {
      const p = d.products.find((x) => x.id === l.productId);
      if (!p) continue;
      const cur = costs.get(p.id) ?? { cost: p.costPrice, stock: stockOf(levels, p.id), last: p.costPrice };
      costs.set(p.id, { cost: averageCost(cur.stock, cur.cost, l.qty, l.unitCost), stock: Math.max(cur.stock, 0) + l.qty, last: l.unitCost });
    }
    const changes = d.products.flatMap((p) => {
      const c = costs.get(p.id);
      if (!c || c.cost === p.costPrice) return [];
      return [buildPriceChange({
        productId: p.id, field: 'cost', oldPrice: p.costPrice, newPrice: c.cost,
        reason: `Livraison — ${supplier?.name ?? 'fournisseur'}`, refId: r.purchase.id, employeeId: i.employeeId, now, newId,
      })];
    });
    return {
      ...d,
      purchases: [...d.purchases, r.purchase],
      purchaseLines: [...d.purchaseLines, ...r.lines],
      movements: [...d.movements, ...r.movements],
      products: d.products.map((p) => {
        const c = costs.get(p.id);
        return c === undefined ? p : { ...p, costPrice: c.cost, lastSupplierCost: c.last, updatedAt: now };
      }),
      priceChanges: [...(d.priceChanges ?? []), ...changes],
    };
  });
  return r;
}

export function saveSupplier(
  store: Store,
  i: { name: string; phone: string; note: string },
  id: Id | null,
  now = nowIso(),
): Supplier {
  const name = i.name.trim();
  if (!name) throw new Error('Nom obligatoire');
  const existing = id ? store.get().suppliers.find((s) => s.id === id) : undefined;
  const supplier: Supplier = {
    id: existing?.id ?? newId(),
    name,
    phone: i.phone.trim(),
    note: i.note.trim(),
    createdAt: existing?.createdAt ?? now,
  };
  store.update((d) => ({
    ...d,
    suppliers: existing ? d.suppliers.map((s) => (s.id === supplier.id ? supplier : s)) : [...d.suppliers, supplier],
  }));
  return supplier;
}

export function holdCart(store: Store, cart: Cart, label: string, now = nowIso()): HeldCart {
  if (cart.lines.length === 0) throw new Error('Panier vide');
  const held: HeldCart = {
    id: newId(),
    label: label.trim() || `Panier ${store.get().heldCarts.length + 1}`,
    createdAt: now,
    cart,
  };
  store.update((d) => ({ ...d, heldCarts: [...d.heldCarts, held] }));
  return held;
}

export function resumeHeldCart(store: Store, id: Id): Cart {
  const held = store.get().heldCarts.find((h) => h.id === id);
  if (!held) throw new Error('Panier introuvable');
  store.update((d) => ({ ...d, heldCarts: d.heldCarts.filter((h) => h.id !== id) }));
  return held.cart;
}

export function deleteHeldCart(store: Store, id: Id): void {
  store.update((d) => ({ ...d, heldCarts: d.heldCarts.filter((h) => h.id !== id) }));
}

export function updateSettings(store: Store, patch: Partial<Settings>): void {
  store.update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
}

export async function saveEmployee(
  store: Store,
  i: { name: string; role: Role; pin: string; active: boolean },
  id: Id | null,
  now = nowIso(),
): Promise<Employee> {
  const name = i.name.trim();
  if (!name) throw new Error('Nom obligatoire');
  const db = store.get();
  const existing = id ? db.employees.find((e) => e.id === id) : undefined;
  if ((!existing && i.pin === '') || (i.pin !== '' && !isValidPin(i.pin))) {
    throw new Error('Le PIN doit contenir 4 chiffres');
  }
  const employeeId = existing?.id ?? newId();
  const pinHash = i.pin !== '' ? await hashPin(employeeId, i.pin) : undefined;
  // Relire l'état après l'attente : une écriture concurrente ne doit pas être perdue.
  const fresh = store.get();
  const current = fresh.employees.find((e) => e.id === employeeId);
  const employee: Employee = {
    id: employeeId,
    name,
    role: i.role,
    pinHash: pinHash ?? (current ?? (existing as Employee)).pinHash,
    active: i.active,
    createdAt: existing?.createdAt ?? now,
  };
  const after = current
    ? fresh.employees.map((e) => (e.id === employeeId ? employee : e))
    : [...fresh.employees, employee];
  if (!after.some((e) => e.active && e.role === 'manager')) throw new Error('Il faut au moins une gérante active');
  store.update((d) => ({ ...d, employees: after }));
  return employee;
}

export function replaceDb(store: Store, db: Db): void {
  store.update(() => db);
}
