export type Id = string;
export type Role = 'manager' | 'cashier';

export const CASH = 'cash';

export interface MobileMoneyOperator {
  id: Id;
  name: string;
  color: string;
}

export interface Settings {
  shopName: string;
  address: string;
  phone: string;
  receiptFooter: string;
  currencySymbol: string;
  operators: MobileMoneyOperator[];
  autoPrint: boolean;
  deviceName: string;
  ticketPrefix: string;
  nextTicketNumber: number;
  printerName: string | null;
}

export interface Employee {
  id: Id;
  name: string;
  role: Role;
  pinHash: string;
  active: boolean;
  createdAt: string;
}

export interface Category {
  id: Id;
  name: string;
  color: string;
  position: number;
}

export type ProductUnit = 'piece' | 'kg';

export interface Pack {
  id: Id;
  label: string;
  size: number;
  price: number;
  barcode: string | null;
}

export interface Product {
  id: Id;
  name: string;
  categoryId: Id;
  salePrice: number;
  /** Prix d'achat retenu pour la marge : coût moyen pondéré du stock. */
  costPrice: number;
  /** Dernier prix payé au fournisseur (information). */
  lastSupplierCost?: number;
  alertThreshold: number;
  favorite: boolean;
  photo: string | null;
  active: boolean;
  barcodes: string[];
  /** Nom commun des formats d'un même produit (ex. « Eau AWA ») ; absent/null = pas de variantes. */
  groupName?: string | null;
  /** Libellé du format (ex. « 1,5 L »). */
  variantLabel?: string | null;
  /** 'kg' = vendu au poids : prix par kg, stock en grammes. Défaut 'piece'. */
  unit?: ProductUnit;
  /** Ventes en paquet ; le stock reste en unités. */
  packs?: Pack[];
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: Id;
  name: string;
  phone: string;
  note: string;
  createdAt: string;
}

export interface CashSession {
  id: Id;
  openedAt: string;
  openedById: Id;
  openingFloat: number;
  closedAt: string | null;
  closedById: Id | null;
  expectedCash: number | null;
  countedCash: number | null;
}

export type SaleStatus = 'completed' | 'voided';

export interface Sale {
  id: Id;
  ticketNumber: string;
  sessionId: Id;
  employeeId: Id;
  total: number;
  status: SaleStatus;
  createdAt: string;
  voidedAt: string | null;
  voidedById: Id | null;
  voidReason: string | null;
}

export interface SaleLine {
  id: Id;
  saleId: Id;
  productId: Id | null;
  label: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  /** Unités de stock retirées par quantité (1, taille du paquet, ou grammes). Défaut 1. */
  stockUnits?: number;
}

export interface Payment {
  id: Id;
  saleId: Id;
  method: string;
  amount: number;
  received: number | null;
  change: number;
  reference: string | null;
}

export interface Purchase {
  id: Id;
  supplierId: Id;
  date: string;
  total: number;
  employeeId: Id;
  createdAt: string;
}

export interface PurchaseLine {
  id: Id;
  purchaseId: Id;
  productId: Id;
  qty: number;
  unitCost: number;
}

export type MovementType = 'sale' | 'void' | 'purchase' | 'adjustment' | 'inventory';

export interface StockMovement {
  id: Id;
  productId: Id;
  qty: number;
  type: MovementType;
  refId: Id | null;
  reason: string | null;
  employeeId: Id;
  createdAt: string;
}

export type PriceField = 'sale' | 'cost';

/** Historique des prix : chaque ajustement manuel ou changement de coût à la livraison. */
export interface PriceChange {
  id: Id;
  productId: Id;
  field: PriceField;
  oldPrice: number;
  newPrice: number;
  reason: string;
  /** Achat à l'origine du changement (livraison), sinon null. */
  refId: Id | null;
  employeeId: Id;
  createdAt: string;
}

export interface CartLine {
  productId: Id | null;
  label: string;
  unitPrice: number;
  unitCost: number;
  qty: number;
  /** Unités de stock retirées par quantité (1, taille du paquet, ou grammes). Défaut 1. */
  stockUnits?: number;
  /** Ligne pesée (quantité non modifiable, on ressaisit le poids). */
  weighed?: boolean;
}

export interface Cart {
  lines: CartLine[];
}

export interface HeldCart {
  id: Id;
  label: string;
  createdAt: string;
  cart: Cart;
}

export interface Db {
  version: 1;
  settings: Settings;
  employees: Employee[];
  categories: Category[];
  products: Product[];
  suppliers: Supplier[];
  cashSessions: CashSession[];
  sales: Sale[];
  saleLines: SaleLine[];
  payments: Payment[];
  purchases: Purchase[];
  purchaseLines: PurchaseLine[];
  movements: StockMovement[];
  heldCarts: HeldCart[];
  inventoryDraft: Record<Id, number> | null;
  /** Stock système de chaque produit au moment où il a été compté (absent dans les anciens brouillons). */
  inventoryBase?: Record<Id, number> | null;
  /** Historique des prix (absent dans les anciennes données). */
  priceChanges?: PriceChange[];
}
