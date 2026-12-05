# Phase 1 — Design de l'application de caisse : plan de mise en œuvre

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construire tous les écrans de la caisse (React, navigateur) avec des données de démonstration, une base locale en mémoire persistée dans le navigateur, et un scan et une impression simulés, pour valider le design sur tablette et téléphone avant la phase 2.

**Architecture:** Les règles métier sont des fonctions pures dans `src/domain/` (testées en premier). Une base en mémoire (`src/data/store.ts`) contient toutes les tables de la spec §5.2 et est sauvegardée dans `localStorage`. Toutes les écritures passent par `src/data/actions.ts`, qui appelle les fonctions du domaine. Les écrans (`src/features/*`) lisent la base via `useDb()` et écrivent via les actions. Le scan et l'imprimante passent par `src/devices/`, avec des versions simulées (boîtes de dialogue). La phase 2 remplacera `store.ts` par SQLite + synchronisation Supabase sans toucher au domaine.

**Tech Stack:** React 18, TypeScript 5.6, Vite 6, react-router-dom 7, lucide-react (icônes), Vitest 5 + Testing Library + jsdom. Aucune autre dépendance.

**Spec:** `docs/superpowers/specs/2026-12-05-superette-caisse-design.md`

## Global Constraints

- Projet : `~/Documents/superette` (dépôt git déjà initialisé, branche `main`). Node : `/Users/macbookm2pro/.local/node/bin` (Node 26). Préfixer les commandes par `export PATH=/Users/macbookm2pro/.local/node/bin:$PATH &&`.
- Interface entièrement en **français**.
- Montants : **entiers** dans la plus petite unité de la monnaie (FCFA, sans décimales). Jamais de nombre à virgule pour l'argent. Affichage `12 500 F` (symbole de `settings.currencySymbol`, défaut `F`).
- Stock d'un produit = **somme de ses mouvements** (`movements`). Aucune colonne « quantité » modifiable.
- Les ventes, lignes, paiements, achats et mouvements sont **ajoutés, jamais modifiés** — seule exception : une vente passe au statut `voided` lors d'une annulation.
- Toutes les écritures d'une vente se font en **un seul** `store.update` (tout ou rien).
- `sale_lines` garde le **prix d'achat au moment de la vente** (`unitCost`).
- Numéros de ticket : `<préfixe>-<compteur sur 6 chiffres>`, ex. `C1-000123`.
- Rôles : **gérante** (`manager`) = tout ; **caissier** (`cashier`) = caisse, ses ventes, ouverture/clôture de caisse. Le caissier ne voit ni prix d'achat ni marges et ne peut annuler une vente qu'avec le PIN d'une gérante.
- PIN : 4 chiffres, stocké haché (SHA-256 de `<employeeId>:<pin>`).
- Mise en page de référence : `docs/references/*.png`. Identité visuelle propre (couleur principale verte `#0E7A4F`), **sans** reprendre la marque de l'éditeur des captures.
- Tablette (≥ 768 px de large) : barre de navigation verticale à gauche. Téléphone (< 768 px) : barre d'onglets en bas, panier en volet.
- Écarts assumés par rapport à la spec, propres à la phase 1 : base en mémoire + `localStorage` au lieu de SQLite ; codes-barres stockés dans `product.barcodes` (la table `product_barcodes` arrive en phase 2) ; un seul appareil ; indicateur de synchronisation affichant « Mode démo » ; pas de Supabase.

## Review Focus

1. **Saisie de montants vides, nuls, négatifs ou non entiers** (pavé numérique, formulaires produit/achat/ajustement) → refusée avec un message, rien n'est enregistré. Tests : Task 3 (`cashPayment`, `mobilePayment`), Task 5 (`validateProduct`, `purchaseLineError`), Task 4 (`buildAdjustment`), Task 10 (`AmountDialog`).
2. **Double appui sur « Terminer la vente »** → une seule vente enregistrée. Test : Task 14 (`PaymentSheet` appelle `onDone` une seule fois).
3. **Vente d'un produit à stock 0** → autorisée ; le stock devient négatif et le produit apparaît « à commander ». Test : Task 8 (`recordSale` sur stock nul).
4. **Code-barres déjà attribué à un autre produit** → enregistrement refusé avec le nom du produit en conflit. Test : Task 5 (`validateProduct`).
5. **`localStorage` plein ou indisponible** (navigation privée, quota) → l'application continue de fonctionner en mémoire. Test : Task 8 (`createStore` avec `setItem` qui lève une exception).

## Structure des fichiers

```
superette/
  package.json, tsconfig.json, vite.config.ts, index.html, .gitignore
  .claude/launch.json                 serveur de dev pour l'aperçu
  src/
    main.tsx                          création du store + rendu
    App.tsx                           fournisseurs + porte d'entrée (PIN) + routes
    test/setup.ts                     jest-dom, crypto, nettoyage localStorage
    domain/                           fonctions pures, aucune dépendance React
      types.ts money.ts ticket.ts search.ts permissions.ts pin.ts
      cart.ts cash.ts payment.ts sale.ts stock.ts inventory.ts
      purchase.ts cashSession.ts product.ts reports.ts receipt.ts
    data/
      id.ts store.ts StoreContext.tsx actions.ts labels.ts
    demo/seed.ts                      ~100 produits, 60 jours de ventes
    devices/
      types.ts DevicesProvider.tsx printing.ts
      ScanSimulatorDialog.tsx ReceiptPreviewDialog.tsx
    ui/                               briques visuelles communes
      theme.css ui.css Button.tsx Modal.tsx Numpad.tsx AmountDialog.tsx
      Tabs.tsx KpiTile.tsx Toast.tsx Field.tsx image.ts
    app/
      AuthContext.tsx PinLock.tsx PosCartContext.tsx AppShell.tsx
      NavRail.tsx RequirePermission.tsx PlusScreen.tsx routes.tsx shell.css
    features/
      pos/ payment/ cash-session/ sales/ products/ stock/
      purchases/ reports/ settings/
```

Chaque fichier `*.ts(x)` de `domain/` a son test `*.test.ts` à côté.

---

### Task 1: Squelette du projet

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `.claude/launch.json`, `src/main.tsx`, `src/App.tsx`, `src/test/setup.ts`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: commandes `npm test`, `npm run typecheck`, `npm run dev` (port 5180) ; composant `App` (remplacé en Task 12).

- [ ] **Step 1: Créer `package.json`**

```json
{
  "name": "superette",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "lucide-react": "^0.460.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^7.18.7"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.1.0",
    "@testing-library/user-event": "^14.5.2",
    "@types/node": "^22.10.1",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    "jsdom": "^25.0.1",
    "typescript": "~5.6.3",
    "vite": "^6.0.3",
    "vitest": "^5.1.2"
  }
}
```

- [ ] **Step 2: Créer `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`**

`tsconfig.json` :
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vite/client", "vitest/globals", "@testing-library/jest-dom", "node"]
  },
  "include": ["src", "vite.config.ts"]
}
```

`vite.config.ts` :
```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5180, strictPort: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
```

`index.html` :
```html
<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#0E7A4F" />
    <title>Caisse</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`.gitignore` :
```
node_modules
dist
.DS_Store
*.tsbuildinfo
```

- [ ] **Step 3: Créer `.claude/launch.json`**

```json
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "superette-dev",
      "runtimeExecutable": "/Users/macbookm2pro/.local/node/bin/node",
      "runtimeArgs": ["/Users/macbookm2pro/Documents/superette/node_modules/vite/bin/vite.js", "/Users/macbookm2pro/Documents/superette", "--port", "5180", "--strictPort"],
      "port": 5180
    }
  ]
}
```

- [ ] **Step 4: Écrire le test qui échoue — `src/App.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react';
import { App } from './App';

test("affiche le nom de l'application", () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Caisse' })).toBeInTheDocument();
});
```

Et `src/test/setup.ts` :
```ts
import '@testing-library/jest-dom/vitest';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
}

afterEach(() => {
  localStorage.clear();
});
```

- [ ] **Step 5: Installer et vérifier que le test échoue**

Run: `export PATH=/Users/macbookm2pro/.local/node/bin:$PATH && cd ~/Documents/superette && npm install && npx vitest run src/App.test.tsx`
Expected: FAIL — `Failed to resolve import "./App"`.

- [ ] **Step 6: Implémentation minimale**

`src/App.tsx` :
```tsx
export function App() {
  return <h1>Caisse</h1>;
}
```

`src/main.tsx` :
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- [ ] **Step 7: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: 1 test PASS, aucune erreur TypeScript.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: squelette React + Vite + Vitest"
```

---

### Task 2: Domaine — types, montants, tickets, recherche, permissions, PIN

**Files:**
- Create: `src/domain/types.ts`, `src/domain/money.ts`, `src/domain/ticket.ts`, `src/domain/search.ts`, `src/domain/permissions.ts`, `src/domain/pin.ts`
- Test: `src/domain/money.test.ts`, `src/domain/ticket.test.ts`, `src/domain/search.test.ts`, `src/domain/permissions.test.ts`, `src/domain/pin.test.ts`

**Interfaces:**
- Produces (utilisés par toutes les tâches suivantes) :
  - `types.ts` : tous les types d'entités ci-dessous + `CASH = 'cash'`.
  - `formatMoney(amount: number, symbol?: string): string` → `"12 500 F"`.
  - `formatTicketNumber(prefix: string, n: number): string` → `"C1-000123"`.
  - `normalize(s: string): string`, `matchesProduct(p: Pick<Product,'name'|'barcodes'>, query: string): boolean`, `findByBarcode(products: Product[], code: string): Product | null`.
  - `type Action`, `can(role: Role, action: Action): boolean`.
  - `hashPin(employeeId: string, pin: string): Promise<string>`, `verifyPin(e: Pick<Employee,'id'|'pinHash'>, pin: string): Promise<boolean>`, `isValidPin(pin: string): boolean`.

- [ ] **Step 1: Créer `src/domain/types.ts`** (pas de test : uniquement des types)

```ts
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

export interface Product {
  id: Id;
  name: string;
  categoryId: Id;
  salePrice: number;
  costPrice: number;
  alertThreshold: number;
  favorite: boolean;
  photo: string | null;
  active: boolean;
  barcodes: string[];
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

export interface CartLine {
  productId: Id | null;
  label: string;
  unitPrice: number;
  unitCost: number;
  qty: number;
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
}
```

- [ ] **Step 2: Écrire les tests qui échouent**

`src/domain/money.test.ts` :
```ts
import { formatMoney } from './money';

test('groupe les milliers et ajoute le symbole', () => {
  expect(formatMoney(12500)).toBe('12 500 F');
  expect(formatMoney(1250000)).toBe('1 250 000 F');
  expect(formatMoney(0)).toBe('0 F');
  expect(formatMoney(400, 'FCFA')).toBe('400 FCFA');
});

test('montants négatifs', () => {
  expect(formatMoney(-2500)).toBe('-2 500 F');
});
```

`src/domain/ticket.test.ts` :
```ts
import { formatTicketNumber } from './ticket';

test('préfixe + compteur sur 6 chiffres', () => {
  expect(formatTicketNumber('C1', 123)).toBe('C1-000123');
  expect(formatTicketNumber('C2', 1234567)).toBe('C2-1234567');
});
```

`src/domain/search.test.ts` :
```ts
import { findByBarcode, matchesProduct, normalize } from './search';
import type { Product } from './types';

const p = (over: Partial<Product>): Product => ({
  id: 'p1', name: 'Café soluble 50 g', categoryId: 'c1', salePrice: 1500, costPrice: 1200,
  alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: ['6100000000017'],
  createdAt: '', updatedAt: '', ...over,
});

test('normalize retire accents et majuscules', () => {
  expect(normalize('  Café SOLUBLE ')).toBe('cafe soluble');
});

test('recherche par mots, sans accents, dans le désordre', () => {
  expect(matchesProduct(p({}), 'cafe')).toBe(true);
  expect(matchesProduct(p({}), 'soluble caf')).toBe(true);
  expect(matchesProduct(p({}), 'thé')).toBe(false);
  expect(matchesProduct(p({}), '')).toBe(true);
});

test('recherche par début de code-barres', () => {
  expect(matchesProduct(p({}), '610000')).toBe(true);
});

test('findByBarcode ignore les produits archivés', () => {
  const products = [p({ id: 'a', active: false }), p({ id: 'b', barcodes: ['999'] })];
  expect(findByBarcode(products, '6100000000017')).toBeNull();
  expect(findByBarcode(products, ' 999 ')?.id).toBe('b');
});
```

`src/domain/permissions.test.ts` :
```ts
import { can } from './permissions';

test('la gérante peut tout faire', () => {
  expect(can('manager', 'settings')).toBe(true);
  expect(can('manager', 'costs.view')).toBe(true);
});

test('le caissier ne peut que la caisse et ses ventes', () => {
  expect(can('cashier', 'pos')).toBe(true);
  expect(can('cashier', 'sales.view')).toBe(true);
  expect(can('cashier', 'sales.viewAll')).toBe(false);
  expect(can('cashier', 'sales.void')).toBe(false);
  expect(can('cashier', 'costs.view')).toBe(false);
  expect(can('cashier', 'products.edit')).toBe(false);
  expect(can('cashier', 'reports')).toBe(false);
});
```

`src/domain/pin.test.ts` :
```ts
import { hashPin, isValidPin, verifyPin } from './pin';

test('hash SHA-256 de "<id>:<pin>" en hexadécimal', async () => {
  expect(await hashPin('emp-gerante', '1234')).toBe(
    '96c699407d76b947b03c2f9eaccb3743603f135ea61d81828a281f8d76e6ec60',
  );
});

test('verifyPin', async () => {
  const e = { id: 'emp-gerante', pinHash: await hashPin('emp-gerante', '1234') };
  expect(await verifyPin(e, '1234')).toBe(true);
  expect(await verifyPin(e, '4321')).toBe(false);
  expect(await verifyPin(e, '12a4')).toBe(false);
});

test('isValidPin : exactement 4 chiffres', () => {
  expect(isValidPin('0000')).toBe(true);
  expect(isValidPin('123')).toBe(false);
  expect(isValidPin('12345')).toBe(false);
});
```

- [ ] **Step 3: Vérifier qu'ils échouent**

Run: `npx vitest run src/domain`
Expected: FAIL — modules introuvables.

- [ ] **Step 4: Implémenter**

`src/domain/money.ts` :
```ts
export function formatMoney(amount: number, symbol = 'F'): string {
  const sign = amount < 0 ? '-' : '';
  const digits = Math.abs(Math.round(amount))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${digits} ${symbol}`;
}
```

`src/domain/ticket.ts` :
```ts
export function formatTicketNumber(prefix: string, n: number): string {
  return `${prefix}-${String(n).padStart(6, '0')}`;
}
```

`src/domain/search.ts` :
```ts
import type { Product } from './types';

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export function matchesProduct(p: Pick<Product, 'name' | 'barcodes'>, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  if (p.barcodes.some((b) => b.startsWith(q))) return true;
  const name = normalize(p.name);
  return q.split(/\s+/).every((word) => name.includes(word));
}

export function findByBarcode(products: Product[], code: string): Product | null {
  const c = code.trim();
  return products.find((p) => p.active && p.barcodes.includes(c)) ?? null;
}
```

`src/domain/permissions.ts` :
```ts
import type { Role } from './types';

export type Action =
  | 'pos'
  | 'sales.view'
  | 'sales.viewAll'
  | 'sales.void'
  | 'products.edit'
  | 'costs.view'
  | 'stock.view'
  | 'stock.adjust'
  | 'purchases'
  | 'reports'
  | 'settings';

const CASHIER_ACTIONS: readonly Action[] = ['pos', 'sales.view'];

export function can(role: Role, action: Action): boolean {
  return role === 'manager' || CASHIER_ACTIONS.includes(action);
}
```

`src/domain/pin.ts` :
```ts
import type { Employee } from './types';

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export async function hashPin(employeeId: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`${employeeId}:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyPin(e: Pick<Employee, 'id' | 'pinHash'>, pin: string): Promise<boolean> {
  if (!isValidPin(pin)) return false;
  return (await hashPin(e.id, pin)) === e.pinHash;
}
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run src/domain && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(domain): types, montants, tickets, recherche, permissions, PIN"
```

---

### Task 3: Domaine — panier, montants rapides, paiements

**Files:**
- Create: `src/domain/cart.ts`, `src/domain/cash.ts`, `src/domain/payment.ts`
- Test: `src/domain/cart.test.ts`, `src/domain/cash.test.ts`, `src/domain/payment.test.ts`

**Interfaces:**
- Consumes: `Cart`, `CartLine`, `Product`, `CASH` (Task 2).
- Produces:
  - `emptyCart: Cart`, `addProduct(cart, p: Pick<Product,'id'|'name'|'salePrice'|'costPrice'>): Cart`, `addCustomLine(cart, label: string, amount: number): Cart`, `setQty(cart, index: number, qty: number): Cart`, `removeLine(cart, index: number): Cart`, `lineTotal(l: CartLine): number`, `cartTotal(cart): number`, `cartCount(cart): number`.
  - `quickCashAmounts(total: number): number[]`.
  - `interface PaymentDraft { method: string; amount: number; received: number | null; reference: string | null }`, `paidAmount(ps)`, `remainingDue(total, ps)`, `isCovered(total, ps)`, `cashPayment(remaining, received): PaymentDraft | null`, `mobilePayment(operatorId, remaining, amount, reference): PaymentDraft | null`, `changeOf(p)`, `totalChange(ps)`.

- [ ] **Step 1: Écrire les tests qui échouent**

`src/domain/cart.test.ts` :
```ts
import { addCustomLine, addProduct, cartCount, cartTotal, emptyCart, removeLine, setQty } from './cart';

const coca = { id: 'coca', name: 'Coca-Cola 33 cl', salePrice: 400, costPrice: 300 };
const riz = { id: 'riz', name: 'Riz 1 kg', salePrice: 900, costPrice: 700 };

test('ajouter deux fois le même produit augmente la quantité', () => {
  const c = addProduct(addProduct(emptyCart, coca), coca);
  expect(c.lines).toHaveLength(1);
  expect(c.lines[0].qty).toBe(2);
  expect(cartTotal(c)).toBe(800);
});

test('total et nombre d’articles', () => {
  const c = addProduct(addProduct(addProduct(emptyCart, coca), coca), riz);
  expect(cartTotal(c)).toBe(1700);
  expect(cartCount(c)).toBe(3);
});

test('setQty à 0 retire la ligne ; valeur non entière ignorée', () => {
  const c = addProduct(emptyCart, coca);
  expect(setQty(c, 0, 5).lines[0].qty).toBe(5);
  expect(setQty(c, 0, 0).lines).toHaveLength(0);
  expect(setQty(c, 0, 1.5)).toBe(c);
  expect(setQty(c, 3, 2)).toBe(c);
});

test('removeLine', () => {
  const c = addProduct(addProduct(emptyCart, coca), riz);
  expect(removeLine(c, 0).lines.map((l) => l.productId)).toEqual(['riz']);
});

test('vente libre : montant entier positif et libellé', () => {
  const c = addCustomLine(emptyCart, ' Sachet glace ', 250);
  expect(c.lines[0]).toEqual({ productId: null, label: 'Sachet glace', unitPrice: 250, unitCost: 0, qty: 1 });
  expect(addCustomLine(emptyCart, 'x', 0)).toBe(emptyCart);
  expect(addCustomLine(emptyCart, 'x', 12.5)).toBe(emptyCart);
  expect(addCustomLine(emptyCart, '  ', 100).lines[0].label).toBe('Vente libre');
});
```

`src/domain/cash.test.ts` :
```ts
import { quickCashAmounts } from './cash';

test('montant exact puis multiples supérieurs de 1 000, 5 000, 10 000', () => {
  expect(quickCashAmounts(12500)).toEqual([12500, 13000, 15000, 20000]);
  expect(quickCashAmounts(10000)).toEqual([10000, 11000, 15000, 20000]);
  expect(quickCashAmounts(400)).toEqual([400, 1000, 5000, 10000]);
});

test('pas de doublons', () => {
  expect(quickCashAmounts(4500)).toEqual([4500, 5000, 10000]);
});

test('montant nul : aucune proposition', () => {
  expect(quickCashAmounts(0)).toEqual([]);
});
```

`src/domain/payment.test.ts` :
```ts
import {
  cashPayment, changeOf, isCovered, mobilePayment, paidAmount, remainingDue, totalChange,
} from './payment';

test('espèces : rendu de monnaie', () => {
  const p = cashPayment(12500, 20000)!;
  expect(p).toEqual({ method: 'cash', amount: 12500, received: 20000, reference: null });
  expect(changeOf(p)).toBe(7500);
});

test('espèces partielles puis Mobile Money', () => {
  const cash = cashPayment(12500, 5000)!;
  expect(cash.amount).toBe(5000);
  expect(remainingDue(12500, [cash])).toBe(7500);
  const wave = mobilePayment('wave', 7500, 7500, ' TX123 ')!;
  expect(wave).toEqual({ method: 'wave', amount: 7500, received: null, reference: 'TX123' });
  expect(isCovered(12500, [cash, wave])).toBe(true);
  expect(paidAmount([cash, wave])).toBe(12500);
  expect(totalChange([cash, wave])).toBe(0);
});

test('saisies invalides refusées', () => {
  expect(cashPayment(1000, 0)).toBeNull();
  expect(cashPayment(1000, -500)).toBeNull();
  expect(cashPayment(1000, 99.5)).toBeNull();
  expect(cashPayment(0, 1000)).toBeNull();
  expect(mobilePayment('wave', 1000, 1500, '')).toBeNull();
  expect(mobilePayment('wave', 1000, 0, '')).toBeNull();
  expect(mobilePayment('wave', 1000, 1000, '   ')?.reference).toBeNull();
});

test('isCovered faux pour un total nul ou insuffisant', () => {
  expect(isCovered(0, [])).toBe(false);
  expect(isCovered(1000, [cashPayment(1000, 500)!])).toBe(false);
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `npx vitest run src/domain/cart.test.ts src/domain/cash.test.ts src/domain/payment.test.ts`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implémenter**

`src/domain/cart.ts` :
```ts
import type { Cart, CartLine, Product } from './types';

export const emptyCart: Cart = { lines: [] };

export const lineTotal = (l: CartLine): number => l.unitPrice * l.qty;

export function cartTotal(cart: Cart): number {
  return cart.lines.reduce((sum, l) => sum + lineTotal(l), 0);
}

export function cartCount(cart: Cart): number {
  return cart.lines.reduce((sum, l) => sum + l.qty, 0);
}

export function setQty(cart: Cart, index: number, qty: number): Cart {
  if (index < 0 || index >= cart.lines.length || !Number.isInteger(qty)) return cart;
  if (qty <= 0) return removeLine(cart, index);
  return { lines: cart.lines.map((l, i) => (i === index ? { ...l, qty } : l)) };
}

export function removeLine(cart: Cart, index: number): Cart {
  return { lines: cart.lines.filter((_, i) => i !== index) };
}

export function addProduct(
  cart: Cart,
  p: Pick<Product, 'id' | 'name' | 'salePrice' | 'costPrice'>,
): Cart {
  const index = cart.lines.findIndex((l) => l.productId === p.id);
  if (index >= 0) return setQty(cart, index, cart.lines[index].qty + 1);
  return {
    lines: [
      ...cart.lines,
      { productId: p.id, label: p.name, unitPrice: p.salePrice, unitCost: p.costPrice, qty: 1 },
    ],
  };
}

export function addCustomLine(cart: Cart, label: string, amount: number): Cart {
  if (!Number.isInteger(amount) || amount <= 0) return cart;
  const name = label.trim() || 'Vente libre';
  return { lines: [...cart.lines, { productId: null, label: name, unitPrice: amount, unitCost: 0, qty: 1 }] };
}
```

`src/domain/cash.ts` :
```ts
const STEPS = [1000, 5000, 10000];

export function quickCashAmounts(total: number): number[] {
  if (total <= 0) return [];
  const ups = STEPS.map((s) => (Math.floor(total / s) + 1) * s);
  return [total, ...Array.from(new Set(ups)).filter((v) => v !== total).sort((a, b) => a - b)];
}
```

Note : pour 4 500, les multiples suivants sont 5 000, 5 000 et 10 000 → dédoublonnés en `[4500, 5000, 10000]`.

`src/domain/payment.ts` :
```ts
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
```

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/domain && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(domain): panier, montants rapides en espèces, paiements partagés"
```

---

### Task 4: Domaine — vente, annulation, stock, inventaire

**Files:**
- Create: `src/domain/sale.ts`, `src/domain/stock.ts`, `src/domain/inventory.ts`
- Test: `src/domain/sale.test.ts`, `src/domain/stock.test.ts`, `src/domain/inventory.test.ts`

**Interfaces:**
- Consumes: `cartTotal` (Task 3), `PaymentDraft`, `isCovered`, `changeOf` (Task 3), types (Task 2).
- Produces:
  - `interface SaleInput { cart: Cart; payments: PaymentDraft[]; employeeId: Id; sessionId: Id; ticketNumber: string; now: string; newId: () => Id }`
  - `interface SaleRecords { sale: Sale; lines: SaleLine[]; payments: Payment[]; movements: StockMovement[] }`
  - `buildSale(i: SaleInput): SaleRecords` (lève `'Panier vide'`, `'Paiement insuffisant'`)
  - `interface VoidInput { sale: Sale; lines: SaleLine[]; reason: string; employeeId: Id; now: string; newId: () => Id }`
  - `buildVoid(i: VoidInput): { sale: Sale; movements: StockMovement[] }` (lève `'Vente déjà annulée'`, `'Motif obligatoire'`)
  - `stockLevels(ms: Pick<StockMovement,'productId'|'qty'>[]): Map<Id, number>`, `stockOf(levels, id): number`, `needsRestock(p: Pick<Product,'alertThreshold'>, level: number): boolean`
  - `ADJUSTMENT_REASONS: readonly ['Casse','Périmé','Vol','Correction']`
  - `buildAdjustment(i: { productId: Id; qty: number; reason: string; employeeId: Id; now: string; newId: () => Id }): StockMovement` (lève `'Quantité invalide'`, `'Motif obligatoire'`)
  - `inventoryDiffs(counts: Record<Id, number>, levels: Map<Id, number>): { productId: Id; diff: number }[]`
  - `buildInventoryMovements(counts, levels, employeeId: Id, now: string, newId: () => Id): StockMovement[]`

- [ ] **Step 1: Écrire les tests qui échouent**

`src/domain/sale.test.ts` :
```ts
import { addCustomLine, addProduct, emptyCart } from './cart';
import { cashPayment, mobilePayment } from './payment';
import { buildSale, buildVoid } from './sale';

let n = 0;
const newId = () => `id-${++n}`;
const coca = { id: 'coca', name: 'Coca', salePrice: 400, costPrice: 300 };

function sampleSale() {
  let cart = addProduct(addProduct(emptyCart, coca), coca);
  cart = addCustomLine(cart, 'Glace', 200);
  return buildSale({
    cart,
    payments: [cashPayment(1000, 2000)!],
    employeeId: 'e1', sessionId: 's1', ticketNumber: 'C1-000001',
    now: '2026-12-05T10:00:00.000Z', newId,
  });
}

test('construit vente, lignes, paiements et mouvements', () => {
  const r = sampleSale();
  expect(r.sale).toMatchObject({ total: 1000, status: 'completed', ticketNumber: 'C1-000001', sessionId: 's1' });
  expect(r.lines).toHaveLength(2);
  expect(r.lines[0]).toMatchObject({ productId: 'coca', qty: 2, unitPrice: 400, unitCost: 300, saleId: r.sale.id });
  expect(r.payments[0]).toMatchObject({ method: 'cash', amount: 1000, received: 2000, change: 1000 });
  expect(r.movements).toEqual([
    expect.objectContaining({ productId: 'coca', qty: -2, type: 'sale', refId: r.sale.id }),
  ]);
});

test('refuse panier vide et paiement insuffisant', () => {
  const base = { employeeId: 'e1', sessionId: 's1', ticketNumber: 'T', now: '', newId };
  expect(() => buildSale({ ...base, cart: emptyCart, payments: [] })).toThrow('Panier vide');
  const cart = addProduct(emptyCart, coca);
  expect(() => buildSale({ ...base, cart, payments: [mobilePayment('wave', 400, 100, '')!] })).toThrow(
    'Paiement insuffisant',
  );
});

test('annulation : statut, motif et remise en stock', () => {
  const r = sampleSale();
  const v = buildVoid({ sale: r.sale, lines: r.lines, reason: ' Erreur de caisse ', employeeId: 'm1', now: 'T2', newId });
  expect(v.sale).toMatchObject({ status: 'voided', voidReason: 'Erreur de caisse', voidedById: 'm1', voidedAt: 'T2' });
  expect(v.movements).toEqual([expect.objectContaining({ productId: 'coca', qty: 2, type: 'void', refId: r.sale.id })]);
});

test('annulation refusée deux fois ou sans motif', () => {
  const r = sampleSale();
  expect(() => buildVoid({ sale: r.sale, lines: r.lines, reason: '  ', employeeId: 'm1', now: '', newId })).toThrow(
    'Motif obligatoire',
  );
  const v = buildVoid({ sale: r.sale, lines: r.lines, reason: 'x', employeeId: 'm1', now: '', newId });
  expect(() => buildVoid({ sale: v.sale, lines: r.lines, reason: 'x', employeeId: 'm1', now: '', newId })).toThrow(
    'Vente déjà annulée',
  );
});
```

`src/domain/stock.test.ts` :
```ts
import { buildAdjustment, needsRestock, stockLevels, stockOf } from './stock';

test('le stock est la somme des mouvements', () => {
  const levels = stockLevels([
    { productId: 'a', qty: 10 },
    { productId: 'a', qty: -1 },
    { productId: 'a', qty: -1 },
    { productId: 'b', qty: -3 },
  ]);
  expect(stockOf(levels, 'a')).toBe(8);
  expect(stockOf(levels, 'b')).toBe(-3);
  expect(stockOf(levels, 'inconnu')).toBe(0);
});

test('alerte quand le stock est au seuil ou en dessous', () => {
  expect(needsRestock({ alertThreshold: 5 }, 5)).toBe(true);
  expect(needsRestock({ alertThreshold: 5 }, 6)).toBe(false);
  expect(needsRestock({ alertThreshold: 0 }, -2)).toBe(true);
});

test('ajustement : quantité entière non nulle et motif', () => {
  const newId = () => 'm1';
  const m = buildAdjustment({ productId: 'a', qty: -2, reason: 'Casse', employeeId: 'e', now: 'T', newId });
  expect(m).toEqual({ id: 'm1', productId: 'a', qty: -2, type: 'adjustment', refId: null, reason: 'Casse', employeeId: 'e', createdAt: 'T' });
  expect(() => buildAdjustment({ productId: 'a', qty: 0, reason: 'Casse', employeeId: 'e', now: 'T', newId })).toThrow('Quantité invalide');
  expect(() => buildAdjustment({ productId: 'a', qty: 1.5, reason: 'Casse', employeeId: 'e', now: 'T', newId })).toThrow('Quantité invalide');
  expect(() => buildAdjustment({ productId: 'a', qty: 1, reason: ' ', employeeId: 'e', now: 'T', newId })).toThrow('Motif obligatoire');
});
```

`src/domain/inventory.test.ts` :
```ts
import { buildInventoryMovements, inventoryDiffs } from './inventory';

const levels = new Map([['a', 10], ['b', 4]]);

test('seuls les écarts produisent un mouvement', () => {
  expect(inventoryDiffs({ a: 8, b: 4, c: 3 }, levels)).toEqual([
    { productId: 'a', diff: -2 },
    { productId: 'c', diff: 3 },
  ]);
});

test('les comptages invalides sont ignorés', () => {
  expect(inventoryDiffs({ a: -1, b: 2.5 }, levels)).toEqual([]);
});

test('mouvements de type inventaire', () => {
  let i = 0;
  const ms = buildInventoryMovements({ a: 12 }, levels, 'e1', 'T', () => `m${++i}`);
  expect(ms).toEqual([
    { id: 'm1', productId: 'a', qty: 2, type: 'inventory', refId: null, reason: 'Inventaire', employeeId: 'e1', createdAt: 'T' },
  ]);
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `npx vitest run src/domain/sale.test.ts src/domain/stock.test.ts src/domain/inventory.test.ts`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implémenter**

`src/domain/sale.ts` :
```ts
import { cartTotal } from './cart';
import { changeOf, isCovered, type PaymentDraft } from './payment';
import type { Cart, Id, Payment, Sale, SaleLine, StockMovement } from './types';

export interface SaleInput {
  cart: Cart;
  payments: PaymentDraft[];
  employeeId: Id;
  sessionId: Id;
  ticketNumber: string;
  now: string;
  newId: () => Id;
}

export interface SaleRecords {
  sale: Sale;
  lines: SaleLine[];
  payments: Payment[];
  movements: StockMovement[];
}

export function buildSale(i: SaleInput): SaleRecords {
  if (i.cart.lines.length === 0) throw new Error('Panier vide');
  const total = cartTotal(i.cart);
  if (!isCovered(total, i.payments)) throw new Error('Paiement insuffisant');

  const sale: Sale = {
    id: i.newId(),
    ticketNumber: i.ticketNumber,
    sessionId: i.sessionId,
    employeeId: i.employeeId,
    total,
    status: 'completed',
    createdAt: i.now,
    voidedAt: null,
    voidedById: null,
    voidReason: null,
  };
  const lines: SaleLine[] = i.cart.lines.map((l) => ({
    id: i.newId(),
    saleId: sale.id,
    productId: l.productId,
    label: l.label,
    qty: l.qty,
    unitPrice: l.unitPrice,
    unitCost: l.unitCost,
  }));
  const payments: Payment[] = i.payments.map((p) => ({
    id: i.newId(),
    saleId: sale.id,
    method: p.method,
    amount: p.amount,
    received: p.received,
    change: changeOf(p),
    reference: p.reference,
  }));
  const movements: StockMovement[] = lines
    .filter((l) => l.productId !== null)
    .map((l) => ({
      id: i.newId(),
      productId: l.productId as Id,
      qty: -l.qty,
      type: 'sale',
      refId: sale.id,
      reason: null,
      employeeId: i.employeeId,
      createdAt: i.now,
    }));
  return { sale, lines, payments, movements };
}

export interface VoidInput {
  sale: Sale;
  lines: SaleLine[];
  reason: string;
  employeeId: Id;
  now: string;
  newId: () => Id;
}

export function buildVoid(i: VoidInput): { sale: Sale; movements: StockMovement[] } {
  if (i.sale.status === 'voided') throw new Error('Vente déjà annulée');
  const reason = i.reason.trim();
  if (!reason) throw new Error('Motif obligatoire');
  const sale: Sale = { ...i.sale, status: 'voided', voidedAt: i.now, voidedById: i.employeeId, voidReason: reason };
  const movements: StockMovement[] = i.lines
    .filter((l) => l.saleId === i.sale.id && l.productId !== null)
    .map((l) => ({
      id: i.newId(),
      productId: l.productId as Id,
      qty: l.qty,
      type: 'void',
      refId: i.sale.id,
      reason,
      employeeId: i.employeeId,
      createdAt: i.now,
    }));
  return { sale, movements };
}
```

`src/domain/stock.ts` :
```ts
import type { Id, Product, StockMovement } from './types';

export const ADJUSTMENT_REASONS = ['Casse', 'Périmé', 'Vol', 'Correction'] as const;

export function stockLevels(ms: Pick<StockMovement, 'productId' | 'qty'>[]): Map<Id, number> {
  const levels = new Map<Id, number>();
  for (const m of ms) levels.set(m.productId, (levels.get(m.productId) ?? 0) + m.qty);
  return levels;
}

export function stockOf(levels: Map<Id, number>, id: Id): number {
  return levels.get(id) ?? 0;
}

export function needsRestock(p: Pick<Product, 'alertThreshold'>, level: number): boolean {
  return level <= p.alertThreshold;
}

export function buildAdjustment(i: {
  productId: Id;
  qty: number;
  reason: string;
  employeeId: Id;
  now: string;
  newId: () => Id;
}): StockMovement {
  if (!Number.isInteger(i.qty) || i.qty === 0) throw new Error('Quantité invalide');
  const reason = i.reason.trim();
  if (!reason) throw new Error('Motif obligatoire');
  return {
    id: i.newId(),
    productId: i.productId,
    qty: i.qty,
    type: 'adjustment',
    refId: null,
    reason,
    employeeId: i.employeeId,
    createdAt: i.now,
  };
}
```

`src/domain/inventory.ts` :
```ts
import { stockOf } from './stock';
import type { Id, StockMovement } from './types';

export function inventoryDiffs(
  counts: Record<Id, number>,
  levels: Map<Id, number>,
): { productId: Id; diff: number }[] {
  return Object.entries(counts)
    .filter(([, counted]) => Number.isInteger(counted) && counted >= 0)
    .map(([productId, counted]) => ({ productId, diff: counted - stockOf(levels, productId) }))
    .filter((d) => d.diff !== 0);
}

export function buildInventoryMovements(
  counts: Record<Id, number>,
  levels: Map<Id, number>,
  employeeId: Id,
  now: string,
  newId: () => Id,
): StockMovement[] {
  return inventoryDiffs(counts, levels).map((d) => ({
    id: newId(),
    productId: d.productId,
    qty: d.diff,
    type: 'inventory',
    refId: null,
    reason: 'Inventaire',
    employeeId,
    createdAt: now,
  }));
}
```

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/domain && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(domain): vente, annulation, stock par mouvements, inventaire"
```

---

### Task 5: Domaine — achats, sessions de caisse, fiches produit

**Files:**
- Create: `src/domain/purchase.ts`, `src/domain/cashSession.ts`, `src/domain/product.ts`
- Test: `src/domain/purchase.test.ts`, `src/domain/cashSession.test.ts`, `src/domain/product.test.ts`

**Interfaces:**
- Consumes: types (Task 2).
- Produces:
  - `interface PurchaseLineDraft { productId: Id; qty: number; unitCost: number }`, `purchaseLineError(l: PurchaseLineDraft): string | null`, `purchaseTotal(lines: PurchaseLineDraft[]): number`
  - `interface PurchaseInput { supplierId: Id; date: string; lines: PurchaseLineDraft[]; employeeId: Id; now: string; newId: () => Id }`
  - `buildPurchase(i: PurchaseInput): { purchase: Purchase; lines: PurchaseLine[]; movements: StockMovement[] }` (lève `'Fournisseur obligatoire'`, `'Aucune ligne'`, ou le message de `purchaseLineError`)
  - `findOpenSession(sessions: CashSession[]): CashSession | null`, `sessionCashSales(sessionId: Id, sales: Sale[], payments: Payment[]): number`, `expectedCash(session: CashSession, sales: Sale[], payments: Payment[]): number`
  - `buildOpenSession(i: { employeeId: Id; openingFloat: number; now: string; newId: () => Id }): CashSession` (lève `'Fond de caisse invalide'`)
  - `buildCloseSession(session: CashSession, i: { employeeId: Id; countedCash: number; expected: number; now: string }): CashSession` (lève `'Caisse déjà clôturée'`, `'Montant compté invalide'`)
  - `discrepancy(s: CashSession): number`
  - `interface ProductDraft { name: string; categoryId: Id; salePrice: number; costPrice: number; alertThreshold: number; favorite: boolean; active: boolean; barcodes: string[]; photo: string | null }`
  - `type ProductErrors = Partial<Record<'name'|'categoryId'|'salePrice'|'costPrice'|'alertThreshold'|'barcodes', string>>`
  - `emptyProductDraft(categoryId?: Id): ProductDraft`, `draftFromProduct(p: Product): ProductDraft`, `cleanBarcodes(list: string[]): string[]`, `validateProduct(d: ProductDraft, others: Pick<Product,'id'|'name'|'barcodes'>[], selfId: Id | null): ProductErrors`

- [ ] **Step 1: Écrire les tests qui échouent**

`src/domain/purchase.test.ts` :
```ts
import { buildPurchase, purchaseLineError, purchaseTotal } from './purchase';

let n = 0;
const newId = () => `id-${++n}`;
const base = { supplierId: 'sup1', date: '2026-12-05', employeeId: 'e1', now: 'T', newId };

test('livraison : achat, lignes et entrées de stock', () => {
  const r = buildPurchase({ ...base, lines: [{ productId: 'riz', qty: 20, unitCost: 700 }, { productId: 'huile', qty: 12, unitCost: 1200 }] });
  expect(r.purchase).toMatchObject({ supplierId: 'sup1', total: 28400, date: '2026-12-05' });
  expect(r.lines).toHaveLength(2);
  expect(r.movements.map((m) => [m.productId, m.qty, m.type, m.refId])).toEqual([
    ['riz', 20, 'purchase', r.purchase.id],
    ['huile', 12, 'purchase', r.purchase.id],
  ]);
});

test('validation des lignes', () => {
  expect(purchaseLineError({ productId: 'a', qty: 0, unitCost: 100 })).toBe('Quantité invalide');
  expect(purchaseLineError({ productId: 'a', qty: 2.5, unitCost: 100 })).toBe('Quantité invalide');
  expect(purchaseLineError({ productId: 'a', qty: 1, unitCost: -1 })).toBe('Prix invalide');
  expect(purchaseLineError({ productId: 'a', qty: 1, unitCost: 0 })).toBeNull();
  expect(purchaseTotal([{ productId: 'a', qty: 3, unitCost: 250 }])).toBe(750);
});

test('refus sans fournisseur, sans ligne ou avec une ligne invalide', () => {
  expect(() => buildPurchase({ ...base, supplierId: '', lines: [{ productId: 'a', qty: 1, unitCost: 1 }] })).toThrow('Fournisseur obligatoire');
  expect(() => buildPurchase({ ...base, lines: [] })).toThrow('Aucune ligne');
  expect(() => buildPurchase({ ...base, lines: [{ productId: 'a', qty: -1, unitCost: 1 }] })).toThrow('Quantité invalide');
});
```

`src/domain/cashSession.test.ts` :
```ts
import { buildCloseSession, buildOpenSession, discrepancy, expectedCash, findOpenSession, sessionCashSales } from './cashSession';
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
```

`src/domain/product.test.ts` :
```ts
import { cleanBarcodes, emptyProductDraft, validateProduct } from './product';

const valid = { ...emptyProductDraft('cat1'), name: 'Riz 1 kg', salePrice: 900, costPrice: 700 };
const others = [{ id: 'p2', name: 'Huile 1 L', barcodes: ['111'] }];

test('une fiche correcte n’a pas d’erreur', () => {
  expect(validateProduct(valid, others, null)).toEqual({});
});

test('champs obligatoires et montants', () => {
  const e = validateProduct({ ...valid, name: ' ', categoryId: '', salePrice: 0, costPrice: -1, alertThreshold: 1.5 }, others, null);
  expect(e).toEqual({
    name: 'Nom obligatoire',
    categoryId: 'Catégorie obligatoire',
    salePrice: 'Prix de vente invalide',
    costPrice: "Prix d'achat invalide",
    alertThreshold: 'Seuil invalide',
  });
  expect(validateProduct({ ...valid, salePrice: 99.5 }, others, null).salePrice).toBe('Prix de vente invalide');
});

test('code-barres déjà utilisé par un autre produit', () => {
  expect(validateProduct({ ...valid, barcodes: ['111'] }, others, null).barcodes).toBe('Code 111 déjà utilisé par Huile 1 L');
  expect(validateProduct({ ...valid, barcodes: ['111'] }, others, 'p2')).toEqual({});
});

test('cleanBarcodes : espaces, vides et doublons retirés', () => {
  expect(cleanBarcodes([' 123 ', '', '123', '456'])).toEqual(['123', '456']);
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `npx vitest run src/domain/purchase.test.ts src/domain/cashSession.test.ts src/domain/product.test.ts`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implémenter**

`src/domain/purchase.ts` :
```ts
import type { Id, Purchase, PurchaseLine, StockMovement } from './types';

export interface PurchaseLineDraft {
  productId: Id;
  qty: number;
  unitCost: number;
}

export function purchaseLineError(l: PurchaseLineDraft): string | null {
  if (!Number.isInteger(l.qty) || l.qty <= 0) return 'Quantité invalide';
  if (!Number.isInteger(l.unitCost) || l.unitCost < 0) return 'Prix invalide';
  return null;
}

export function purchaseTotal(lines: PurchaseLineDraft[]): number {
  return lines.reduce((sum, l) => sum + l.qty * l.unitCost, 0);
}

export interface PurchaseInput {
  supplierId: Id;
  date: string;
  lines: PurchaseLineDraft[];
  employeeId: Id;
  now: string;
  newId: () => Id;
}

export function buildPurchase(i: PurchaseInput): {
  purchase: Purchase;
  lines: PurchaseLine[];
  movements: StockMovement[];
} {
  if (!i.supplierId) throw new Error('Fournisseur obligatoire');
  if (i.lines.length === 0) throw new Error('Aucune ligne');
  for (const l of i.lines) {
    const error = purchaseLineError(l);
    if (error) throw new Error(error);
  }
  const purchase: Purchase = {
    id: i.newId(),
    supplierId: i.supplierId,
    date: i.date,
    total: purchaseTotal(i.lines),
    employeeId: i.employeeId,
    createdAt: i.now,
  };
  const lines: PurchaseLine[] = i.lines.map((l) => ({
    id: i.newId(),
    purchaseId: purchase.id,
    productId: l.productId,
    qty: l.qty,
    unitCost: l.unitCost,
  }));
  const movements: StockMovement[] = lines.map((l) => ({
    id: i.newId(),
    productId: l.productId,
    qty: l.qty,
    type: 'purchase',
    refId: purchase.id,
    reason: null,
    employeeId: i.employeeId,
    createdAt: i.now,
  }));
  return { purchase, lines, movements };
}
```

`src/domain/cashSession.ts` :
```ts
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
```

`src/domain/product.ts` :
```ts
import type { Id, Product } from './types';

export interface ProductDraft {
  name: string;
  categoryId: Id;
  salePrice: number;
  costPrice: number;
  alertThreshold: number;
  favorite: boolean;
  active: boolean;
  barcodes: string[];
  photo: string | null;
}

export type ProductErrors = Partial<
  Record<'name' | 'categoryId' | 'salePrice' | 'costPrice' | 'alertThreshold' | 'barcodes', string>
>;

export function emptyProductDraft(categoryId: Id = ''): ProductDraft {
  return {
    name: '', categoryId, salePrice: 0, costPrice: 0, alertThreshold: 5,
    favorite: false, active: true, barcodes: [], photo: null,
  };
}

export function draftFromProduct(p: Product): ProductDraft {
  return {
    name: p.name, categoryId: p.categoryId, salePrice: p.salePrice, costPrice: p.costPrice,
    alertThreshold: p.alertThreshold, favorite: p.favorite, active: p.active,
    barcodes: [...p.barcodes], photo: p.photo,
  };
}

export function cleanBarcodes(list: string[]): string[] {
  return Array.from(new Set(list.map((b) => b.trim()).filter((b) => b !== '')));
}

export function validateProduct(
  d: ProductDraft,
  others: Pick<Product, 'id' | 'name' | 'barcodes'>[],
  selfId: Id | null,
): ProductErrors {
  const e: ProductErrors = {};
  if (!d.name.trim()) e.name = 'Nom obligatoire';
  if (!d.categoryId) e.categoryId = 'Catégorie obligatoire';
  if (!Number.isInteger(d.salePrice) || d.salePrice <= 0) e.salePrice = 'Prix de vente invalide';
  if (!Number.isInteger(d.costPrice) || d.costPrice < 0) e.costPrice = "Prix d'achat invalide";
  if (!Number.isInteger(d.alertThreshold) || d.alertThreshold < 0) e.alertThreshold = 'Seuil invalide';
  for (const code of cleanBarcodes(d.barcodes)) {
    const owner = others.find((o) => o.id !== selfId && o.barcodes.includes(code));
    if (owner) {
      e.barcodes = `Code ${code} déjà utilisé par ${owner.name}`;
      break;
    }
  }
  return e;
}
```

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/domain && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(domain): achats, sessions de caisse, validation des fiches produit"
```

---

### Task 6: Domaine — rapports

**Files:**
- Create: `src/domain/reports.ts`
- Test: `src/domain/reports.test.ts`

**Interfaces:**
- Consumes: `Sale`, `SaleLine`, `Payment` (Task 2).
- Produces:
  - `type Period = '1D'|'1W'|'1M'|'3M'|'1Y'`, `PERIODS: { id: Period; label: string }[]` (libellés `1J`, `1S`, `1M`, `3M`, `1A`)
  - `interface Range { start: Date; end: Date }`, `startOfDay(d: Date): Date`, `addDays(d: Date, n: number): Date`
  - `periodRanges(period: Period, now: Date): { current: Range; previous: Range }`
  - `interface ReportData { sales: Sale[]; saleLines: SaleLine[]; payments: Payment[] }`
  - `interface SalesSummary { gross: number; count: number; average: number; margin: number; byMethod: Record<string, number> }`, `summarize(d: ReportData, r: Range): SalesSummary`
  - `variation(current: number, previous: number): number | null`
  - `interface TopProduct { key: string; label: string; qty: number; revenue: number }`, `topProducts(d: ReportData, r: Range, limit?: number): TopProduct[]`
  - `interface Bucket { label: string; gross: number }`, `salesSeries(d: ReportData, r: Range): Bucket[]`

- [ ] **Step 1: Écrire le test qui échoue**

`src/domain/reports.test.ts` :
```ts
import { periodRanges, salesSeries, summarize, topProducts, variation, type ReportData } from './reports';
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
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/domain/reports.test.ts`
Expected: FAIL — module introuvable.

- [ ] **Step 3: Implémenter `src/domain/reports.ts`**

```ts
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
    t.qty += l.qty;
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
```

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/domain && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(domain): rapports (périodes, résumé, variation, top produits, séries)"
```

---

### Task 7: Domaine — mise en forme du ticket et du rapport de clôture

**Files:**
- Create: `src/domain/receipt.ts`
- Test: `src/domain/receipt.test.ts`

**Interfaces:**
- Consumes: `formatMoney` (Task 2).
- Produces:
  - `RECEIPT_WIDTH = 32`, `center(s: string): string`, `twoCols(left: string, right: string): string`, `formatDateTime(d: Date): string` (`"05/12/2026 09:07"`)
  - `interface ReceiptData { shopName: string; address: string; phone: string; footer: string; ticketNumber: string; date: Date; cashierName: string; lines: { label: string; qty: number; unitPrice: number }[]; total: number; payments: { label: string; amount: number; received: number | null; change: number }[]; symbol: string; voided: boolean }`
  - `renderReceipt(d: ReceiptData): string[]`
  - `interface ClosureData { shopName: string; openedAt: Date; closedAt: Date; employeeName: string; openingFloat: number; cashSales: number; expected: number; counted: number; byMethod: { label: string; amount: number }[]; symbol: string }`
  - `renderClosure(d: ClosureData): string[]`

- [ ] **Step 1: Écrire le test qui échoue**

`src/domain/receipt.test.ts` :
```ts
import { center, formatDateTime, renderClosure, renderReceipt, twoCols, RECEIPT_WIDTH, type ReceiptData } from './receipt';

const data: ReceiptData = {
  shopName: 'Supérette', address: 'Rue 10', phone: '77 000 00 00', footer: 'Merci de votre visite',
  ticketNumber: 'C1-000042', date: new Date(2026, 11, 5, 9, 7), cashierName: 'Moussa',
  lines: [
    { label: 'Coca-Cola 33 cl', qty: 2, unitPrice: 400 },
    { label: 'Un produit au nom vraiment beaucoup trop long', qty: 1, unitPrice: 400 },
  ],
  total: 1200,
  payments: [{ label: 'Espèces', amount: 1200, received: 2000, change: 800 }],
  symbol: 'F',
  voided: false,
};

test('helpers de mise en page', () => {
  expect(center('abcd')).toBe(' '.repeat(14) + 'abcd');
  expect(twoCols('TOTAL', '1 200 F')).toBe('TOTAL' + ' '.repeat(20) + '1 200 F');
  expect(twoCols('A'.repeat(40), '100 F')).toBe('A'.repeat(26) + ' 100 F');
  expect(formatDateTime(new Date(2026, 11, 5, 9, 7))).toBe('05/12/2026 09:07');
});

test('ticket : contenu et largeur maximale de 32 caractères', () => {
  const lines = renderReceipt(data);
  expect(lines[0].trim()).toBe('Supérette');
  expect(lines).toContain('Ticket C1-000042');
  expect(lines).toContain('05/12/2026 09:07');
  expect(lines).toContain('Caissier : Moussa');
  expect(lines).toContain('Coca-Cola 33 cl');
  expect(lines).toContain(twoCols('  2 x 400 F', '800 F'));
  expect(lines).toContain(twoCols('TOTAL', '1 200 F'));
  expect(lines).toContain(twoCols('Espèces', '1 200 F'));
  expect(lines).toContain(twoCols('  Reçu', '2 000 F'));
  expect(lines).toContain(twoCols('  Rendu', '800 F'));
  expect(lines[lines.length - 1].trim()).toBe('Merci de votre visite');
  for (const l of lines) expect(l.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
});

test('ticket d’une vente annulée', () => {
  expect(renderReceipt({ ...data, voided: true }).map((l) => l.trim())).toContain('*** VENTE ANNULÉE ***');
});

test('rapport de clôture', () => {
  const lines = renderClosure({
    shopName: 'Supérette', openedAt: new Date(2026, 11, 5, 8, 0), closedAt: new Date(2026, 11, 5, 20, 0),
    employeeName: 'Aïcha', openingFloat: 10000, cashSales: 3000, expected: 13000, counted: 12500,
    byMethod: [{ label: 'Espèces', amount: 3000 }, { label: 'Wave', amount: 2000 }], symbol: 'F',
  });
  expect(lines.map((l) => l.trim())).toContain('CLÔTURE DE CAISSE');
  expect(lines).toContain(twoCols('Espèces attendues', '13 000 F'));
  expect(lines).toContain(twoCols('Écart', '-500 F'));
  expect(lines).toContain(twoCols('Wave', '2 000 F'));
  for (const l of lines) expect(l.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/domain/receipt.test.ts`
Expected: FAIL — module introuvable.

- [ ] **Step 3: Implémenter `src/domain/receipt.ts`**

```ts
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
```

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/domain && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(domain): mise en forme du ticket 58 mm et du rapport de clôture"
```

---

### Task 8: Données — base en mémoire, persistance et actions

**Files:**
- Create: `src/data/id.ts`, `src/data/store.ts`, `src/data/StoreContext.tsx`, `src/data/actions.ts`, `src/data/labels.ts`, `src/data/testDb.ts`
- Test: `src/data/store.test.ts`, `src/data/actions.test.ts`

**Interfaces:**
- Consumes: toutes les fonctions du domaine (Tasks 2 à 5).
- Produces:
  - `newId(): string`
  - `STORAGE_KEY = 'superette-demo-v1'`, `interface Store { get(): Db; update(fn: (db: Db) => Db): void; subscribe(listener: () => void): () => void }`, `createStore(initial: Db, persistKey?: string | null): Store`, `loadPersisted(key: string): Db | null`
  - `StoreProvider({ store, children })`, `useStore(): Store`, `useDb(): Db`, `useStockLevels(): Map<Id, number>`
  - `methodLabel(settings: Settings, method: string): string`, `employeeName(db: Db, id: Id | null): string`
  - Actions (toutes prennent `store: Store` en premier argument) :
    - `recordSale(store, i: { cart: Cart; payments: PaymentDraft[]; employeeId: Id; now?: string }): SaleRecords` (lève `'Caisse fermée'`)
    - `voidSale(store, i: { saleId: Id; reason: string; employeeId: Id; now?: string }): void`
    - `openCashSession(store, i: { employeeId: Id; openingFloat: number; now?: string }): CashSession` (lève `'Caisse déjà ouverte'`)
    - `closeCashSession(store, i: { employeeId: Id; countedCash: number; now?: string }): CashSession` (lève `'Aucune caisse ouverte'`)
    - `type SaveProductResult = { ok: true; product: Product } | { ok: false; errors: ProductErrors }`, `saveProduct(store, draft: ProductDraft, id: Id | null, now?: string): SaveProductResult`
    - `saveCategory(store, i: { name: string; color: string }, id: Id | null): Category`
    - `adjustStock(store, i: { productId: Id; qty: number; reason: string; employeeId: Id; now?: string }): void`
    - `saveInventoryDraft(store, counts: Record<Id, number> | null): void`, `applyInventory(store, i: { employeeId: Id; now?: string }): number`
    - `recordPurchase(store, i: { supplierId: Id; date: string; lines: PurchaseLineDraft[]; employeeId: Id; now?: string })` → retour de `buildPurchase`
    - `saveSupplier(store, i: { name: string; phone: string; note: string }, id: Id | null, now?: string): Supplier`
    - `holdCart(store, cart: Cart, label: string, now?: string): HeldCart`, `resumeHeldCart(store, id: Id): Cart`, `deleteHeldCart(store, id: Id): void`
    - `updateSettings(store, patch: Partial<Settings>): void`
    - `saveEmployee(store, i: { name: string; role: Role; pin: string; active: boolean }, id: Id | null, now?: string): Promise<Employee>`
    - `replaceDb(store, db: Db): void`
  - `makeTestDb(): Db` (petite base de test : gérante `emp-gerante` PIN 1234, caissier `emp-caissier` PIN 0000, produits `coca` (stock 10, code `111`) et `riz` (stock 0, code `222`), fournisseur `sup-1`, aucune session de caisse).

- [ ] **Step 1: Créer `src/data/testDb.ts`** (données de test partagées, pas de logique)

```ts
import type { Db } from '../domain/types';

export const MANAGER_PIN_HASH = '96c699407d76b947b03c2f9eaccb3743603f135ea61d81828a281f8d76e6ec60';
export const CASHIER_PIN_HASH = '5f715112f53f3f161faccd00a1b5e370c2769d3e8fa4a7fb07f2b089400f8b8d';

export function makeTestDb(): Db {
  const t = '2026-12-01T08:00:00.000Z';
  return {
    version: 1,
    settings: {
      shopName: 'Supérette Test', address: 'Rue 1', phone: '77 000 00 00', receiptFooter: 'Merci',
      currencySymbol: 'F',
      operators: [
        { id: 'orange', name: 'Orange Money', color: '#FF7900' },
        { id: 'wave', name: 'Wave', color: '#1DC8F2' },
      ],
      autoPrint: false, deviceName: 'Caisse 1', ticketPrefix: 'C1', nextTicketNumber: 1, printerName: null,
    },
    employees: [
      { id: 'emp-gerante', name: 'Aïcha', role: 'manager', pinHash: MANAGER_PIN_HASH, active: true, createdAt: t },
      { id: 'emp-caissier', name: 'Moussa', role: 'cashier', pinHash: CASHIER_PIN_HASH, active: true, createdAt: t },
    ],
    categories: [
      { id: 'cat-boissons', name: 'Boissons', color: '#2563EB', position: 0 },
      { id: 'cat-epicerie', name: 'Épicerie', color: '#D97706', position: 1 },
    ],
    products: [
      { id: 'coca', name: 'Coca-Cola 33 cl', categoryId: 'cat-boissons', salePrice: 400, costPrice: 300, alertThreshold: 5, favorite: true, photo: null, active: true, barcodes: ['111'], createdAt: t, updatedAt: t },
      { id: 'riz', name: 'Riz parfumé 1 kg', categoryId: 'cat-epicerie', salePrice: 900, costPrice: 700, alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: ['222'], createdAt: t, updatedAt: t },
    ],
    suppliers: [{ id: 'sup-1', name: 'Grossiste Central', phone: '', note: '', createdAt: t }],
    cashSessions: [],
    sales: [],
    saleLines: [],
    payments: [],
    purchases: [],
    purchaseLines: [],
    movements: [
      { id: 'mv-init-coca', productId: 'coca', qty: 10, type: 'adjustment', refId: null, reason: 'Stock initial', employeeId: 'emp-gerante', createdAt: t },
    ],
    heldCarts: [],
    inventoryDraft: null,
  };
}
```

- [ ] **Step 2: Écrire les tests qui échouent**

`src/data/store.test.ts` :
```ts
import { createStore, loadPersisted } from './store';
import { makeTestDb } from './testDb';

test('update notifie les abonnés et persiste', () => {
  const store = createStore(makeTestDb(), 'cle-test');
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  store.update((db) => ({ ...db, settings: { ...db.settings, shopName: 'Nouveau nom' } }));
  expect(listener).toHaveBeenCalledTimes(1);
  expect(loadPersisted('cle-test')?.settings.shopName).toBe('Nouveau nom');
  unsubscribe();
  store.update((db) => db);
  expect(listener).toHaveBeenCalledTimes(1);
});

test('stockage plein ou indisponible : l’application continue en mémoire', () => {
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('QuotaExceededError');
  });
  const store = createStore(makeTestDb(), 'cle-test');
  expect(() => store.update((db) => ({ ...db, settings: { ...db.settings, shopName: 'X' } }))).not.toThrow();
  expect(store.get().settings.shopName).toBe('X');
  spy.mockRestore();
});

test('loadPersisted ignore une sauvegarde absente, illisible ou d’une autre version', () => {
  expect(loadPersisted('absente')).toBeNull();
  localStorage.setItem('illisible', '{pas du json');
  expect(loadPersisted('illisible')).toBeNull();
  localStorage.setItem('ancienne', JSON.stringify({ version: 0 }));
  expect(loadPersisted('ancienne')).toBeNull();
});
```

`src/data/actions.test.ts` :
```ts
import { addProduct, emptyCart } from '../domain/cart';
import { cashPayment, mobilePayment } from '../domain/payment';
import { emptyProductDraft } from '../domain/product';
import { needsRestock, stockLevels, stockOf } from '../domain/stock';
import type { Db } from '../domain/types';
import {
  adjustStock, applyInventory, closeCashSession, holdCart, openCashSession, recordPurchase,
  recordSale, resumeHeldCart, saveEmployee, saveInventoryDraft, saveProduct, voidSale,
} from './actions';
import { createStore, type Store } from './store';
import { makeTestDb } from './testDb';

const level = (db: Db, id: string) => stockOf(stockLevels(db.movements), id);
const product = (store: Store, id: string) => store.get().products.find((p) => p.id === id)!;

function sell(store: Store, productId: string, qty = 1) {
  let cart = emptyCart;
  for (let i = 0; i < qty; i++) cart = addProduct(cart, product(store, productId));
  const total = cart.lines[0].unitPrice * qty;
  return recordSale(store, { cart, payments: [cashPayment(total, total)!], employeeId: 'emp-caissier' });
}

let store: Store;
beforeEach(() => {
  store = createStore(makeTestDb());
});

test('impossible d’encaisser caisse fermée', () => {
  expect(() => sell(store, 'coca')).toThrow('Caisse fermée');
});

test('une vente numérote le ticket et décrémente le stock', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const r = sell(store, 'coca', 2);
  expect(r.sale.ticketNumber).toBe('C1-000001');
  expect(store.get().settings.nextTicketNumber).toBe(2);
  expect(level(store.get(), 'coca')).toBe(8);
  expect(store.get().sales).toHaveLength(1);
  expect(store.get().payments).toHaveLength(1);
});

test('deux ventes du même produit : stock correct', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  sell(store, 'coca');
  sell(store, 'coca');
  expect(level(store.get(), 'coca')).toBe(8);
  expect(store.get().sales.map((s) => s.ticketNumber)).toEqual(['C1-000001', 'C1-000002']);
});

test('vente d’un produit à stock 0 : autorisée, stock négatif, à commander', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  sell(store, 'riz');
  expect(level(store.get(), 'riz')).toBe(-1);
  expect(needsRestock(product(store, 'riz'), -1)).toBe(true);
});

test('annulation : statut et remise en stock', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 });
  const r = sell(store, 'coca', 3);
  voidSale(store, { saleId: r.sale.id, reason: 'Erreur', employeeId: 'emp-gerante' });
  expect(store.get().sales[0]).toMatchObject({ status: 'voided', voidReason: 'Erreur', voidedById: 'emp-gerante' });
  expect(level(store.get(), 'coca')).toBe(10);
});

test('clôture : espèces attendues = fond + ventes espèces', () => {
  openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 10000 });
  sell(store, 'coca', 2);
  const cart = addProduct(emptyCart, product(store, 'riz'));
  recordSale(store, { cart, payments: [mobilePayment('wave', 900, 900, '')!], employeeId: 'emp-caissier' });
  const closed = closeCashSession(store, { employeeId: 'emp-caissier', countedCash: 10500 });
  expect(closed).toMatchObject({ expectedCash: 10800, countedCash: 10500 });
  expect(() => closeCashSession(store, { employeeId: 'emp-caissier', countedCash: 0 })).toThrow('Aucune caisse ouverte');
  expect(() => openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 })).not.toThrow();
  expect(() => openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 0 })).toThrow('Caisse déjà ouverte');
});

test('fiche produit : erreurs puis création avec codes nettoyés', () => {
  const bad = saveProduct(store, { ...emptyProductDraft('cat-boissons'), name: 'Fanta', salePrice: 400, barcodes: ['111'] }, null);
  expect(bad).toEqual({ ok: false, errors: { barcodes: 'Code 111 déjà utilisé par Coca-Cola 33 cl' } });
  const ok = saveProduct(store, { ...emptyProductDraft('cat-boissons'), name: ' Fanta ', salePrice: 400, barcodes: [' 333 ', '333'] }, null);
  expect(ok.ok).toBe(true);
  expect(store.get().products.find((p) => p.name === 'Fanta')?.barcodes).toEqual(['333']);
});

test('livraison : stock et prix d’achat mis à jour', () => {
  recordPurchase(store, { supplierId: 'sup-1', date: '2026-12-05', lines: [{ productId: 'riz', qty: 20, unitCost: 750 }], employeeId: 'emp-gerante' });
  expect(level(store.get(), 'riz')).toBe(20);
  expect(product(store, 'riz').costPrice).toBe(750);
  expect(store.get().purchases[0].total).toBe(15000);
});

test('ajustement et inventaire', () => {
  adjustStock(store, { productId: 'coca', qty: -2, reason: 'Casse', employeeId: 'emp-gerante' });
  expect(level(store.get(), 'coca')).toBe(8);
  saveInventoryDraft(store, { coca: 6, riz: 0 });
  expect(store.get().inventoryDraft).toEqual({ coca: 6, riz: 0 });
  expect(applyInventory(store, { employeeId: 'emp-gerante' })).toBe(1);
  expect(level(store.get(), 'coca')).toBe(6);
  expect(store.get().inventoryDraft).toBeNull();
});

test('paniers en attente', () => {
  const cart = addProduct(emptyCart, product(store, 'coca'));
  expect(() => holdCart(store, emptyCart, '')).toThrow('Panier vide');
  const held = holdCart(store, cart, '');
  expect(held.label).toBe('Panier 1');
  expect(resumeHeldCart(store, held.id)).toEqual(cart);
  expect(store.get().heldCarts).toHaveLength(0);
});

test('employés : PIN obligatoire et au moins une gérante active', async () => {
  await expect(saveEmployee(store, { name: 'Awa', role: 'cashier', pin: '', active: true }, null)).rejects.toThrow('Le PIN doit contenir 4 chiffres');
  const awa = await saveEmployee(store, { name: 'Awa', role: 'cashier', pin: '5678', active: true }, null);
  expect(awa.pinHash).toHaveLength(64);
  await expect(saveEmployee(store, { name: 'Aïcha', role: 'manager', pin: '', active: false }, 'emp-gerante')).rejects.toThrow('Il faut au moins une gérante active');
});
```

- [ ] **Step 3: Vérifier qu'ils échouent**

Run: `npx vitest run src/data`
Expected: FAIL — modules `./store`, `./actions` introuvables.

- [ ] **Step 4: Implémenter**

`src/data/id.ts` :
```ts
export function newId(): string {
  return crypto.randomUUID();
}
```

`src/data/store.ts` :
```ts
import type { Db } from '../domain/types';

export const STORAGE_KEY = 'superette-demo-v1';

type Listener = () => void;

export interface Store {
  get(): Db;
  update(fn: (db: Db) => Db): void;
  subscribe(listener: Listener): () => void;
}

export function createStore(initial: Db, persistKey: string | null = null): Store {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    get: () => state,
    update(fn) {
      state = fn(state);
      if (persistKey) {
        try {
          localStorage.setItem(persistKey, JSON.stringify(state));
        } catch {
          // Stockage plein ou indisponible : on continue en mémoire.
        }
      }
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function loadPersisted(key: string): Db | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const db = JSON.parse(raw) as Db;
    return db.version === 1 ? db : null;
  } catch {
    return null;
  }
}
```

`src/data/StoreContext.tsx` :
```tsx
import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { stockLevels } from '../domain/stock';
import type { Db, Id } from '../domain/types';
import type { Store } from './store';

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ store, children }: { store: Store; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('StoreProvider manquant');
  return store;
}

export function useDb(): Db {
  const store = useStore();
  return useSyncExternalStore(store.subscribe, store.get);
}

export function useStockLevels(): Map<Id, number> {
  const db = useDb();
  return useMemo(() => stockLevels(db.movements), [db.movements]);
}
```

`src/data/labels.ts` :
```ts
import { CASH, type Db, type Id, type Settings } from '../domain/types';

export function methodLabel(settings: Settings, method: string): string {
  if (method === CASH) return 'Espèces';
  return settings.operators.find((o) => o.id === method)?.name ?? method;
}

export function employeeName(db: Db, id: Id | null): string {
  if (!id) return '—';
  return db.employees.find((e) => e.id === id)?.name ?? '—';
}
```

`src/data/actions.ts` :
```ts
import { buildCloseSession, buildOpenSession, expectedCash, findOpenSession } from '../domain/cashSession';
import { buildInventoryMovements } from '../domain/inventory';
import type { PaymentDraft } from '../domain/payment';
import { hashPin, isValidPin } from '../domain/pin';
import { cleanBarcodes, validateProduct, type ProductDraft, type ProductErrors } from '../domain/product';
import { buildPurchase, type PurchaseLineDraft } from '../domain/purchase';
import { buildSale, buildVoid, type SaleRecords } from '../domain/sale';
import { buildAdjustment, stockLevels } from '../domain/stock';
import { formatTicketNumber } from '../domain/ticket';
import type {
  Cart, CashSession, Category, Db, Employee, HeldCart, Id, Product, Role, Settings, Supplier,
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
  const r = buildVoid({ sale, lines: db.saleLines, reason: i.reason, employeeId: i.employeeId, now: i.now ?? nowIso(), newId });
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
  const product: Product = { ...d, id: existing?.id ?? newId(), createdAt: existing?.createdAt ?? now, updatedAt: now };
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

export function saveInventoryDraft(store: Store, counts: Record<Id, number> | null): void {
  store.update((d) => ({ ...d, inventoryDraft: counts }));
}

export function applyInventory(store: Store, i: { employeeId: Id; now?: string }): number {
  const db = store.get();
  const movements = buildInventoryMovements(
    db.inventoryDraft ?? {},
    stockLevels(db.movements),
    i.employeeId,
    i.now ?? nowIso(),
    newId,
  );
  store.update((d) => ({ ...d, movements: [...d.movements, ...movements], inventoryDraft: null }));
  return movements.length;
}

export function recordPurchase(
  store: Store,
  i: { supplierId: Id; date: string; lines: PurchaseLineDraft[]; employeeId: Id; now?: string },
) {
  const now = i.now ?? nowIso();
  const r = buildPurchase({ supplierId: i.supplierId, date: i.date, lines: i.lines, employeeId: i.employeeId, now, newId });
  const lastCost = new Map(r.lines.map((l) => [l.productId, l.unitCost]));
  store.update((d) => ({
    ...d,
    purchases: [...d.purchases, r.purchase],
    purchaseLines: [...d.purchaseLines, ...r.lines],
    movements: [...d.movements, ...r.movements],
    products: d.products.map((p) => {
      const cost = lastCost.get(p.id);
      return cost === undefined ? p : { ...p, costPrice: cost, updatedAt: now };
    }),
  }));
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
  const employee: Employee = {
    id: employeeId,
    name,
    role: i.role,
    pinHash: i.pin !== '' ? await hashPin(employeeId, i.pin) : (existing as Employee).pinHash,
    active: i.active,
    createdAt: existing?.createdAt ?? now,
  };
  const after = existing ? db.employees.map((e) => (e.id === employeeId ? employee : e)) : [...db.employees, employee];
  if (!after.some((e) => e.active && e.role === 'manager')) throw new Error('Il faut au moins une gérante active');
  store.update((d) => ({ ...d, employees: after }));
  return employee;
}

export function replaceDb(store: Store, db: Db): void {
  store.update(() => db);
}
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run src/data && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(data): base en mémoire persistée et actions métier"
```

---

### Task 9: Données de démonstration

**Files:**
- Create: `src/demo/seed.ts`
- Test: `src/demo/seed.test.ts`

**Interfaces:**
- Consumes: `formatTicketNumber`, `quickCashAmounts`, `stockLevels`, types.
- Produces: `DEMO_PINS = { gerante: '1234', caissier: '0000' }`, `createDemoDb(now?: Date): Db` — 8 catégories, 100 produits (2 favoris par catégorie), 3 fournisseurs, 4 livraisons, 60 jours de ventes clôturées (une vente annulée), aucune session ouverte, gérante « Aïcha » (`emp-gerante`, PIN 1234) et caissier « Moussa » (`emp-caissier`, PIN 0000). Les produits d'indice multiple de 9 finissent avec un stock de 2 (à commander).

- [ ] **Step 1: Écrire le test qui échoue**

`src/demo/seed.test.ts` :
```ts
import { findOpenSession } from '../domain/cashSession';
import { verifyPin } from '../domain/pin';
import { stockLevels, stockOf } from '../domain/stock';
import { createDemoDb } from './seed';

const now = new Date(2026, 11, 5, 9, 0);
const db = createDemoDb(now);

test('catalogue : 8 catégories, 100 produits, codes-barres uniques, 16 favoris', () => {
  expect(db.categories).toHaveLength(8);
  expect(db.products).toHaveLength(100);
  const codes = db.products.flatMap((p) => p.barcodes);
  expect(new Set(codes).size).toBe(100);
  expect(db.products.filter((p) => p.favorite)).toHaveLength(16);
  for (const p of db.products) {
    expect(Number.isInteger(p.salePrice) && p.salePrice > 0).toBe(true);
    expect(p.costPrice).toBeLessThan(p.salePrice);
  }
});

test('historique : sessions clôturées, ventes payées, tickets cohérents', () => {
  expect(db.cashSessions).toHaveLength(60);
  expect(findOpenSession(db.cashSessions)).toBeNull();
  for (const s of db.sales) {
    const paid = db.payments.filter((p) => p.saleId === s.id).reduce((sum, p) => sum + p.amount, 0);
    expect(paid).toBe(s.total);
  }
  expect(db.sales.filter((s) => s.status === 'voided')).toHaveLength(1);
  expect(db.settings.nextTicketNumber).toBe(db.sales.length + 1);
  expect(db.sales.every((s) => new Date(s.createdAt) < now)).toBe(true);
});

test('stock : jamais négatif, produits multiples de 9 à 2 unités', () => {
  const levels = stockLevels(db.movements);
  db.products.forEach((p, i) => {
    const level = stockOf(levels, p.id);
    expect(level).toBeGreaterThanOrEqual(0);
    if (i % 9 === 0) expect(level).toBe(2);
  });
});

test('PIN de démonstration', async () => {
  const aicha = db.employees.find((e) => e.id === 'emp-gerante')!;
  const moussa = db.employees.find((e) => e.id === 'emp-caissier')!;
  expect(await verifyPin(aicha, '1234')).toBe(true);
  expect(await verifyPin(moussa, '0000')).toBe(true);
});

test('déterministe', () => {
  expect(JSON.stringify(createDemoDb(now))).toBe(JSON.stringify(db));
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/demo`
Expected: FAIL — module `./seed` introuvable.

- [ ] **Step 3: Implémenter `src/demo/seed.ts`**

```ts
import { quickCashAmounts } from '../domain/cash';
import { stockLevels, stockOf } from '../domain/stock';
import { formatTicketNumber } from '../domain/ticket';
import {
  CASH, type CashSession, type Category, type Db, type Employee, type Payment, type Product,
  type Purchase, type PurchaseLine, type Sale, type SaleLine, type StockMovement, type Supplier,
} from '../domain/types';

export const DEMO_PINS = { gerante: '1234', caissier: '0000' };

const CATALOG: { name: string; color: string; items: [string, number][] }[] = [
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
        alertThreshold: 5, favorite: ii < 2, photo: null, active: true,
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
```

Note : une vente dont toutes les lignes tirent le même produit garde au moins une ligne (le premier tirage n'est jamais un doublon), donc aucun total n'est nul.

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/demo && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(demo): 100 produits de supérette et 60 jours de ventes"
```

---

### Task 10: Briques d'interface et thème

**Files:**
- Create: `src/ui/theme.css`, `src/ui/ui.css`, `src/ui/Button.tsx`, `src/ui/Modal.tsx`, `src/ui/Numpad.tsx`, `src/ui/AmountDialog.tsx`, `src/ui/Tabs.tsx`, `src/ui/KpiTile.tsx`, `src/ui/Toast.tsx`, `src/ui/Field.tsx`
- Test: `src/ui/Numpad.test.tsx`, `src/ui/AmountDialog.test.tsx`

**Interfaces:**
- Consumes: `formatMoney` (Task 2).
- Produces:
  - `Button(props: ButtonHTMLAttributes & { variant?: 'primary'|'secondary'|'ghost'|'danger'; size?: 'md'|'lg'; block?: boolean })`
  - `Modal({ title: string; onClose(): void; children; footer?: ReactNode; wide?: boolean })` — rendu `role="dialog"` avec `aria-label={title}` et bouton « Fermer »
  - `pressKey(value: string, key: string, maxLength?: number, keepZeros?: boolean): string`, `Numpad({ value; onChange(v: string); maxLength?: number; keepZeros?: boolean })` — touches `1`…`9`, `00`, `0`, « Effacer »
  - `AmountDialog({ title; symbol: string; initial?: number | null; confirmLabel?: string; allowZero?: boolean; onConfirm(amount: number): void; onClose(): void; children? })`
  - `Tabs<T extends string>({ items: { id: T; label: string }[]; value: T; onChange(id: T): void; ariaLabel: string })`
  - `KpiTile({ label: string; value: string; change: number | null })`
  - `ToastProvider`, `useToast(): { show(message: string, action?: { label: string; onAction(): void }): void }`
  - `Field({ label: string; error?: string; hint?: string; children })`, `toInt(s: string): number` (`''` → `NaN`)
  - Classes CSS communes : `.page`, `.page-header`, `.toolbar`, `.list`, `.list-row`, `.tag`, `.tag-danger`, `.tag-warning`, `.tag-success`, `.empty`, `.grid-2`, `.input`, `.icon-btn`, `.amount-display`, `.muted`, `.money`.

- [ ] **Step 1: Écrire les tests qui échouent**

`src/ui/Numpad.test.tsx` :
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Numpad, pressKey } from './Numpad';

test('pressKey : zéros de tête, effacement, longueur maximale', () => {
  expect(pressKey('', '00')).toBe('0');
  expect(pressKey('0', '5')).toBe('5');
  expect(pressKey('12', '00')).toBe('1200');
  expect(pressKey('123', 'del')).toBe('12');
  expect(pressKey('', 'del')).toBe('');
  expect(pressKey('1234', '5', 4)).toBe('1234');
  expect(pressKey('0', '0', 4, true)).toBe('00');
});

test('le pavé met à jour la valeur', async () => {
  function Harness() {
    const [v, setV] = useState('');
    return (
      <>
        <output aria-label="valeur">{v}</output>
        <Numpad value={v} onChange={setV} />
      </>
    );
  }
  render(<Harness />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '1' }));
  await user.click(screen.getByRole('button', { name: '2' }));
  await user.click(screen.getByRole('button', { name: '00' }));
  await user.click(screen.getByRole('button', { name: 'Effacer' }));
  expect(screen.getByLabelText('valeur')).toHaveTextContent('120');
});
```

`src/ui/AmountDialog.test.tsx` :
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AmountDialog } from './AmountDialog';

test('saisie d’un montant puis validation', async () => {
  const onConfirm = vi.fn();
  render(<AmountDialog title="Montant reçu" symbol="F" onConfirm={onConfirm} onClose={() => {}} />);
  const user = userEvent.setup();
  const confirm = screen.getByRole('button', { name: 'Valider' });
  expect(confirm).toBeDisabled();
  for (const k of ['1', '2', '5', '00']) await user.click(screen.getByRole('button', { name: k }));
  expect(screen.getByLabelText('Montant saisi')).toHaveTextContent('12 500 F');
  await user.click(confirm);
  expect(onConfirm).toHaveBeenCalledWith(12500);
});

test('zéro refusé sauf si autorisé', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<AmountDialog title="A" symbol="F" onConfirm={() => {}} onClose={() => {}} />);
  await user.click(screen.getByRole('button', { name: '0' }));
  expect(screen.getByRole('button', { name: 'Valider' })).toBeDisabled();
  unmount();
  const onConfirm = vi.fn();
  render(<AmountDialog title="B" symbol="F" allowZero onConfirm={onConfirm} onClose={() => {}} />);
  await user.click(screen.getByRole('button', { name: '0' }));
  await user.click(screen.getByRole('button', { name: 'Valider' }));
  expect(onConfirm).toHaveBeenCalledWith(0);
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `npx vitest run src/ui`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Créer le thème et les styles communs**

`src/ui/theme.css` :
```css
:root {
  --bg: #f3f4f6;
  --surface: #ffffff;
  --surface-2: #eef0f3;
  --surface-3: #e4e7eb;
  --text: #15171c;
  --muted: #6b7280;
  --border: #e3e6ea;
  --accent: #0e7a4f;
  --accent-strong: #0a5f3d;
  --accent-soft: #e2f3ea;
  --on-accent: #ffffff;
  --danger: #c62828;
  --danger-soft: #fdecec;
  --warning: #b45309;
  --warning-soft: #fef3e2;
  --radius: 12px;
  --radius-sm: 8px;
  --shadow: 0 8px 24px rgba(17, 24, 39, 0.12);
  --font: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color-scheme: light;
}

* { box-sizing: border-box; }
html, body, #root { height: 100%; margin: 0; }
body {
  font-family: var(--font);
  font-size: 15px;
  background: var(--bg);
  color: var(--text);
  -webkit-tap-highlight-color: transparent;
}
button, input, select, textarea { font: inherit; color: inherit; }
h1, h2, h3 { margin: 0; }
h1 { font-size: 22px; }
h2 { font-size: 18px; }
```

`src/ui/ui.css` :
```css
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 44px; padding: 0 16px; border-radius: var(--radius-sm);
  border: 1px solid transparent; font-weight: 600; cursor: pointer;
}
.btn:disabled { opacity: 0.45; cursor: not-allowed; }
.btn-lg { min-height: 56px; font-size: 17px; padding: 0 20px; }
.btn-block { width: 100%; }
.btn-primary { background: var(--accent); color: var(--on-accent); }
.btn-primary:not(:disabled):active { background: var(--accent-strong); }
.btn-secondary { background: var(--surface-2); color: var(--accent-strong); }
.btn-ghost { background: transparent; color: var(--accent-strong); }
.btn-danger { background: var(--danger-soft); color: var(--danger); }

.icon-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 44px; height: 44px; border-radius: var(--radius-sm);
  border: none; background: var(--surface-2); cursor: pointer;
}

.input, select.input, textarea.input {
  width: 100%; min-height: 44px; padding: 8px 12px;
  border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--surface);
}
.input:focus { outline: 2px solid var(--accent); outline-offset: -1px; }

.field { display: flex; flex-direction: column; gap: 6px; }
.field-label { font-size: 13px; font-weight: 600; color: var(--muted); }
.field-hint { font-size: 12px; color: var(--muted); }
.field-error { font-size: 13px; color: var(--danger); }

.modal-backdrop {
  position: fixed; inset: 0; z-index: 50; background: rgba(15, 23, 42, 0.45);
  display: flex; align-items: center; justify-content: center; padding: 16px;
}
.modal {
  width: min(480px, 100%); max-height: calc(100dvh - 32px); display: flex; flex-direction: column;
  background: var(--surface); border-radius: var(--radius); box-shadow: var(--shadow);
}
.modal-wide { width: min(760px, 100%); }
.modal-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 16px 8px; }
.modal-body { padding: 8px 16px 16px; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.modal-footer { padding: 12px 16px 16px; border-top: 1px solid var(--border); display: flex; gap: 8px; }
@media (max-width: 767px) {
  .modal-backdrop { align-items: flex-end; padding: 0; }
  .modal, .modal-wide { width: 100%; border-radius: var(--radius) var(--radius) 0 0; max-height: 92dvh; }
}

.numpad { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.numpad-key {
  min-height: 60px; border: none; border-radius: var(--radius-sm); background: var(--surface-2);
  font-size: 24px; font-weight: 600; display: flex; align-items: center; justify-content: center; cursor: pointer;
}
.numpad-key:active { background: var(--surface-3); }

.amount-display { display: block; text-align: center; font-size: 36px; font-weight: 700; padding: 8px 0; }

.tabs { display: flex; gap: 4px; overflow-x: auto; border-bottom: 1px solid var(--border); scrollbar-width: none; }
.tab {
  flex: none; padding: 12px 14px; border: none; background: none; font-weight: 600; color: var(--muted);
  border-bottom: 2px solid transparent; cursor: pointer;
}
.tab-active { color: var(--text); border-bottom-color: var(--text); }

.kpi { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px; }
.kpi-value { font-size: 26px; font-weight: 700; }
.kpi-label { color: var(--muted); margin-top: 4px; }
.kpi-change { margin-top: 6px; font-size: 13px; font-weight: 600; }
.kpi-change.up { color: var(--accent); }
.kpi-change.down { color: var(--danger); }

.toasts { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 60; display: flex; flex-direction: column; gap: 8px; }
.toast {
  display: flex; align-items: center; gap: 16px; padding: 12px 16px; border-radius: var(--radius-sm);
  background: #1f2937; color: #fff; box-shadow: var(--shadow);
}
.toast button { border: none; background: none; color: #6ee7b7; font-weight: 700; cursor: pointer; }

.page { display: flex; flex-direction: column; gap: 16px; padding: 20px; height: 100%; overflow: auto; }
.page-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.toolbar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.list { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
.list-row {
  display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 16px; min-height: 56px;
  border: none; border-bottom: 1px solid var(--border); background: none; text-align: left; cursor: pointer;
}
.list-row:last-child { border-bottom: none; }
.list-row-main { flex: 1; min-width: 0; }
.list-row-title { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.list-row-sub { font-size: 13px; color: var(--muted); }
.tag { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 700; background: var(--surface-2); }
.tag-danger { background: var(--danger-soft); color: var(--danger); }
.tag-warning { background: var(--warning-soft); color: var(--warning); }
.tag-success { background: var(--accent-soft); color: var(--accent-strong); }
.empty { padding: 40px 16px; text-align: center; color: var(--muted); }
.grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 767px) { .grid-2 { grid-template-columns: 1fr; } .page { padding: 16px; } }
.muted { color: var(--muted); }
.money { font-variant-numeric: tabular-nums; white-space: nowrap; }
```

- [ ] **Step 4: Implémenter les composants**

`src/ui/Button.tsx` :
```tsx
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'md' | 'lg';
  block?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', block = false, className = '', type = 'button', ...rest }: Props) {
  const classes = ['btn', `btn-${variant}`, `btn-${size}`, block ? 'btn-block' : '', className].filter(Boolean).join(' ');
  return <button type={type} className={classes} {...rest} />;
}
```

`src/ui/Modal.tsx` :
```tsx
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  title: string;
  onClose(): void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

export function Modal({ title, onClose, children, footer, wide = false }: Props) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={wide ? 'modal modal-wide' : 'modal'}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-footer">{footer}</footer>}
      </div>
    </div>
  );
}
```

`src/ui/Numpad.tsx` :
```tsx
import { Delete } from 'lucide-react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'];

export function pressKey(value: string, key: string, maxLength = 9, keepZeros = false): string {
  if (key === 'del') return value.slice(0, -1);
  const joined = value + key;
  const next = keepZeros ? joined : joined.replace(/^0+(?=\d)/, '');
  return next.length > maxLength ? value : next;
}

interface Props {
  value: string;
  onChange(value: string): void;
  maxLength?: number;
  keepZeros?: boolean;
}

export function Numpad({ value, onChange, maxLength = 9, keepZeros = false }: Props) {
  return (
    <div className="numpad">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          className="numpad-key"
          aria-label={k === 'del' ? 'Effacer' : k}
          onClick={() => onChange(pressKey(value, k, maxLength, keepZeros))}
        >
          {k === 'del' ? <Delete size={22} /> : k}
        </button>
      ))}
    </div>
  );
}
```

`src/ui/AmountDialog.tsx` :
```tsx
import { useState, type ReactNode } from 'react';
import { formatMoney } from '../domain/money';
import { Button } from './Button';
import { Modal } from './Modal';
import { Numpad } from './Numpad';

interface Props {
  title: string;
  symbol: string;
  initial?: number | null;
  confirmLabel?: string;
  allowZero?: boolean;
  onConfirm(amount: number): void;
  onClose(): void;
  children?: ReactNode;
}

export function AmountDialog({
  title, symbol, initial = null, confirmLabel = 'Valider', allowZero = false, onConfirm, onClose, children,
}: Props) {
  const [value, setValue] = useState(initial === null ? '' : String(initial));
  const amount = value === '' ? null : Number(value);
  const valid = amount !== null && Number.isInteger(amount) && (allowZero ? amount >= 0 : amount > 0);
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <Button variant="primary" size="lg" block disabled={!valid} onClick={() => valid && onConfirm(amount as number)}>
          {confirmLabel}
        </Button>
      }
    >
      <output className="amount-display" aria-label="Montant saisi">
        {formatMoney(amount ?? 0, symbol)}
      </output>
      {children}
      <Numpad value={value} onChange={setValue} />
    </Modal>
  );
}
```

`src/ui/Tabs.tsx` :
```tsx
interface Props<T extends string> {
  items: { id: T; label: string }[];
  value: T;
  onChange(id: T): void;
  ariaLabel: string;
}

export function Tabs<T extends string>({ items, value, onChange, ariaLabel }: Props<T>) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="tabs">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={it.id === value}
          className={it.id === value ? 'tab tab-active' : 'tab'}
          onClick={() => onChange(it.id)}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}
```

`src/ui/KpiTile.tsx` :
```tsx
interface Props {
  label: string;
  value: string;
  change: number | null;
}

export function KpiTile({ label, value, change }: Props) {
  return (
    <div className="kpi">
      <div className="kpi-value money">{value}</div>
      <div className="kpi-label">{label}</div>
      {change !== null && (
        <div className={change >= 0 ? 'kpi-change up' : 'kpi-change down'}>
          {change >= 0 ? '▲' : '▼'} {Math.abs(change).toLocaleString('fr-FR')} %
        </div>
      )}
    </div>
  );
}
```

`src/ui/Toast.tsx` :
```tsx
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface ToastAction {
  label: string;
  onAction(): void;
}
interface ToastItem {
  id: number;
  message: string;
  action?: ToastAction;
}
interface ToastApi {
  show(message: string, action?: ToastAction): void;
}

const ToastContext = createContext<ToastApi | null>(null);
let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (message: string, action?: ToastAction) => {
      const id = nextToastId++;
      setItems((xs) => [...xs, { id, message, action }]);
      setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );
  const api = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onAction();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('ToastProvider manquant');
  return api;
}
```

`src/ui/Field.tsx` :
```tsx
import type { ReactNode } from 'react';

export const toInt = (s: string): number => (s.trim() === '' ? Number.NaN : Number(s));

interface Props {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, error, hint, children }: Props) {
  // Le <label> n'entoure que le libellé et le champ : l'indication et l'erreur restent
  // en dehors, pour que le nom accessible du champ soit exactement `label`.
  return (
    <div className="field">
      <label className="field">
        <span className="field-label">{label}</span>
        {children}
      </label>
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run src/ui && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(ui): thème, boutons, fenêtres, pavé numérique, onglets, notifications"
```

---

### Task 11: Appareils simulés — scan et impression

**Files:**
- Create: `src/devices/types.ts`, `src/devices/printing.ts`, `src/devices/DevicesProvider.tsx`, `src/devices/ScanSimulatorDialog.tsx`, `src/devices/ReceiptPreviewDialog.tsx`, `src/devices/usePrinting.ts`, `src/devices/devices.css`
- Test: `src/devices/printing.test.ts`, `src/devices/DevicesProvider.test.tsx`

**Interfaces:**
- Consumes: `renderReceipt`, `renderClosure`, `ReceiptData`, `ClosureData` (Task 7), `sessionCashSales` (Task 5), `methodLabel`, `employeeName`, `useDb`, `useStore` (Task 8), `Modal`, `Button`, `useToast` (Task 10).
- Produces:
  - `interface Scanner { scan(): Promise<string | null> }`, `interface Printer { readonly name: string | null; print(lines: string[]): Promise<void> }`, `interface Devices { scanner: Scanner; printer: Printer }`
  - `receiptDataForSale(db: Db, saleId: Id): ReceiptData`, `closureDataForSession(db: Db, sessionId: Id): ClosureData`
  - `DevicesProvider({ children })` (doit être sous `StoreProvider`), `useDevices(): Devices`
  - `usePrinting(): { printSale(saleId: Id): Promise<void>; printClosure(sessionId: Id): Promise<void> }` — en cas d'échec, notification « Ticket non imprimé » avec « Réessayer » (doit être sous `ToastProvider`)
  - Simulation : `scan()` ouvre la fenêtre « Scanner (simulation) » (liste de produits, saisie manuelle, bouton « Code inconnu ») ; `print()` rejette avec `'Aucune imprimante'` si `settings.printerName` est `null`, sinon ouvre la fenêtre « Ticket imprimé (aperçu) ».

- [ ] **Step 1: Écrire les tests qui échouent**

`src/devices/printing.test.ts` :
```ts
import { addProduct, emptyCart } from '../domain/cart';
import { cashPayment } from '../domain/payment';
import { closeCashSession, openCashSession, recordSale } from '../data/actions';
import { createStore } from '../data/store';
import { makeTestDb } from '../data/testDb';
import { closureDataForSession, receiptDataForSale } from './printing';

function setup() {
  const store = createStore(makeTestDb());
  const session = openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 5000 });
  const coca = store.get().products.find((p) => p.id === 'coca')!;
  const cart = addProduct(addProduct(emptyCart, coca), coca);
  const r = recordSale(store, { cart, payments: [cashPayment(800, 1000)!], employeeId: 'emp-caissier' });
  return { store, session, saleId: r.sale.id };
}

test('données du ticket d’une vente', () => {
  const { store, saleId } = setup();
  const d = receiptDataForSale(store.get(), saleId);
  expect(d).toMatchObject({
    shopName: 'Supérette Test', ticketNumber: 'C1-000001', cashierName: 'Moussa', total: 800, symbol: 'F', voided: false,
    lines: [{ label: 'Coca-Cola 33 cl', qty: 2, unitPrice: 400 }],
    payments: [{ label: 'Espèces', amount: 800, received: 1000, change: 200 }],
  });
});

test('données du rapport de clôture', () => {
  const { store, session } = setup();
  closeCashSession(store, { employeeId: 'emp-gerante', countedCash: 5800 });
  expect(closureDataForSession(store.get(), session.id)).toMatchObject({
    employeeName: 'Aïcha', openingFloat: 5000, cashSales: 800, expected: 5800, counted: 5800,
    byMethod: [{ label: 'Espèces', amount: 800 }],
  });
});

test('erreurs explicites', () => {
  const { store, session } = setup();
  expect(() => receiptDataForSale(store.get(), 'inconnue')).toThrow('Vente introuvable');
  expect(() => closureDataForSession(store.get(), session.id)).toThrow('Session non clôturée');
});
```

`src/devices/DevicesProvider.test.tsx` :
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createStore } from '../data/store';
import { StoreProvider } from '../data/StoreContext';
import { makeTestDb } from '../data/testDb';
import { DevicesProvider, useDevices } from './DevicesProvider';

function Probe() {
  const { scanner, printer } = useDevices();
  const [result, setResult] = useState('');
  return (
    <>
      <button onClick={async () => setResult(String(await scanner.scan()))}>scan</button>
      <button onClick={() => printer.print(['Ligne A']).then(() => setResult('imprimé'), (e: Error) => setResult(e.message))}>
        print
      </button>
      <output aria-label="résultat">{result}</output>
    </>
  );
}

function setup(printerName: string | null) {
  const db = makeTestDb();
  db.settings.printerName = printerName;
  render(
    <StoreProvider store={createStore(db)}>
      <DevicesProvider>
        <Probe />
      </DevicesProvider>
    </StoreProvider>,
  );
  return userEvent.setup();
}

test('le scan simulé renvoie le code du produit choisi', async () => {
  const user = setup(null);
  await user.click(screen.getByRole('button', { name: 'scan' }));
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  expect(screen.getByLabelText('résultat')).toHaveTextContent('111');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('fermer le scanner renvoie null', async () => {
  const user = setup(null);
  await user.click(screen.getByRole('button', { name: 'scan' }));
  await user.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(screen.getByLabelText('résultat')).toHaveTextContent('null');
});

test('impression sans imprimante : erreur', async () => {
  const user = setup(null);
  await user.click(screen.getByRole('button', { name: 'print' }));
  expect(await screen.findByText('Aucune imprimante')).toBeInTheDocument();
});

test('impression avec imprimante : aperçu du ticket', async () => {
  const user = setup('Imprimante démo 58 mm');
  await user.click(screen.getByRole('button', { name: 'print' }));
  expect(screen.getByRole('dialog', { name: 'Ticket imprimé (aperçu)' })).toHaveTextContent('Ligne A');
  expect(screen.getByLabelText('résultat')).toHaveTextContent('imprimé');
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `npx vitest run src/devices`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implémenter**

`src/devices/types.ts` :
```ts
export interface Scanner {
  scan(): Promise<string | null>;
}

export interface Printer {
  readonly name: string | null;
  print(lines: string[]): Promise<void>;
}

export interface Devices {
  scanner: Scanner;
  printer: Printer;
}
```

`src/devices/printing.ts` :
```ts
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
```

`src/devices/ScanSimulatorDialog.tsx` :
```tsx
import { useState } from 'react';
import { matchesProduct } from '../domain/search';
import type { Product } from '../domain/types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface Props {
  products: Product[];
  onPick(code: string | null): void;
}

export function ScanSimulatorDialog({ products, onPick }: Props) {
  const [query, setQuery] = useState('');
  const visible = products.filter((p) => p.active && p.barcodes.length > 0 && matchesProduct(p, query)).slice(0, 12);
  return (
    <Modal title="Scanner (simulation)" onClose={() => onPick(null)}>
      <p className="muted">En phase 1, le scan est simulé : choisissez un produit ou saisissez un code.</p>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) onPick(query.trim());
        }}
      >
        <input className="input" style={{ flex: 1 }} placeholder="Code ou nom" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button type="submit" variant="primary">Valider</Button>
      </form>
      <div className="list">
        {visible.map((p) => (
          <button key={p.id} type="button" className="list-row" onClick={() => onPick(p.barcodes[0])}>
            <span className="list-row-main">
              <span className="list-row-title">{p.name}</span>
              <span className="list-row-sub">{p.barcodes[0]}</span>
            </span>
          </button>
        ))}
      </div>
      <Button variant="ghost" onClick={() => onPick('9999999999999')}>Simuler un code inconnu</Button>
    </Modal>
  );
}
```

`src/devices/ReceiptPreviewDialog.tsx` :
```tsx
import { Modal } from '../ui/Modal';

export function ReceiptPreviewDialog({ lines, onClose }: { lines: string[]; onClose(): void }) {
  return (
    <Modal title="Ticket imprimé (aperçu)" onClose={onClose}>
      <pre className="receipt-preview">{lines.join('\n')}</pre>
    </Modal>
  );
}
```

`src/devices/devices.css` :
```css
.receipt-preview {
  margin: 0 auto;
  width: calc(32ch + 32px);
  padding: 16px;
  background: #fff;
  border: 1px dashed var(--border);
  font-family: ui-monospace, Menlo, Consolas, monospace;
  font-size: 13px;
  line-height: 1.45;
  white-space: pre;
  overflow-x: auto;
}
```

`src/devices/DevicesProvider.tsx` :
```tsx
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useDb } from '../data/StoreContext';
import './devices.css';
import { ReceiptPreviewDialog } from './ReceiptPreviewDialog';
import { ScanSimulatorDialog } from './ScanSimulatorDialog';
import type { Devices } from './types';

const DevicesContext = createContext<Devices | null>(null);

export function DevicesProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [pendingScan, setPendingScan] = useState<((code: string | null) => void) | null>(null);
  const [preview, setPreview] = useState<string[] | null>(null);
  const printerName = db.settings.printerName;

  const devices = useMemo<Devices>(
    () => ({
      scanner: {
        scan: () => new Promise<string | null>((resolve) => setPendingScan(() => resolve)),
      },
      printer: {
        name: printerName,
        print: (lines: string[]) => {
          if (printerName === null) return Promise.reject(new Error('Aucune imprimante'));
          setPreview(lines);
          return Promise.resolve();
        },
      },
    }),
    [printerName],
  );

  return (
    <DevicesContext.Provider value={devices}>
      {children}
      {pendingScan && (
        <ScanSimulatorDialog
          products={db.products}
          onPick={(code) => {
            pendingScan(code);
            setPendingScan(null);
          }}
        />
      )}
      {preview && <ReceiptPreviewDialog lines={preview} onClose={() => setPreview(null)} />}
    </DevicesContext.Provider>
  );
}

export function useDevices(): Devices {
  const devices = useContext(DevicesContext);
  if (!devices) throw new Error('DevicesProvider manquant');
  return devices;
}
```

`src/devices/usePrinting.ts` :
```ts
import { useCallback, useMemo } from 'react';
import { renderClosure, renderReceipt } from '../domain/receipt';
import type { Id } from '../domain/types';
import { useStore } from '../data/StoreContext';
import { useToast } from '../ui/Toast';
import { useDevices } from './DevicesProvider';
import { closureDataForSession, receiptDataForSale } from './printing';

export function usePrinting() {
  const store = useStore();
  const { printer } = useDevices();
  const toast = useToast();

  const printLines = useCallback(
    async (build: () => string[]) => {
      const attempt = async (): Promise<void> => {
        try {
          await printer.print(build());
        } catch {
          toast.show('Ticket non imprimé', { label: 'Réessayer', onAction: () => void attempt() });
        }
      };
      await attempt();
    },
    [printer, toast],
  );

  return useMemo(
    () => ({
      printSale: (saleId: Id) => printLines(() => renderReceipt(receiptDataForSale(store.get(), saleId))),
      printClosure: (sessionId: Id) => printLines(() => renderClosure(closureDataForSession(store.get(), sessionId))),
    }),
    [printLines, store],
  );
}
```

- [ ] **Step 4: Vérifier**

Run: `npx vitest run src/devices && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat(devices): scan et impression simulés, données du ticket et de la clôture"
```

---

### Task 12: Coquille de l'application — PIN, navigation, routes

**Files:**
- Create: `src/app/AuthContext.tsx`, `src/app/PinLock.tsx`, `src/app/PosCartContext.tsx`, `src/app/NavRail.tsx`, `src/app/AppShell.tsx`, `src/app/RequirePermission.tsx`, `src/app/PlusScreen.tsx`, `src/app/routes.tsx`, `src/app/shell.css`, `src/test/renderApp.tsx`
- Modify: `src/App.tsx` (remplacement complet), `src/main.tsx` (remplacement complet), `src/data/labels.ts` (ajout de `roleLabel` et `initials`)
- Test: `src/App.test.tsx` (remplacement complet)

**Interfaces:**
- Consumes: `useDb`, `createStore`, `loadPersisted`, `STORAGE_KEY` (Task 8), `createDemoDb` (Task 9), `DevicesProvider`, `useDevices` (Task 11), `Numpad`, `Button`, `ToastProvider` (Task 10), `can`, `verifyPin`.
- Produces:
  - `App({ store }: { store: Store })`
  - `AuthProvider`, `useAuth(): { employee: Employee | null; signIn(e: Employee): void; lock(): void; can(action: Action): boolean }`
  - `PosCartProvider`, `usePosCart(): { cart: Cart; setCart: Dispatch<SetStateAction<Cart>> }` (le panier survit aux changements d'écran)
  - `RequirePermission({ action, children })` — redirige vers `/caisse` si interdit
  - `NAV_ITEMS`, `StatusPills()`
  - `AppRoutes()` dans `src/app/routes.tsx` : les tâches suivantes y **ajoutent** leurs `<Route>` juste avant la ligne `{/* routes des écrans */}`
  - `roleLabel(role: Role): string` (`Gérante` / `Caissier`), `initials(name: string): string`
  - Aide de test `renderApp(opts?: { db?: Db; path?: string; as?: 'manager' | 'cashier' }): Promise<{ store: Store; user: UserEvent }>`

- [ ] **Step 1: Ajouter à `src/data/labels.ts`**

```ts
import type { Role } from '../domain/types';

export function roleLabel(role: Role): string {
  return role === 'manager' ? 'Gérante' : 'Caissier';
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}
```
(Fusionner l'import de `Role` avec l'import existant de `../domain/types`.)

- [ ] **Step 2: Écrire l'aide de test et le test qui échoue**

`src/test/renderApp.tsx` :
```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';
import { createStore } from '../data/store';
import { makeTestDb } from '../data/testDb';
import type { Db } from '../domain/types';

export async function renderApp(opts: { db?: Db; path?: string; as?: 'manager' | 'cashier' } = {}) {
  window.history.pushState({}, '', opts.path ?? '/');
  const store = createStore(opts.db ?? makeTestDb());
  const user = userEvent.setup();
  render(<App store={store} />);
  if (opts.as) {
    const manager = opts.as === 'manager';
    await user.click(screen.getByRole('button', { name: manager ? /Aïcha/ : /Moussa/ }));
    for (const digit of manager ? '1234' : '0000') {
      await user.click(screen.getByRole('button', { name: digit }));
    }
    await screen.findByRole('navigation', { name: 'Navigation principale' });
  }
  return { store, user };
}
```

`src/App.test.tsx` (remplace le test de la Task 1) :
```tsx
import { screen, within } from '@testing-library/react';
import { renderApp } from './test/renderApp';

test('écran de verrouillage : choix de la personne puis PIN', async () => {
  const { user } = await renderApp();
  expect(screen.getByRole('heading', { name: 'Supérette Test' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Moussa/ }));
  for (const d of '1111') await user.click(screen.getByRole('button', { name: d }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Code incorrect');
  for (const d of '0000') await user.click(screen.getByRole('button', { name: d }));
  const nav = await screen.findByRole('navigation', { name: 'Navigation principale' });
  expect(within(nav).getByRole('link', { name: 'Caisse' })).toBeInTheDocument();
  expect(within(nav).getByRole('link', { name: 'Ventes' })).toBeInTheDocument();
  expect(within(nav).queryByRole('link', { name: 'Rapports' })).not.toBeInTheDocument();
});

test('la gérante voit tous les menus', async () => {
  await renderApp({ as: 'manager' });
  const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
  for (const label of ['Caisse', 'Ventes', 'Produits', 'Stock', 'Achats', 'Rapports', 'Réglages']) {
    expect(within(nav).getByRole('link', { name: label })).toBeInTheDocument();
  }
});

test('verrouiller revient à l’écran de PIN', async () => {
  const { user } = await renderApp({ as: 'cashier' });
  await user.click(screen.getAllByRole('button', { name: /Verrouiller/ })[0]);
  expect(screen.getByText('Qui êtes-vous ?')).toBeInTheDocument();
});

test('Plus n’affiche que les écrans autorisés', async () => {
  await renderApp({ as: 'cashier', path: '/plus' });
  expect(screen.getByRole('heading', { name: 'Plus' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Réglages' })).not.toBeInTheDocument();
});
```

- [ ] **Step 3: Vérifier qu'il échoue**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL — `App` n'accepte pas de `store`, pas d'écran de verrouillage.

- [ ] **Step 4: Implémenter**

`src/app/AuthContext.tsx` :
```tsx
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { can as roleCan, type Action } from '../domain/permissions';
import type { Employee, Id } from '../domain/types';
import { useDb } from '../data/StoreContext';

interface AuthApi {
  employee: Employee | null;
  signIn(e: Employee): void;
  lock(): void;
  can(action: Action): boolean;
}

const AuthContext = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [employeeId, setEmployeeId] = useState<Id | null>(null);
  const employee = db.employees.find((e) => e.id === employeeId && e.active) ?? null;
  const api = useMemo<AuthApi>(
    () => ({
      employee,
      signIn: (e) => setEmployeeId(e.id),
      lock: () => setEmployeeId(null),
      can: (action) => employee !== null && roleCan(employee.role, action),
    }),
    [employee],
  );
  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthApi {
  const api = useContext(AuthContext);
  if (!api) throw new Error('AuthProvider manquant');
  return api;
}
```

`src/app/PinLock.tsx` :
```tsx
import { useEffect, useState } from 'react';
import { verifyPin } from '../domain/pin';
import type { Employee } from '../domain/types';
import { initials, roleLabel } from '../data/labels';
import { useDb } from '../data/StoreContext';
import { Button } from '../ui/Button';
import { Numpad } from '../ui/Numpad';
import { useAuth } from './AuthContext';

export function PinLock() {
  const db = useDb();
  const { signIn } = useAuth();
  const [selected, setSelected] = useState<Employee | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selected || pin.length < 4) return;
    let cancelled = false;
    void verifyPin(selected, pin).then((ok) => {
      if (cancelled) return;
      if (ok) signIn(selected);
      else {
        setError('Code incorrect');
        setPin('');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pin, selected, signIn]);

  return (
    <main className="lock">
      <div className="lock-card">
        <h1>{db.settings.shopName}</h1>
        {selected === null ? (
          <>
            <p className="muted">Qui êtes-vous ?</p>
            <div className="lock-people">
              {db.employees
                .filter((e) => e.active)
                .map((e) => (
                  <button key={e.id} type="button" className="lock-person" onClick={() => setSelected(e)}>
                    <span className="avatar" aria-hidden="true">{initials(e.name)}</span>
                    <span>{e.name}</span>
                    <span className="muted">{roleLabel(e.role)}</span>
                  </button>
                ))}
            </div>
          </>
        ) : (
          <>
            <p>Code de {selected.name}</p>
            <div className="pin-dots" aria-label={`${pin.length} chiffres saisis`}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={i < pin.length ? 'dot filled' : 'dot'} />
              ))}
            </div>
            {error && (
              <p role="alert" className="field-error">
                {error}
              </p>
            )}
            <Numpad
              value={pin}
              maxLength={4}
              keepZeros
              onChange={(v) => {
                setError('');
                setPin(v);
              }}
            />
            <Button
              variant="ghost"
              onClick={() => {
                setSelected(null);
                setPin('');
                setError('');
              }}
            >
              Changer de personne
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
```

Note : après « Code incorrect », la saisie suivante vide le message (`onChange`), donc le test retape `0000` et l'alerte disparaît.

`src/app/PosCartContext.tsx` :
```tsx
import { createContext, useContext, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { emptyCart } from '../domain/cart';
import type { Cart } from '../domain/types';

interface PosCartApi {
  cart: Cart;
  setCart: Dispatch<SetStateAction<Cart>>;
}

const PosCartContext = createContext<PosCartApi | null>(null);

export function PosCartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(emptyCart);
  const api = useMemo(() => ({ cart, setCart }), [cart]);
  return <PosCartContext.Provider value={api}>{children}</PosCartContext.Provider>;
}

export function usePosCart(): PosCartApi {
  const api = useContext(PosCartContext);
  if (!api) throw new Error('PosCartProvider manquant');
  return api;
}
```

`src/app/NavRail.tsx` :
```tsx
import {
  BarChart3, Boxes, Cloud, Lock, Menu, Package, Printer, Receipt, Settings, ShoppingCart, Truck, type LucideIcon,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { Action } from '../domain/permissions';
import { useDevices } from '../devices/DevicesProvider';
import { useAuth } from './AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  action: Action;
  phone: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/caisse', label: 'Caisse', icon: ShoppingCart, action: 'pos', phone: true },
  { to: '/ventes', label: 'Ventes', icon: Receipt, action: 'sales.view', phone: true },
  { to: '/produits', label: 'Produits', icon: Package, action: 'products.edit', phone: false },
  { to: '/stock', label: 'Stock', icon: Boxes, action: 'stock.view', phone: true },
  { to: '/achats', label: 'Achats', icon: Truck, action: 'purchases', phone: false },
  { to: '/rapports', label: 'Rapports', icon: BarChart3, action: 'reports', phone: true },
  { to: '/reglages', label: 'Réglages', icon: Settings, action: 'settings', phone: false },
];

export function StatusPills() {
  const { printer } = useDevices();
  return (
    <>
      <span className="status-pill" title={printer.name ?? 'Aucune imprimante'}>
        <Printer size={16} aria-hidden="true" /> {printer.name ? 'Imprimante ✓' : 'Pas d’imprimante'}
      </span>
      <span className="status-pill" title="Phase 1 : données locales de démonstration">
        <Cloud size={16} aria-hidden="true" /> Mode démo
      </span>
    </>
  );
}

const linkClass = (extra: string) => ({ isActive }: { isActive: boolean }) =>
  ['nav-item', extra, isActive ? 'active' : ''].filter(Boolean).join(' ');

export function NavRail() {
  const { can, lock, employee } = useAuth();
  const items = NAV_ITEMS.filter((i) => can(i.action));
  return (
    <nav className="nav" aria-label="Navigation principale">
      <div className="nav-items">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} className={linkClass(i.phone ? '' : 'tablet-only')}>
            <i.icon size={22} aria-hidden="true" />
            <span>{i.label}</span>
          </NavLink>
        ))}
        <NavLink to="/plus" className={linkClass('phone-only')}>
          <Menu size={22} aria-hidden="true" />
          <span>Plus</span>
        </NavLink>
      </div>
      <div className="nav-status tablet-only">
        <StatusPills />
        <button type="button" className="nav-item" onClick={lock} aria-label={`Verrouiller (${employee?.name ?? ''})`}>
          <Lock size={22} aria-hidden="true" />
          <span>{employee?.name}</span>
        </button>
      </div>
    </nav>
  );
}
```

`src/app/AppShell.tsx` :
```tsx
import { Outlet } from 'react-router-dom';
import { NavRail, StatusPills } from './NavRail';

export function AppShell() {
  return (
    <div className="shell">
      <NavRail />
      <div className="statusbar phone-only">
        <StatusPills />
      </div>
      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  );
}
```

`src/app/RequirePermission.tsx` :
```tsx
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import type { Action } from '../domain/permissions';
import { useAuth } from './AuthContext';

export function RequirePermission({ action, children }: { action: Action; children: ReactNode }) {
  const { can } = useAuth();
  return can(action) ? <>{children}</> : <Navigate to="/caisse" replace />;
}
```

`src/app/PlusScreen.tsx` :
```tsx
import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { roleLabel } from '../data/labels';
import { useAuth } from './AuthContext';
import { NAV_ITEMS, StatusPills } from './NavRail';

export function PlusScreen() {
  const { can, lock, employee } = useAuth();
  const items = NAV_ITEMS.filter((i) => !i.phone && can(i.action));
  return (
    <div className="page">
      <h1>Plus</h1>
      {items.length > 0 && (
        <div className="list">
          {items.map((i) => (
            <Link key={i.to} to={i.to} className="list-row">
              <i.icon size={20} aria-hidden="true" />
              <span className="list-row-main list-row-title">{i.label}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="toolbar">
        <StatusPills />
      </div>
      <div className="list">
        <button type="button" className="list-row" onClick={lock} aria-label={`Verrouiller (${employee?.name ?? ''})`}>
          <Lock size={20} aria-hidden="true" />
          <span className="list-row-main">
            <span className="list-row-title">Changer d’utilisateur</span>
            <span className="list-row-sub">
              {employee?.name} · {employee ? roleLabel(employee.role) : ''}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
```

`src/app/routes.tsx` :
```tsx
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PlusScreen } from './PlusScreen';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/caisse" replace />} />
        <Route path="plus" element={<PlusScreen />} />
        {/* routes des écrans */}
        <Route path="*" element={<p className="empty">Page introuvable</p>} />
      </Route>
    </Routes>
  );
}
```

`src/app/shell.css` :
```css
.shell { display: grid; grid-template-columns: 88px minmax(0, 1fr); height: 100dvh; }
.shell-main { min-width: 0; min-height: 0; overflow: hidden; }
.nav {
  display: flex; flex-direction: column; justify-content: space-between; gap: 12px;
  background: var(--surface); border-right: 1px solid var(--border); padding: 12px 8px; overflow-y: auto;
}
.nav-items, .nav-status { display: flex; flex-direction: column; gap: 4px; }
.nav-item {
  display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 10px 4px;
  border: none; border-radius: var(--radius-sm); background: none; color: var(--muted);
  font-size: 12px; font-weight: 600; text-decoration: none; cursor: pointer;
}
.nav-item.active { background: var(--accent-soft); color: var(--accent-strong); }
.status-pill {
  display: inline-flex; align-items: center; justify-content: center; gap: 4px;
  padding: 4px; font-size: 11px; color: var(--muted); text-align: center;
}
.phone-only { display: none !important; }
a.list-row { color: inherit; text-decoration: none; }

@media (max-width: 767px) {
  .shell { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto; }
  .statusbar { grid-row: 1; justify-content: flex-end; gap: 12px; padding: 4px 12px; background: var(--surface); border-bottom: 1px solid var(--border); }
  .shell-main { grid-row: 2; }
  .nav {
    grid-row: 3; flex-direction: row; border-right: none; border-top: 1px solid var(--border);
    padding: 4px 8px calc(4px + env(safe-area-inset-bottom));
  }
  .nav-items { flex-direction: row; justify-content: space-around; width: 100%; }
  .nav-item { flex: 1; }
  .tablet-only { display: none !important; }
  .phone-only { display: flex !important; }
}

.lock { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 16px; }
.lock-card {
  width: min(420px, 100%); display: flex; flex-direction: column; gap: 16px; padding: 24px;
  background: var(--surface); border-radius: var(--radius); box-shadow: var(--shadow); text-align: center;
}
.lock-people { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 12px; }
.lock-person {
  display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 16px 8px;
  border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); cursor: pointer;
}
.avatar {
  width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: var(--accent-soft); color: var(--accent-strong); font-size: 20px; font-weight: 700;
}
.pin-dots { display: flex; justify-content: center; gap: 16px; }
.dot { width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--text); }
.dot.filled { background: var(--text); }
```

`src/App.tsx` (remplacement complet) :
```tsx
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './app/AuthContext';
import { PinLock } from './app/PinLock';
import { PosCartProvider } from './app/PosCartContext';
import { AppRoutes } from './app/routes';
import './app/shell.css';
import type { Store } from './data/store';
import { StoreProvider } from './data/StoreContext';
import { DevicesProvider } from './devices/DevicesProvider';
import './ui/theme.css';
import { ToastProvider } from './ui/Toast';
import './ui/ui.css';

function Gate() {
  const { employee } = useAuth();
  return employee ? <AppRoutes /> : <PinLock />;
}

export function App({ store }: { store: Store }) {
  return (
    <StoreProvider store={store}>
      <ToastProvider>
        <DevicesProvider>
          <AuthProvider>
            <PosCartProvider>
              <BrowserRouter>
                <Gate />
              </BrowserRouter>
            </PosCartProvider>
          </AuthProvider>
        </DevicesProvider>
      </ToastProvider>
    </StoreProvider>
  );
}
```

`src/main.tsx` (remplacement complet) :
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createStore, loadPersisted, STORAGE_KEY } from './data/store';
import { createDemoDb } from './demo/seed';

const store = createStore(loadPersisted(STORAGE_KEY) ?? createDemoDb(), STORAGE_KEY);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Vérifier dans le navigateur**

Démarrer l'aperçu avec `preview_start {name: "superette-dev"}`. Vérifier : l'écran « Supérette du Quartier » propose Aïcha et Moussa ; PIN `1234` pour Aïcha ouvre la barre de navigation verticale (7 entrées) ; en largeur 375 px (`resize_window` preset `mobile`) la barre passe en bas avec Caisse, Ventes, Stock, Rapports, Plus. Remettre `preset: "desktop"` ensuite.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(app): verrouillage par PIN, navigation tablette et téléphone, routes"
```

---

### Task 13: Écran Caisse — ouverture, grille de produits, panier

**Files:**
- Create: `src/features/pos/PosScreen.tsx`, `src/features/pos/OpenSessionPanel.tsx`, `src/features/pos/ProductGrid.tsx`, `src/features/pos/CartPanel.tsx`, `src/features/pos/QtyDialog.tsx`, `src/features/pos/CustomSaleDialog.tsx`, `src/features/pos/HeldCartsDialog.tsx`, `src/features/pos/pos.css`
- Modify: `src/app/routes.tsx` (route `/caisse`)
- Test: `src/features/pos/pos.test.tsx`

**Interfaces:**
- Consumes: `usePosCart`, `useAuth` (Task 12), `useDevices` (Task 11), `useDb`, `useStore`, `useStockLevels`, actions `openCashSession`, `holdCart`, `resumeHeldCart`, `deleteHeldCart` (Task 8), domaine panier/recherche/stock, UI (Task 10).
- Produces:
  - `PosScreen()` — contient l'état `dialog: null | 'custom' | 'held' | 'cart' | 'pay'` et le marqueur `{/* paiement */}` où la Task 14 branche le paiement.
  - `CartPanel({ cart: Cart; symbol: string; onLineClick(index: number): void; onClear(): void; onCheckout(): void })` — région `aria-label="Panier"`, bouton principal `Encaisser <total>`.
  - `ProductGrid` — région `aria-label="Produits"`.

- [ ] **Step 1: Écrire le test qui échoue**

`src/features/pos/pos.test.tsx` :
```tsx
import { screen, within } from '@testing-library/react';
import { openCashSession } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

function dbWithOpenSession() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  return s.get();
}

const products = () => screen.getByRole('region', { name: 'Produits' });
const cart = () => screen.getByRole('region', { name: 'Panier' });

test('caisse fermée : ouverture avec fond de caisse', async () => {
  const { user, store } = await renderApp({ as: 'cashier', path: '/caisse' });
  expect(screen.getByRole('heading', { name: 'Caisse fermée' })).toBeInTheDocument();
  for (const k of ['1', '00', '00']) await user.click(screen.getByRole('button', { name: k }));
  await user.click(screen.getByRole('button', { name: 'Ouvrir la caisse' }));
  expect(products()).toBeInTheDocument();
  expect(store.get().cashSessions[0].openingFloat).toBe(10000);
});

test('toucher une tuile ajoute au panier ; toucher la ligne change la quantité', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  await user.click(within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  expect(within(cart()).getByText('2×')).toBeInTheDocument();
  expect(within(cart()).getByRole('button', { name: 'Encaisser 800 F' })).toBeEnabled();
  await user.click(within(cart()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  const dialog = screen.getByRole('dialog', { name: 'Coca-Cola 33 cl' });
  await user.click(within(dialog).getByRole('button', { name: 'Effacer' }));
  await user.click(within(dialog).getByRole('button', { name: '5' }));
  await user.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(within(cart()).getByText('5×')).toBeInTheDocument();
});

test('recherche par nom et douchette (code + Entrée)', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  const search = screen.getByRole('searchbox', { name: 'Rechercher un produit' });
  await user.type(search, 'riz');
  expect(within(products()).getByRole('button', { name: /Riz parfumé 1 kg/ })).toBeInTheDocument();
  expect(within(products()).queryByRole('button', { name: /Coca-Cola/ })).not.toBeInTheDocument();
  await user.clear(search);
  await user.type(search, '222{Enter}');
  expect(search).toHaveValue('');
  expect(within(cart()).getByRole('button', { name: /Riz parfumé 1 kg/ })).toBeInTheDocument();
});

test('scan simulé : produit connu ajouté, code inconnu signalé au caissier', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  await user.click(screen.getByRole('button', { name: 'Scanner' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Scanner (simulation)' })).getByRole('button', { name: /Riz parfumé/ }));
  expect(within(cart()).getByRole('button', { name: /Riz parfumé 1 kg/ })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Scanner' }));
  await user.click(screen.getByRole('button', { name: 'Simuler un code inconnu' }));
  expect(await screen.findByText('Produit inconnu (9999999999999)')).toBeInTheDocument();
});

test('vente libre et panier en attente', async () => {
  const { user } = await renderApp({ db: dbWithOpenSession(), as: 'cashier', path: '/caisse' });
  await user.click(within(products()).getByRole('button', { name: 'Vente libre' }));
  const dialog = screen.getByRole('dialog', { name: 'Vente libre' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Libellé' }), 'Sachet de glace');
  await user.click(within(dialog).getByRole('button', { name: '2' }));
  await user.click(within(dialog).getByRole('button', { name: '5' }));
  await user.click(within(dialog).getByRole('button', { name: '0' }));
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  expect(within(cart()).getByRole('button', { name: /Sachet de glace/ })).toBeInTheDocument();

  await user.click(within(products()).getByRole('button', { name: 'Mettre en attente' }));
  expect(within(cart()).getByText('Scannez ou touchez un produit')).toBeInTheDocument();
  await user.click(within(products()).getByRole('button', { name: 'Paniers en attente (1)' }));
  await user.click(screen.getByRole('button', { name: /^Panier 1/ }));
  expect(within(cart()).getByRole('button', { name: /Sachet de glace/ })).toBeInTheDocument();
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/features/pos`
Expected: FAIL — « Caisse fermée » introuvable (route absente).

- [ ] **Step 3: Implémenter**

`src/features/pos/pos.css` :
```css
.pos { display: grid; grid-template-columns: minmax(0, 1fr) 380px; height: 100%; }
.pos-catalog { display: flex; flex-direction: column; gap: 12px; padding: 16px; min-height: 0; overflow: hidden; }
.pos-search { display: flex; gap: 8px; }
.search-box {
  flex: 1; display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 0 4px 0 12px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-sm);
}
.search-box input { flex: 1; min-width: 0; min-height: 46px; border: none; outline: none; background: none; }
.pos-grid {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px;
  overflow-y: auto; align-content: start; padding-bottom: 16px;
}
.tile {
  position: relative; aspect-ratio: 1 / 0.82; overflow: hidden; display: flex; flex-direction: column;
  justify-content: flex-end; align-items: flex-start; gap: 2px; padding: 12px; border: none;
  border-radius: var(--radius); color: #fff; text-align: left; cursor: pointer;
  background-size: cover; background-position: center;
}
.tile::before { content: ''; position: absolute; inset: 0; background: linear-gradient(to top, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0) 70%); }
.tile > * { position: relative; }
.tile-name { font-weight: 700; line-height: 1.2; }
.tile-price { font-size: 13px; opacity: 0.92; }
.tile-badge {
  position: absolute; top: 8px; right: 8px; padding: 2px 6px; border-radius: 999px;
  background: var(--warning-soft); color: var(--warning); font-size: 11px; font-weight: 700;
}
.tile-action { background: var(--surface); color: var(--text); border: 1px solid var(--border); }
.tile-action::before { display: none; }
.tile-action svg { color: var(--accent); margin-bottom: auto; }
.tile-action:disabled { opacity: 0.45; cursor: not-allowed; }
.cart { display: flex; flex-direction: column; min-height: 0; background: var(--surface); border-left: 1px solid var(--border); }
.cart-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 16px; }
.cart-lines { flex: 1; overflow-y: auto; }
.cart-line {
  display: flex; align-items: flex-start; gap: 12px; width: 100%; padding: 12px 16px; border: none;
  border-bottom: 1px solid var(--border); background: none; text-align: left; cursor: pointer;
}
.qty-badge { min-width: 36px; padding: 2px 6px; border-radius: var(--radius-sm); background: var(--surface-2); font-weight: 700; text-align: center; }
.cart-footer { display: flex; flex-direction: column; gap: 8px; padding: 16px; border-top: 1px solid var(--border); }
.cart-total-row { display: flex; justify-content: space-between; font-size: 18px; font-weight: 700; }
.pos-cartbar { display: none; }
.session-card {
  max-width: 420px; margin: 40px auto; display: flex; flex-direction: column; gap: 16px; padding: 24px;
  background: var(--surface); border-radius: var(--radius); box-shadow: var(--shadow);
}
@media (max-width: 767px) {
  .pos { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; }
  .pos > .cart { display: none; }
  .pos-catalog { padding: 12px; }
  .pos-grid { grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
  .pos-cartbar { display: flex; padding: 8px 12px; background: var(--surface); border-top: 1px solid var(--border); }
  .session-card { margin: 16px; }
}
```

`src/features/pos/OpenSessionPanel.tsx` :
```tsx
import { useState } from 'react';
import { useAuth } from '../../app/AuthContext';
import { openCashSession } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { Button } from '../../ui/Button';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';

export function OpenSessionPanel() {
  const store = useStore();
  const db = useDb();
  const { employee } = useAuth();
  const toast = useToast();
  const [value, setValue] = useState('');
  const amount = value === '' ? 0 : Number(value);
  return (
    <div className="page">
      <div className="session-card">
        <h1>Caisse fermée</h1>
        <p className="muted">Comptez les espèces présentes dans le tiroir (fond de caisse), puis ouvrez la caisse.</p>
        <output className="amount-display money" aria-label="Fond de caisse">
          {formatMoney(amount, db.settings.currencySymbol)}
        </output>
        <Numpad value={value} onChange={setValue} />
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() => {
            try {
              openCashSession(store, { employeeId: employee!.id, openingFloat: amount });
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Ouvrir la caisse
        </Button>
      </div>
    </div>
  );
}
```

`src/features/pos/ProductGrid.tsx` :
```tsx
import type { ReactNode } from 'react';
import { formatMoney } from '../../domain/money';
import { needsRestock, stockOf } from '../../domain/stock';
import type { Category, Id, Product } from '../../domain/types';

interface Props {
  products: Product[];
  categories: Category[];
  levels: Map<Id, number>;
  symbol: string;
  onPick(p: Product): void;
  actions: ReactNode;
}

export function ProductGrid({ products, categories, levels, symbol, onPick, actions }: Props) {
  const colorOf = (id: Id) => categories.find((c) => c.id === id)?.color ?? '#475569';
  return (
    <section className="pos-grid" aria-label="Produits">
      {actions}
      {products.map((p) => {
        const level = stockOf(levels, p.id);
        return (
          <button
            key={p.id}
            type="button"
            className="tile"
            style={p.photo ? { backgroundImage: `url(${p.photo})` } : { background: colorOf(p.categoryId) }}
            onClick={() => onPick(p)}
          >
            {needsRestock(p, level) && <span className="tile-badge">Stock {level}</span>}
            <span className="tile-name">{p.name}</span>
            <span className="tile-price">{formatMoney(p.salePrice, symbol)}</span>
          </button>
        );
      })}
      {products.length === 0 && <p className="empty">Aucun produit</p>}
    </section>
  );
}
```

`src/features/pos/CartPanel.tsx` :
```tsx
import { Trash2 } from 'lucide-react';
import { cartCount, cartTotal, lineTotal } from '../../domain/cart';
import { formatMoney } from '../../domain/money';
import type { Cart } from '../../domain/types';
import { Button } from '../../ui/Button';

interface Props {
  cart: Cart;
  symbol: string;
  onLineClick(index: number): void;
  onClear(): void;
  onCheckout(): void;
}

export function CartPanel({ cart, symbol, onLineClick, onClear, onCheckout }: Props) {
  const money = (n: number) => formatMoney(n, symbol);
  const total = cartTotal(cart);
  const count = cartCount(cart);
  return (
    <section className="cart" aria-label="Panier">
      <header className="cart-header">
        <div>
          <h2>Nouvelle vente</h2>
          <span className="muted">{count} article{count > 1 ? 's' : ''}</span>
        </div>
        <button type="button" className="icon-btn" aria-label="Vider le panier" disabled={count === 0} onClick={onClear}>
          <Trash2 size={20} color="var(--danger)" />
        </button>
      </header>
      <div className="cart-lines">
        {cart.lines.length === 0 && <p className="empty">Scannez ou touchez un produit</p>}
        {cart.lines.map((l, i) => (
          <button key={`${l.productId ?? l.label}-${i}`} type="button" className="cart-line" onClick={() => onLineClick(i)}>
            <span className="qty-badge">{l.qty}×</span>
            <span className="list-row-main">
              <span className="list-row-title">{l.label}</span>
              <span className="list-row-sub">{money(l.unitPrice)} l’unité</span>
            </span>
            <span className="money">{money(lineTotal(l))}</span>
          </button>
        ))}
      </div>
      <footer className="cart-footer">
        <div className="cart-total-row">
          <span>Total</span>
          <span className="money">{money(total)}</span>
        </div>
        <Button variant="primary" size="lg" block disabled={total === 0} onClick={onCheckout}>
          Encaisser {money(total)}
        </Button>
      </footer>
    </section>
  );
}
```

`src/features/pos/QtyDialog.tsx` :
```tsx
import { useState } from 'react';
import type { CartLine } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';

interface Props {
  line: CartLine;
  onSave(qty: number): void;
  onRemove(): void;
  onClose(): void;
}

export function QtyDialog({ line, onSave, onRemove, onClose }: Props) {
  const [value, setValue] = useState(String(line.qty));
  const qty = Number(value);
  const valid = value !== '' && Number.isInteger(qty) && qty > 0;
  return (
    <Modal
      title={line.label}
      onClose={onClose}
      footer={
        <>
          <Button variant="danger" size="lg" onClick={onRemove}>Retirer</Button>
          <Button variant="primary" size="lg" block disabled={!valid} onClick={() => onSave(qty)}>Valider</Button>
        </>
      }
    >
      <output className="amount-display" aria-label="Quantité">{value || '0'}</output>
      <Numpad value={value} onChange={setValue} maxLength={4} />
    </Modal>
  );
}
```

`src/features/pos/CustomSaleDialog.tsx` :
```tsx
import { useState } from 'react';
import { AmountDialog } from '../../ui/AmountDialog';
import { Field } from '../../ui/Field';

interface Props {
  symbol: string;
  onAdd(label: string, amount: number): void;
  onClose(): void;
}

export function CustomSaleDialog({ symbol, onAdd, onClose }: Props) {
  const [label, setLabel] = useState('');
  return (
    <AmountDialog title="Vente libre" symbol={symbol} confirmLabel="Ajouter" onClose={onClose} onConfirm={(amount) => onAdd(label, amount)}>
      <Field label="Libellé">
        <input className="input" value={label} placeholder="Vente libre" onChange={(e) => setLabel(e.target.value)} />
      </Field>
    </AmountDialog>
  );
}
```

`src/features/pos/HeldCartsDialog.tsx` :
```tsx
import { Trash2 } from 'lucide-react';
import { cartCount, cartTotal } from '../../domain/cart';
import { formatMoney } from '../../domain/money';
import type { HeldCart, Id } from '../../domain/types';
import { Modal } from '../../ui/Modal';

interface Props {
  carts: HeldCart[];
  symbol: string;
  currentCartEmpty: boolean;
  onResume(id: Id): void;
  onDelete(id: Id): void;
  onClose(): void;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function HeldCartsDialog({ carts, symbol, currentCartEmpty, onResume, onDelete, onClose }: Props) {
  return (
    <Modal title="Paniers en attente" onClose={onClose}>
      {!currentCartEmpty && <p className="field-error">Videz ou mettez en attente le panier en cours avant d’en reprendre un.</p>}
      <div className="list">
        {carts.map((h) => (
          <div key={h.id} className="list-row">
            <button type="button" className="list-row-main" style={{ border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer' }} disabled={!currentCartEmpty} onClick={() => onResume(h.id)}>
              <span className="list-row-title">{h.label}</span>
              <span className="list-row-sub">
                {time(h.createdAt)} · {cartCount(h.cart)} article(s) · {formatMoney(cartTotal(h.cart), symbol)}
              </span>
            </button>
            <button type="button" className="icon-btn" aria-label={`Supprimer ${h.label}`} onClick={() => onDelete(h.id)}>
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
```

`src/features/pos/PosScreen.tsx` :
```tsx
import { Clock, PauseCircle, PenLine, ScanLine, Search } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { usePosCart } from '../../app/PosCartContext';
import { deleteHeldCart, holdCart, resumeHeldCart } from '../../data/actions';
import { useDb, useStockLevels, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { addCustomLine, addProduct, cartCount, cartTotal, emptyCart, removeLine, setQty } from '../../domain/cart';
import { findOpenSession } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import { findByBarcode, matchesProduct } from '../../domain/search';
import type { Product } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Tabs } from '../../ui/Tabs';
import { useToast } from '../../ui/Toast';
import { CartPanel } from './CartPanel';
import { CustomSaleDialog } from './CustomSaleDialog';
import { HeldCartsDialog } from './HeldCartsDialog';
import { OpenSessionPanel } from './OpenSessionPanel';
import './pos.css';
import { ProductGrid } from './ProductGrid';
import { QtyDialog } from './QtyDialog';

type Dialog = null | 'custom' | 'held' | 'cart' | 'pay';

export function PosScreen() {
  const db = useDb();
  const store = useStore();
  const levels = useStockLevels();
  const { can } = useAuth();
  const { cart, setCart } = usePosCart();
  const { scanner } = useDevices();
  const toast = useToast();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('fav');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [qtyIndex, setQtyIndex] = useState<number | null>(null);

  const session = findOpenSession(db.cashSessions);
  if (!session) return <OpenSessionPanel />;

  const symbol = db.settings.currencySymbol;
  const add = (p: Product) => setCart((c) => addProduct(c, p));

  const handleCode = (code: string) => {
    const product = findByBarcode(db.products, code);
    if (product) {
      add(product);
      return;
    }
    if (can('products.edit')) {
      toast.show(`Code ${code} inconnu`, {
        label: 'Créer ce produit',
        onAction: () => navigate(`/produits/nouveau?code=${encodeURIComponent(code)}`),
      });
    } else {
      toast.show(`Produit inconnu (${code})`);
    }
  };

  const scan = async () => {
    const code = await scanner.scan();
    if (code) handleCode(code);
  };

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const product = findByBarcode(db.products, query);
    if (product) {
      add(product);
      setQuery('');
    }
  };

  const clearCart = () => {
    const previous = cart;
    setCart(emptyCart);
    toast.show('Panier vidé', { label: 'Annuler', onAction: () => setCart(previous) });
  };

  const hold = () => {
    holdCart(store, cart, '');
    setCart(emptyCart);
    toast.show('Panier mis en attente');
  };

  const categories = [...db.categories].sort((a, b) => a.position - b.position);
  const tabs = [{ id: 'fav', label: 'Favoris' }, ...categories.map((c) => ({ id: c.id, label: c.name })), { id: 'all', label: 'Tout' }];
  const visible = db.products.filter((p) => {
    if (!p.active) return false;
    if (query.trim()) return matchesProduct(p, query);
    if (tab === 'fav') return p.favorite;
    if (tab === 'all') return true;
    return p.categoryId === tab;
  });

  const actionTiles = query.trim() ? null : (
    <>
      <button type="button" className="tile tile-action" onClick={() => setDialog('custom')}>
        <PenLine size={22} aria-hidden="true" />
        <span className="tile-name">Vente libre</span>
      </button>
      <button type="button" className="tile tile-action" disabled={cart.lines.length === 0} onClick={hold}>
        <PauseCircle size={22} aria-hidden="true" />
        <span className="tile-name">Mettre en attente</span>
      </button>
      {db.heldCarts.length > 0 && (
        <button type="button" className="tile tile-action" onClick={() => setDialog('held')}>
          <Clock size={22} aria-hidden="true" />
          <span className="tile-name">Paniers en attente ({db.heldCarts.length})</span>
        </button>
      )}
    </>
  );

  const cartPanel = (
    <CartPanel
      cart={cart}
      symbol={symbol}
      onLineClick={setQtyIndex}
      onClear={clearCart}
      onCheckout={() => setDialog('pay')}
    />
  );

  return (
    <div className="pos">
      <div className="pos-catalog">
        <div className="pos-search">
          <div className="search-box">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="Rechercher un produit"
              placeholder="Rechercher ou scanner"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKey}
            />
            <button type="button" className="icon-btn" aria-label="Scanner" onClick={() => void scan()}>
              <ScanLine size={20} />
            </button>
          </div>
          <Link to="/caisse/cloture" className="btn btn-secondary btn-md">Clôturer</Link>
        </div>
        {!query.trim() && <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="Catégories" />}
        <ProductGrid products={visible} categories={db.categories} levels={levels} symbol={symbol} onPick={add} actions={actionTiles} />
      </div>
      {cartPanel}
      <div className="pos-cartbar">
        <Button variant="primary" size="lg" block onClick={() => setDialog('cart')}>
          Panier · {cartCount(cart)} · {formatMoney(cartTotal(cart), symbol)}
        </Button>
      </div>

      {dialog === 'cart' && (
        <Modal title="Panier" onClose={() => setDialog(null)}>
          <CartPanel
            cart={cart}
            symbol={symbol}
            onLineClick={setQtyIndex}
            onClear={clearCart}
            onCheckout={() => setDialog('pay')}
          />
        </Modal>
      )}
      {qtyIndex !== null && cart.lines[qtyIndex] && (
        <QtyDialog
          line={cart.lines[qtyIndex]}
          onClose={() => setQtyIndex(null)}
          onSave={(qty) => {
            setCart((c) => setQty(c, qtyIndex, qty));
            setQtyIndex(null);
          }}
          onRemove={() => {
            setCart((c) => removeLine(c, qtyIndex));
            setQtyIndex(null);
          }}
        />
      )}
      {dialog === 'custom' && (
        <CustomSaleDialog
          symbol={symbol}
          onClose={() => setDialog(null)}
          onAdd={(label, amount) => {
            setCart((c) => addCustomLine(c, label, amount));
            setDialog(null);
          }}
        />
      )}
      {dialog === 'held' && (
        <HeldCartsDialog
          carts={db.heldCarts}
          symbol={symbol}
          currentCartEmpty={cart.lines.length === 0}
          onClose={() => setDialog(null)}
          onDelete={(id) => deleteHeldCart(store, id)}
          onResume={(id) => {
            setCart(resumeHeldCart(store, id));
            setDialog(null);
          }}
        />
      )}
      {/* paiement */}
    </div>
  );
}
```

Note : le panier téléphone (`dialog === 'cart'`) réutilise `CartPanel` dans une fenêtre. En jsdom, le panneau latéral est toujours présent (pas de CSS), donc les tests utilisent la région « Panier » de la page.

- [ ] **Step 4: Ajouter la route dans `src/app/routes.tsx`**

Ajouter l'import `import { PosScreen } from '../features/pos/PosScreen';` et, juste avant `{/* routes des écrans */}` :
```tsx
        <Route path="caisse" element={<PosScreen />} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS. (Si le test « recherche » trouve deux boutons Riz, vérifier que `ProductGrid` n'est pas rendu deux fois.)

- [ ] **Step 6: Vérifier dans le navigateur**

Avec l'aperçu `superette-dev` : se connecter en Moussa (`0000`), ouvrir la caisse avec 10 000 F, ajouter des produits par tuile et par « Scanner », vérifier la mise en page tablette (grille à gauche, panier à droite comme `docs/references/1-caisse-grille-panier.png`) puis téléphone (`resize_window` preset `mobile` : barre « Panier · n · total » en bas qui ouvre le panier). Remettre `preset: "desktop"`.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(caisse): ouverture de caisse, grille de produits, panier, ventes libres et paniers en attente"
```

---

### Task 14: Paiement et fin de vente

**Files:**
- Create: `src/features/payment/PaymentSheet.tsx`, `src/features/payment/MobileMoneyDialog.tsx`, `src/features/payment/SaleDoneDialog.tsx`, `src/features/payment/payment.css`
- Modify: `src/features/pos/PosScreen.tsx` (brancher le paiement au marqueur `{/* paiement */}`)
- Test: `src/features/payment/PaymentSheet.test.tsx`, `src/features/payment/checkout.test.tsx`

**Interfaces:**
- Consumes: `quickCashAmounts` (Task 3), `cashPayment`, `mobilePayment`, `remainingDue`, `isCovered`, `totalChange`, `PaymentDraft` (Task 3), `recordSale` (Task 8), `usePrinting` (Task 11), `methodLabel` (Task 8), UI (Task 10).
- Produces:
  - `PaymentSheet({ total: number; settings: Settings; onCancel(): void; onDone(payments: PaymentDraft[]): void })` — appelle `onDone` **une seule fois** même en cas de double appui.
  - `SaleDoneDialog({ sale: Sale; change: number; symbol: string; onReprint(): void; onClose(): void })`.

- [ ] **Step 1: Écrire les tests qui échouent**

`src/features/payment/PaymentSheet.test.tsx` :
```tsx
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeTestDb } from '../../data/testDb';
import { PaymentSheet } from './PaymentSheet';

const settings = makeTestDb().settings;

function setup(total = 12500) {
  const onDone = vi.fn();
  render(<PaymentSheet total={total} settings={settings} onCancel={() => {}} onDone={onDone} />);
  return { onDone, user: userEvent.setup() };
}

test('espèces : montant rapide et monnaie à rendre', async () => {
  const { onDone, user } = setup();
  expect(screen.getByRole('button', { name: '13 000 F' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '15 000 F' }));
  expect(screen.getByRole('status', { name: 'Monnaie à rendre' })).toHaveTextContent('2 500 F');
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(onDone).toHaveBeenCalledWith([{ method: 'cash', amount: 12500, received: 15000, reference: null }]);
});

test('paiement partagé : espèces puis Wave avec référence', async () => {
  const { onDone, user } = setup();
  await user.click(screen.getByRole('checkbox', { name: 'Partager le paiement' }));
  await user.click(screen.getByRole('button', { name: 'Saisir le montant' }));
  let dialog = screen.getByRole('dialog', { name: 'Espèces reçues' });
  for (const k of ['5', '00', '0']) await user.click(within(dialog).getByRole('button', { name: k }));
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  expect(screen.getByText('Reste à payer')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Wave/ }));
  dialog = screen.getByRole('dialog', { name: 'Wave' });
  expect(within(dialog).getByLabelText('Montant saisi')).toHaveTextContent('7 500 F');
  await user.type(within(dialog).getByRole('textbox', { name: /Référence/ }), 'TX42');
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(onDone).toHaveBeenCalledWith([
    { method: 'cash', amount: 5000, received: 5000, reference: null },
    { method: 'wave', amount: 7500, received: null, reference: 'TX42' },
  ]);
});

test('Mobile Money : montant supérieur au reste refusé', async () => {
  const { user } = setup(1000);
  await user.click(screen.getByRole('button', { name: /Orange Money/ }));
  const dialog = screen.getByRole('dialog', { name: 'Orange Money' });
  await user.click(within(dialog).getByRole('button', { name: '0' }));
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Maximum 1 000 F');
});

test('double appui sur « Terminer la vente » : une seule vente', async () => {
  const { onDone, user } = setup(1000);
  await user.click(screen.getByRole('button', { name: '1 000 F' }));
  await user.dblClick(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(onDone).toHaveBeenCalledTimes(1);
});
```

`src/features/payment/checkout.test.tsx` :
```tsx
import { screen, within } from '@testing-library/react';
import { openCashSession } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

test('parcours complet : tuiles → espèces → vente terminée', async () => {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 0 });
  const { user, store } = await renderApp({ db: s.get(), as: 'cashier', path: '/caisse' });
  const products = screen.getByRole('region', { name: 'Produits' });
  await user.click(within(products).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(products).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(screen.getAllByRole('button', { name: 'Encaisser 800 F' })[0]);
  await user.click(screen.getByRole('button', { name: '1 000 F' }));
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  const done = screen.getByRole('dialog', { name: 'Vente terminée' });
  expect(done).toHaveTextContent('C1-000001');
  expect(done).toHaveTextContent('200 F');
  expect(store.get().sales).toHaveLength(1);
  await user.click(within(done).getByRole('button', { name: 'Nouvelle vente' }));
  expect(within(screen.getByRole('region', { name: 'Panier' })).getByText('Scannez ou touchez un produit')).toBeInTheDocument();
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `npx vitest run src/features/payment`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implémenter**

`src/features/payment/payment.css` :
```css
.pay-total { text-align: center; }
.pay-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 0; border-bottom: 1px solid var(--border); }
.pay-row-btn { width: 100%; min-height: 56px; border: none; border-bottom: 1px solid var(--border); background: none; text-align: left; cursor: pointer; }
.pay-row-label { flex: 1; font-weight: 600; }
.pay-row-options { display: flex; flex-wrap: wrap; gap: 8px; }
.op-dot { width: 14px; height: 14px; border-radius: 50%; flex: none; }
.change-due {
  display: flex; align-items: center; justify-content: space-between; padding: 16px;
  background: var(--accent-soft); border-radius: var(--radius); font-size: 18px;
}
.change-due strong { font-size: 28px; }
.split-toggle { display: flex; align-items: center; gap: 8px; padding-top: 8px; color: var(--muted); }
.done-ticket { text-align: center; font-size: 15px; color: var(--muted); }
```

`src/features/payment/MobileMoneyDialog.tsx` :
```tsx
import { useState } from 'react';
import { formatMoney } from '../../domain/money';
import { AmountDialog } from '../../ui/AmountDialog';
import { Field } from '../../ui/Field';

interface Props {
  operatorName: string;
  remaining: number;
  symbol: string;
  onAdd(amount: number, reference: string): void;
  onClose(): void;
}

export function MobileMoneyDialog({ operatorName, remaining, symbol, onAdd, onClose }: Props) {
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  return (
    <AmountDialog
      title={operatorName}
      symbol={symbol}
      initial={remaining}
      confirmLabel="Ajouter"
      onClose={onClose}
      onConfirm={(amount) => {
        if (amount > remaining) {
          setError(`Maximum ${formatMoney(remaining, symbol)}`);
          return;
        }
        onAdd(amount, reference);
      }}
    >
      <Field label="Référence de transaction (facultatif)">
        <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
      </Field>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </AmountDialog>
  );
}
```

Note : dans le test « montant supérieur au reste », le total est 1 000 et la saisie part de `1000` ; appuyer sur `0` donne `10000`, refusé avec « Maximum 1 000 F ».

`src/features/payment/PaymentSheet.tsx` :
```tsx
import { ChevronRight, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { methodLabel } from '../../data/labels';
import { quickCashAmounts } from '../../domain/cash';
import { formatMoney } from '../../domain/money';
import { cashPayment, isCovered, mobilePayment, remainingDue, totalChange, type PaymentDraft } from '../../domain/payment';
import { CASH, type Settings } from '../../domain/types';
import { AmountDialog } from '../../ui/AmountDialog';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { MobileMoneyDialog } from './MobileMoneyDialog';
import './payment.css';

interface Props {
  total: number;
  settings: Settings;
  onCancel(): void;
  onDone(payments: PaymentDraft[]): void;
}

export function PaymentSheet({ total, settings, onCancel, onDone }: Props) {
  const [payments, setPayments] = useState<PaymentDraft[]>([]);
  const [split, setSplit] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const submitted = useRef(false);
  const symbol = settings.currencySymbol;
  const money = (n: number) => formatMoney(n, symbol);
  const remaining = remainingDue(total, payments);
  const covered = isCovered(total, payments);
  const change = totalChange(payments);

  const add = (p: PaymentDraft | null) => {
    if (p) setPayments((ps) => [...ps, p]);
  };
  const finish = () => {
    if (submitted.current || !covered) return;
    submitted.current = true;
    onDone(payments);
  };
  const operator = settings.operators.find((o) => o.id === asking);

  return (
    <Modal
      title="Paiement"
      wide
      onClose={onCancel}
      footer={
        covered ? (
          <Button variant="primary" size="lg" block onClick={finish}>
            Terminer la vente
          </Button>
        ) : undefined
      }
    >
      <div className="pay-total">
        <div className="amount-display money">{money(covered ? total : remaining)}</div>
        <div className="muted">{covered ? 'Payé' : payments.length > 0 ? 'Reste à payer' : 'À payer'}</div>
      </div>

      {payments.length > 0 && (
        <div className="list">
          {payments.map((p, i) => (
            <div key={i} className="list-row">
              <span className="list-row-main">
                <span className="list-row-title">{methodLabel(settings, p.method)}</span>
                {p.received !== null && <span className="list-row-sub">Reçu {money(p.received)}</span>}
                {p.reference && <span className="list-row-sub">Réf. {p.reference}</span>}
              </span>
              <span className="money">{money(p.amount)}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Retirer le paiement ${methodLabel(settings, p.method)}`}
                onClick={() => setPayments((ps) => ps.filter((_, j) => j !== i))}
              >
                <X size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      {covered && change > 0 && (
        <div className="change-due" role="status" aria-label="Monnaie à rendre">
          <span>Monnaie à rendre</span>
          <strong className="money">{money(change)}</strong>
        </div>
      )}

      {!covered && (
        <>
          <div className="pay-row">
            <span className="pay-row-label">Espèces</span>
            <div className="pay-row-options">
              {!split &&
                quickCashAmounts(remaining).map((a) => (
                  <Button key={a} onClick={() => add(cashPayment(remaining, a))}>
                    {money(a)}
                  </Button>
                ))}
              <Button onClick={() => setAsking(CASH)}>{split ? 'Saisir le montant' : 'Autre'}</Button>
            </div>
          </div>
          {settings.operators.map((o) => (
            <button key={o.id} type="button" className="pay-row pay-row-btn" onClick={() => setAsking(o.id)}>
              <span className="op-dot" style={{ background: o.color }} aria-hidden="true" />
              <span className="pay-row-label">{o.name}</span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          ))}
          <label className="split-toggle">
            <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} />
            Partager le paiement
          </label>
        </>
      )}

      {asking === CASH && (
        <AmountDialog
          title="Espèces reçues"
          symbol={symbol}
          confirmLabel="Ajouter"
          onClose={() => setAsking(null)}
          onConfirm={(amount) => {
            add(cashPayment(remaining, amount));
            setAsking(null);
          }}
        />
      )}
      {operator && (
        <MobileMoneyDialog
          operatorName={operator.name}
          remaining={remaining}
          symbol={symbol}
          onClose={() => setAsking(null)}
          onAdd={(amount, reference) => {
            add(mobilePayment(operator.id, remaining, amount, reference));
            setAsking(null);
          }}
        />
      )}
    </Modal>
  );
}
```

`src/features/payment/SaleDoneDialog.tsx` :
```tsx
import { CheckCircle2 } from 'lucide-react';
import { formatMoney } from '../../domain/money';
import type { Sale } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';

interface Props {
  sale: Sale;
  change: number;
  symbol: string;
  onReprint(): void;
  onClose(): void;
}

export function SaleDoneDialog({ sale, change, symbol, onReprint, onClose }: Props) {
  return (
    <Modal
      title="Vente terminée"
      onClose={onClose}
      footer={
        <>
          <Button size="lg" onClick={onReprint}>Réimprimer</Button>
          <Button variant="primary" size="lg" block onClick={onClose}>Nouvelle vente</Button>
        </>
      }
    >
      <CheckCircle2 size={48} color="var(--accent)" style={{ alignSelf: 'center' }} aria-hidden="true" />
      <p className="done-ticket">Ticket {sale.ticketNumber} · {formatMoney(sale.total, symbol)}</p>
      {change > 0 && (
        <div className="change-due">
          <span>Monnaie à rendre</span>
          <strong className="money">{formatMoney(change, symbol)}</strong>
        </div>
      )}
    </Modal>
  );
}
```

- [ ] **Step 4: Brancher le paiement dans `PosScreen.tsx`**

Ajouter les imports :
```tsx
import { recordSale } from '../../data/actions';
import { usePrinting } from '../../devices/usePrinting';
import type { PaymentDraft } from '../../domain/payment';
import type { SaleRecords } from '../../domain/sale';
import { PaymentSheet } from '../payment/PaymentSheet';
import { SaleDoneDialog } from '../payment/SaleDoneDialog';
```
Fusionner `recordSale` dans l'import existant de `../../data/actions`, et ajouter `employee` à la déstructuration de `useAuth()` : `const { can, employee } = useAuth();`.

Ajouter, **avant** la ligne `const session = findOpenSession(db.cashSessions);` (les hooks doivent rester avant le `return` conditionnel) :
```tsx
  const { printSale } = usePrinting();
  const [done, setDone] = useState<SaleRecords | null>(null);
```

Ajouter, après la fonction `hold` :
```tsx
  const completeSale = (payments: PaymentDraft[]) => {
    try {
      const records = recordSale(store, { cart, payments, employeeId: employee!.id });
      setCart(emptyCart);
      setDialog(null);
      setDone(records);
      if (db.settings.autoPrint) void printSale(records.sale.id);
    } catch (e) {
      toast.show((e as Error).message);
    }
  };
```

Remplacer la ligne `{/* paiement */}` par :
```tsx
      {dialog === 'pay' && (
        <PaymentSheet
          total={cartTotal(cart)}
          settings={db.settings}
          onCancel={() => setDialog(null)}
          onDone={completeSale}
        />
      )}
      {done && (
        <SaleDoneDialog
          sale={done.sale}
          change={done.payments.reduce((sum, p) => sum + p.change, 0)}
          symbol={symbol}
          onReprint={() => void printSale(done.sale.id)}
          onClose={() => setDone(null)}
        />
      )}
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Vérifier dans le navigateur**

Aperçu `superette-dev`, Moussa : vendre 3 produits, encaisser par montant rapide (aperçu du ticket imprimé qui s'ouvre automatiquement, monnaie à rendre affichée), puis une vente en paiement partagé espèces + Wave. Comparer la fenêtre de paiement avec `docs/references/2-paiement.png`.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(paiement): espèces avec montants rapides, Mobile Money, paiement partagé, ticket"
```

---

### Task 15: Clôture de caisse

**Files:**
- Create: `src/features/cash-session/CloseSessionScreen.tsx`
- Modify: `src/app/routes.tsx` (route `/caisse/cloture`)
- Test: `src/features/cash-session/CloseSessionScreen.test.tsx`

**Interfaces:**
- Consumes: `findOpenSession`, `expectedCash`, `sessionCashSales`, `discrepancy` (Task 5), `closeCashSession` (Task 8), `usePrinting` (Task 11), `Numpad`, `Button`.
- Produces: écran `/caisse/cloture` accessible aux deux rôles.

- [ ] **Step 1: Écrire le test qui échoue**

`src/features/cash-session/CloseSessionScreen.test.tsx` :
```tsx
import { screen } from '@testing-library/react';
import { addProduct, emptyCart } from '../../domain/cart';
import { cashPayment } from '../../domain/payment';
import { openCashSession, recordSale } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { renderApp } from '../../test/renderApp';

function dbWithSales() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  recordSale(s, { cart: addProduct(emptyCart, coca), payments: [cashPayment(400, 500)!], employeeId: 'emp-caissier' });
  return s.get();
}

test('clôture : espèces attendues, saisie du comptage, écart', async () => {
  const { user, store } = await renderApp({ db: dbWithSales(), as: 'cashier', path: '/caisse/cloture' });
  expect(screen.getByText('Espèces attendues').parentElement).toHaveTextContent('10 400 F');
  for (const k of ['1', '0', '00', '0']) await user.click(screen.getByRole('button', { name: k }));
  expect(screen.getByLabelText('Espèces comptées')).toHaveTextContent('10 000 F');
  await user.click(screen.getByRole('button', { name: 'Clôturer la caisse' }));
  expect(screen.getByRole('heading', { name: 'Caisse clôturée' })).toBeInTheDocument();
  expect(screen.getByText('Écart').parentElement).toHaveTextContent('-400 F');
  expect(store.get().cashSessions[0]).toMatchObject({ countedCash: 10000, expectedCash: 10400 });
});

test('aucune caisse ouverte', async () => {
  await renderApp({ as: 'cashier', path: '/caisse/cloture' });
  expect(screen.getByText('Aucune caisse ouverte.')).toBeInTheDocument();
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/features/cash-session`
Expected: FAIL — page introuvable.

- [ ] **Step 3: Implémenter `src/features/cash-session/CloseSessionScreen.tsx`**

```tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { closeCashSession } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { usePrinting } from '../../devices/usePrinting';
import { discrepancy, expectedCash, findOpenSession, sessionCashSales } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import type { CashSession } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';
import '../pos/pos.css';

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="list-row" style={{ cursor: 'default' }}>
      <span className="list-row-main">{label}</span>
      <span className="money" style={strong ? { fontWeight: 700 } : undefined}>{value}</span>
    </div>
  );
}

export function CloseSessionScreen() {
  const db = useDb();
  const store = useStore();
  const { employee } = useAuth();
  const toast = useToast();
  const { printClosure } = usePrinting();
  const [value, setValue] = useState('');
  const [closed, setClosed] = useState<CashSession | null>(null);
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);

  if (closed) {
    const gap = discrepancy(closed);
    return (
      <div className="page">
        <div className="session-card">
          <h1>Caisse clôturée</h1>
          <div className="list">
            <Row label="Espèces attendues" value={money(closed.expectedCash ?? 0)} />
            <Row label="Espèces comptées" value={money(closed.countedCash ?? 0)} />
            <Row label="Écart" value={money(gap)} strong />
          </div>
          {gap !== 0 && <p className={gap < 0 ? 'field-error' : 'muted'}>{gap < 0 ? 'Il manque de l’argent dans la caisse.' : 'Il y a plus d’argent que prévu.'}</p>}
          <Button size="lg" onClick={() => void printClosure(closed.id)}>Imprimer le rapport</Button>
          <Link to="/caisse" className="btn btn-primary btn-lg btn-block">Retour à la caisse</Link>
        </div>
      </div>
    );
  }

  const open = findOpenSession(db.cashSessions);
  if (!open) {
    return (
      <div className="page">
        <p className="empty">Aucune caisse ouverte.</p>
        <Link to="/caisse" className="btn btn-secondary btn-md">Retour à la caisse</Link>
      </div>
    );
  }

  const expected = expectedCash(open, db.sales, db.payments);
  const counted = value === '' ? 0 : Number(value);

  return (
    <div className="page">
      <div className="session-card">
        <h1>Clôture de caisse</h1>
        <div className="list">
          <Row label="Fond de caisse" value={money(open.openingFloat)} />
          <Row label="Ventes en espèces" value={money(sessionCashSales(open.id, db.sales, db.payments))} />
          <Row label="Espèces attendues" value={money(expected)} strong />
        </div>
        <p className="muted">Comptez les espèces du tiroir et saisissez le total.</p>
        <output className="amount-display money" aria-label="Espèces comptées">{money(counted)}</output>
        <Numpad value={value} onChange={setValue} />
        <Button
          variant="primary"
          size="lg"
          block
          disabled={value === ''}
          onClick={() => {
            try {
              setClosed(closeCashSession(store, { employeeId: employee!.id, countedCash: counted }));
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Clôturer la caisse
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Ajouter la route**

Dans `src/app/routes.tsx`, importer `CloseSessionScreen` et ajouter avant `{/* routes des écrans */}` :
```tsx
        <Route path="caisse/cloture" element={<CloseSessionScreen />} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(caisse): clôture avec comptage, écart et rapport imprimable"
```

---

### Task 16: Historique des ventes et annulation

**Files:**
- Create: `src/ui/dates.ts`, `src/features/sales/SalesScreen.tsx`, `src/features/sales/SaleDetailScreen.tsx`, `src/features/sales/VoidDialog.tsx`
- Modify: `src/app/routes.tsx` (routes `/ventes`, `/ventes/:id`)
- Test: `src/ui/dates.test.ts`, `src/features/sales/sales.test.tsx`

**Interfaces:**
- Consumes: `voidSale` (Task 8), `verifyPin` (Task 2), `usePrinting` (Task 11), `methodLabel`, `employeeName` (Task 8), `useAuth` (Task 12).
- Produces:
  - `dateKey(d: Date): string` (`"2026-12-05"`, heure locale), `isoDateKey(iso: string): string`, `formatTime(iso: string): string` (`"09:07"`), `formatDate(iso: string): string` (`"05/12/2026"`)
  - `VoidDialog({ needsManagerPin: boolean; managers: Employee[]; currentEmployeeId: Id; onConfirm(reason: string, byEmployeeId: Id): void; onClose(): void })`

- [ ] **Step 1: Écrire les tests qui échouent**

`src/ui/dates.test.ts` :
```ts
import { dateKey, formatDate, formatTime, isoDateKey } from './dates';

test('dates locales', () => {
  const d = new Date(2026, 11, 5, 9, 7);
  expect(dateKey(d)).toBe('2026-12-05');
  expect(isoDateKey(d.toISOString())).toBe('2026-12-05');
  expect(formatTime(d.toISOString())).toBe('09:07');
  expect(formatDate(d.toISOString())).toBe('05/12/2026');
});
```

`src/features/sales/sales.test.tsx` :
```tsx
import { screen, within } from '@testing-library/react';
import { openCashSession, recordSale } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { addProduct, emptyCart } from '../../domain/cart';
import { cashPayment, mobilePayment } from '../../domain/payment';
import { stockLevels, stockOf } from '../../domain/stock';
import { renderApp } from '../../test/renderApp';

function dbWithTwoSales() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 0 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  const riz = s.get().products.find((p) => p.id === 'riz')!;
  recordSale(s, { cart: addProduct(emptyCart, coca), payments: [cashPayment(400, 400)!], employeeId: 'emp-caissier' });
  recordSale(s, { cart: addProduct(emptyCart, riz), payments: [mobilePayment('wave', 900, 900, 'TX9')!], employeeId: 'emp-gerante' });
  return s.get();
}

test('le caissier ne voit que ses ventes', async () => {
  await renderApp({ db: dbWithTwoSales(), as: 'cashier', path: '/ventes' });
  expect(screen.getByText('C1-000001')).toBeInTheDocument();
  expect(screen.queryByText('C1-000002')).not.toBeInTheDocument();
});

test('la gérante filtre par mode de paiement', async () => {
  const { user } = await renderApp({ db: dbWithTwoSales(), as: 'manager', path: '/ventes' });
  expect(screen.getByText('C1-000001')).toBeInTheDocument();
  await user.selectOptions(screen.getByRole('combobox', { name: 'Paiement' }), 'Wave');
  expect(screen.queryByText('C1-000001')).not.toBeInTheDocument();
  expect(screen.getByText('C1-000002')).toBeInTheDocument();
});

test('annulation par la gérante : motif et remise en stock', async () => {
  const db = dbWithTwoSales();
  const { user, store } = await renderApp({ db, as: 'manager', path: `/ventes/${db.sales[0].id}` });
  await user.click(screen.getByRole('button', { name: 'Annuler la vente' }));
  const dialog = screen.getByRole('dialog', { name: 'Annuler la vente' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Motif' }), 'Erreur');
  await user.click(within(dialog).getByRole('button', { name: 'Confirmer l’annulation' }));
  expect(await screen.findByText('Annulée — Erreur (Aïcha)')).toBeInTheDocument();
  expect(stockOf(stockLevels(store.get().movements), 'coca')).toBe(10);
});

test('le caissier doit saisir le PIN de la gérante', async () => {
  const db = dbWithTwoSales();
  const { user, store } = await renderApp({ db, as: 'cashier', path: `/ventes/${db.sales[0].id}` });
  await user.click(screen.getByRole('button', { name: 'Annuler la vente' }));
  const dialog = screen.getByRole('dialog', { name: 'Annuler la vente' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Motif' }), 'Client parti');
  for (const d of '1111') await user.click(within(dialog).getByRole('button', { name: d }));
  await user.click(within(dialog).getByRole('button', { name: 'Confirmer l’annulation' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('PIN de la gérante incorrect');
  for (const d of '1234') await user.click(within(dialog).getByRole('button', { name: d }));
  await user.click(within(dialog).getByRole('button', { name: 'Confirmer l’annulation' }));
  await screen.findByText('Annulée — Client parti (Aïcha)');
  expect(store.get().sales[0].voidedById).toBe('emp-gerante');
});
```

- [ ] **Step 2: Vérifier qu'ils échouent**

Run: `npx vitest run src/ui/dates.test.ts src/features/sales`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implémenter**

`src/ui/dates.ts` :
```ts
const pad2 = (n: number) => String(n).padStart(2, '0');

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export const isoDateKey = (iso: string): string => dateKey(new Date(iso));

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}
```

`src/features/sales/VoidDialog.tsx` :
```tsx
import { useState } from 'react';
import { verifyPin } from '../../domain/pin';
import type { Employee, Id } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';

interface Props {
  needsManagerPin: boolean;
  managers: Employee[];
  currentEmployeeId: Id;
  onConfirm(reason: string, byEmployeeId: Id): void;
  onClose(): void;
}

export function VoidDialog({ needsManagerPin, managers, currentEmployeeId, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    if (!reason.trim()) {
      setError('Motif obligatoire');
      return;
    }
    if (!needsManagerPin) {
      onConfirm(reason, currentEmployeeId);
      return;
    }
    for (const m of managers) {
      if (await verifyPin(m, pin)) {
        onConfirm(reason, m.id);
        return;
      }
    }
    setError('PIN de la gérante incorrect');
    setPin('');
  };

  return (
    <Modal
      title="Annuler la vente"
      onClose={onClose}
      footer={
        <Button variant="danger" size="lg" block onClick={() => void submit()}>
          Confirmer l’annulation
        </Button>
      }
    >
      <p className="muted">Les articles seront remis en stock. L’annulation est enregistrée avec le nom de la personne qui l’autorise.</p>
      <Field label="Motif">
        <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {needsManagerPin && (
        <>
          <span className="field-label">PIN de la gérante</span>
          <div className="pin-dots" aria-label={`${pin.length} chiffres saisis`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < pin.length ? 'dot filled' : 'dot'} />
            ))}
          </div>
          <Numpad value={pin} onChange={(v) => { setError(''); setPin(v); }} maxLength={4} keepZeros />
        </>
      )}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </Modal>
  );
}
```

`src/features/sales/SalesScreen.tsx` :
```tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { employeeName, methodLabel } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { CASH } from '../../domain/types';
import { dateKey, formatTime, isoDateKey } from '../../ui/dates';

export function SalesScreen() {
  const db = useDb();
  const { employee, can } = useAuth();
  const [day, setDay] = useState(dateKey(new Date()));
  const [who, setWho] = useState('all');
  const [method, setMethod] = useState('all');
  const viewAll = can('sales.viewAll');
  const symbol = db.settings.currencySymbol;

  const sales = db.sales
    .filter((s) => isoDateKey(s.createdAt) === day)
    .filter((s) => (viewAll ? who === 'all' || s.employeeId === who : s.employeeId === employee!.id))
    .filter((s) => method === 'all' || db.payments.some((p) => p.saleId === s.id && p.method === method))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = sales.filter((s) => s.status === 'completed').reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Ventes</h1>
        <span className="muted">
          {sales.length} vente(s) · {formatMoney(total, symbol)}
        </span>
      </div>
      <div className="toolbar">
        <input type="date" className="input" style={{ width: 'auto' }} aria-label="Jour" value={day} onChange={(e) => setDay(e.target.value)} />
        {viewAll && (
          <select className="input" style={{ width: 'auto' }} aria-label="Employé" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all">Tous les employés</option>
            {db.employees.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        )}
        <select className="input" style={{ width: 'auto' }} aria-label="Paiement" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="all">Tous les paiements</option>
          <option value={CASH}>Espèces</option>
          {db.settings.operators.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      </div>
      {sales.length === 0 ? (
        <p className="empty">Aucune vente ce jour-là</p>
      ) : (
        <div className="list">
          {sales.map((s) => {
            const count = db.saleLines.filter((l) => l.saleId === s.id).reduce((n, l) => n + l.qty, 0);
            const methods = [...new Set(db.payments.filter((p) => p.saleId === s.id).map((p) => methodLabel(db.settings, p.method)))].join(' + ');
            return (
              <Link key={s.id} to={`/ventes/${s.id}`} className="list-row">
                <span className="muted money">{formatTime(s.createdAt)}</span>
                <span className="list-row-main">
                  <span className="list-row-title">
                    <span>{s.ticketNumber}</span> {s.status === 'voided' && <span className="tag tag-danger">Annulée</span>}
                  </span>
                  <span className="list-row-sub">
                    {count} article(s) · {methods} · {employeeName(db, s.employeeId)}
                  </span>
                </span>
                <span className="money">{formatMoney(s.total, symbol)}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
```

`src/features/sales/SaleDetailScreen.tsx` :
```tsx
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { voidSale } from '../../data/actions';
import { employeeName, methodLabel } from '../../data/labels';
import { useDb, useStore } from '../../data/StoreContext';
import { usePrinting } from '../../devices/usePrinting';
import { formatMoney } from '../../domain/money';
import { Button } from '../../ui/Button';
import { formatDate, formatTime } from '../../ui/dates';
import { useToast } from '../../ui/Toast';
import '../pos/pos.css';
import { VoidDialog } from './VoidDialog';

export function SaleDetailScreen() {
  const { id } = useParams();
  const db = useDb();
  const store = useStore();
  const { employee, can } = useAuth();
  const { printSale } = usePrinting();
  const toast = useToast();
  const [voiding, setVoiding] = useState(false);
  const sale = db.sales.find((s) => s.id === id);

  if (!sale || (!can('sales.viewAll') && sale.employeeId !== employee!.id)) {
    return (
      <div className="page">
        <p className="empty">Vente introuvable</p>
        <Link to="/ventes" className="btn btn-secondary btn-md">Retour aux ventes</Link>
      </div>
    );
  }

  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const lines = db.saleLines.filter((l) => l.saleId === sale.id);
  const payments = db.payments.filter((p) => p.saleId === sale.id);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/ventes" className="muted">← Ventes</Link>
          <h1>Ticket {sale.ticketNumber}</h1>
          <span className="muted">
            {formatDate(sale.createdAt)} {formatTime(sale.createdAt)} · {employeeName(db, sale.employeeId)}
          </span>
        </div>
        <div className="toolbar">
          <Button onClick={() => void printSale(sale.id)}>Réimprimer</Button>
          {sale.status === 'completed' && (
            <Button variant="danger" onClick={() => setVoiding(true)}>Annuler la vente</Button>
          )}
        </div>
      </div>
      {sale.status === 'voided' && (
        <p className="tag tag-danger" style={{ alignSelf: 'flex-start', fontSize: 14 }}>
          Annulée — {sale.voidReason} ({employeeName(db, sale.voidedById)})
        </p>
      )}
      <div className="list">
        {lines.map((l) => (
          <div key={l.id} className="list-row" style={{ cursor: 'default' }}>
            <span className="qty-badge">{l.qty}×</span>
            <span className="list-row-main">
              <span className="list-row-title">{l.label}</span>
              <span className="list-row-sub">{money(l.unitPrice)} l’unité</span>
            </span>
            <span className="money">{money(l.qty * l.unitPrice)}</span>
          </div>
        ))}
        <div className="list-row" style={{ cursor: 'default', fontWeight: 700 }}>
          <span className="list-row-main">Total</span>
          <span className="money">{money(sale.total)}</span>
        </div>
      </div>
      <h2>Paiement</h2>
      <div className="list">
        {payments.map((p) => (
          <div key={p.id} className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">
              <span className="list-row-title">{methodLabel(db.settings, p.method)}</span>
              {p.received !== null && <span className="list-row-sub">Reçu {money(p.received)} · Rendu {money(p.change)}</span>}
              {p.reference && <span className="list-row-sub">Réf. {p.reference}</span>}
            </span>
            <span className="money">{money(p.amount)}</span>
          </div>
        ))}
      </div>
      {voiding && (
        <VoidDialog
          needsManagerPin={!can('sales.void')}
          managers={db.employees.filter((e) => e.active && e.role === 'manager')}
          currentEmployeeId={employee!.id}
          onClose={() => setVoiding(false)}
          onConfirm={(reason, byEmployeeId) => {
            try {
              voidSale(store, { saleId: sale.id, reason, employeeId: byEmployeeId });
              setVoiding(false);
              toast.show('Vente annulée, articles remis en stock');
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 4: Ajouter les routes**

Dans `src/app/routes.tsx`, importer `SalesScreen`, `SaleDetailScreen`, `RequirePermission` et ajouter avant `{/* routes des écrans */}` :
```tsx
        <Route path="ventes" element={<RequirePermission action="sales.view"><SalesScreen /></RequirePermission>} />
        <Route path="ventes/:id" element={<RequirePermission action="sales.view"><SaleDetailScreen /></RequirePermission>} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(ventes): historique filtrable, détail, réimpression, annulation avec PIN de la gérante"
```

---

### Task 17: Produits et catégories

**Files:**
- Create: `src/ui/image.ts`, `src/features/products/ProductsScreen.tsx`, `src/features/products/ProductFormScreen.tsx`, `src/features/products/CategoriesDialog.tsx`, `src/features/products/products.css`
- Modify: `src/app/routes.tsx` (routes `/produits`, `/produits/nouveau`, `/produits/:id`)
- Test: `src/features/products/products.test.tsx`

**Interfaces:**
- Consumes: `saveProduct`, `saveCategory` (Task 8), `emptyProductDraft`, `draftFromProduct`, `ProductDraft`, `ProductErrors` (Task 5), `matchesProduct`, `needsRestock`, `stockOf`, `useDevices` (Task 11), `Field`, `toInt` (Task 10).
- Produces: `resizeImage(file: File, size?: number): Promise<string>` (data URL JPEG ≤ 160 px) ; écrans produits réservés à `products.edit`. `/produits/nouveau?code=XXX` pré-remplit le code-barres (utilisé par la caisse, Task 13).

- [ ] **Step 1: Écrire le test qui échoue**

`src/features/products/products.test.tsx` :
```tsx
import { screen } from '@testing-library/react';
import { renderApp } from '../../test/renderApp';

test('création d’un produit avec validation', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits' });
  expect(screen.getByRole('link', { name: /Coca-Cola 33 cl/ })).toBeInTheDocument();
  await user.click(screen.getByRole('link', { name: 'Nouveau produit' }));
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(screen.getByText('Nom obligatoire')).toBeInTheDocument();
  expect(screen.getByText('Catégorie obligatoire')).toBeInTheDocument();
  expect(screen.getByText('Prix de vente invalide')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'Nom' }), 'Fanta 33 cl');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Catégorie' }), 'Boissons');
  await user.type(screen.getByRole('textbox', { name: 'Prix de vente' }), '400');
  await user.type(screen.getByRole('textbox', { name: 'Prix d’achat' }), '300');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(await screen.findByRole('link', { name: /Fanta 33 cl/ })).toBeInTheDocument();
  expect(store.get().products.find((p) => p.name === 'Fanta 33 cl')).toMatchObject({ salePrice: 400, costPrice: 300 });
});

test('code pré-rempli depuis la caisse et code déjà utilisé', async () => {
  const { user } = await renderApp({ as: 'manager', path: '/produits/nouveau?code=111' });
  expect(screen.getByText('111')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'Nom' }), 'Fanta');
  await user.selectOptions(screen.getByRole('combobox', { name: 'Catégorie' }), 'Boissons');
  await user.type(screen.getByRole('textbox', { name: 'Prix de vente' }), '400');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(screen.getByText('Code 111 déjà utilisé par Coca-Cola 33 cl')).toBeInTheDocument();
});

test('modifier un produit existant', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/coca' });
  const price = screen.getByRole('textbox', { name: 'Prix de vente' });
  await user.clear(price);
  await user.type(price, '450');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await screen.findByRole('heading', { name: 'Produits' });
  expect(store.get().products.find((p) => p.id === 'coca')?.salePrice).toBe(450);
});

test('le caissier n’a pas accès aux produits', async () => {
  await renderApp({ as: 'cashier', path: '/produits' });
  expect(screen.getByRole('heading', { name: 'Caisse fermée' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/features/products`
Expected: FAIL.

- [ ] **Step 3: Implémenter**

`src/ui/image.ts` :
```ts
export function resizeImage(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture de l’image impossible'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image invalide'));
      img.onload = () => {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Traitement de l’image impossible'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
```

`src/features/products/products.css` :
```css
.color-dot { width: 12px; height: 12px; border-radius: 50%; flex: none; }
.form-card {
  display: flex; flex-direction: column; gap: 16px; max-width: 720px; padding: 20px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
}
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { display: inline-flex; align-items: center; gap: 4px; padding: 4px 4px 4px 10px; border-radius: 999px; background: var(--surface-2); font-family: ui-monospace, Menlo, monospace; }
.chip button { border: none; background: none; cursor: pointer; display: flex; padding: 2px; }
.photo-preview { width: 96px; height: 96px; border-radius: var(--radius-sm); object-fit: cover; background: var(--surface-2); }
.check-label { display: flex; align-items: center; gap: 8px; }
```

`src/features/products/CategoriesDialog.tsx` :
```tsx
import { useState } from 'react';
import { saveCategory } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import type { Category } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/Toast';

function CategoryRow({ category }: { category: Category }) {
  const store = useStore();
  const [name, setName] = useState(category.name);
  return (
    <div className="list-row" style={{ cursor: 'default' }}>
      <input
        type="color"
        aria-label={`Couleur de ${category.name}`}
        value={category.color}
        onChange={(e) => saveCategory(store, { name: category.name, color: e.target.value }, category.id)}
      />
      <input
        className="input"
        aria-label={`Nom de ${category.name}`}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (name.trim() && name !== category.name) saveCategory(store, { name, color: category.color }, category.id);
          else setName(category.name);
        }}
      />
    </div>
  );
}

export function CategoriesDialog({ onClose }: { onClose(): void }) {
  const db = useDb();
  const store = useStore();
  const toast = useToast();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#475569');
  return (
    <Modal title="Catégories" onClose={onClose}>
      <div className="list">
        {[...db.categories]
          .sort((a, b) => a.position - b.position)
          .map((c) => (
            <CategoryRow key={c.id} category={c} />
          ))}
      </div>
      <div className="toolbar">
        <input type="color" aria-label="Couleur de la nouvelle catégorie" value={color} onChange={(e) => setColor(e.target.value)} />
        <input className="input" style={{ flex: 1 }} aria-label="Nouvelle catégorie" placeholder="Nouvelle catégorie" value={name} onChange={(e) => setName(e.target.value)} />
        <Button
          variant="primary"
          onClick={() => {
            try {
              saveCategory(store, { name, color }, null);
              setName('');
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Ajouter
        </Button>
      </div>
    </Modal>
  );
}
```

`src/features/products/ProductsScreen.tsx` :
```tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb, useStockLevels } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { matchesProduct } from '../../domain/search';
import { needsRestock, stockOf } from '../../domain/stock';
import { Button } from '../../ui/Button';
import { CategoriesDialog } from './CategoriesDialog';
import './products.css';

export function ProductsScreen() {
  const db = useDb();
  const levels = useStockLevels();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [showCategories, setShowCategories] = useState(false);
  const list = db.products
    .filter((p) => (category === 'all' || p.categoryId === category) && matchesProduct(p, query))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  return (
    <div className="page">
      <div className="page-header">
        <h1>Produits</h1>
        <div className="toolbar">
          <Button onClick={() => setShowCategories(true)}>Catégories</Button>
          <Link to="/produits/nouveau" className="btn btn-primary btn-md">Nouveau produit</Link>
        </div>
      </div>
      <div className="toolbar">
        <input type="search" className="input" style={{ flex: 1, minWidth: 200 }} aria-label="Rechercher" placeholder="Nom ou code-barres" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="input" style={{ width: 'auto' }} aria-label="Filtrer par catégorie" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">Toutes les catégories</option>
          {db.categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div className="list">
        {list.map((p) => {
          const c = db.categories.find((x) => x.id === p.categoryId);
          const level = stockOf(levels, p.id);
          return (
            <Link key={p.id} to={`/produits/${p.id}`} className="list-row">
              <span className="color-dot" style={{ background: c?.color }} aria-hidden="true" />
              <span className="list-row-main">
                <span className="list-row-title">
                  {p.name} {!p.active && <span className="tag">Archivé</span>}
                </span>
                <span className="list-row-sub">
                  {c?.name} · Stock {level}
                  {needsRestock(p, level) ? ' · à commander' : ''}
                </span>
              </span>
              <span className="money">{formatMoney(p.salePrice, db.settings.currencySymbol)}</span>
            </Link>
          );
        })}
        {list.length === 0 && <p className="empty">Aucun produit</p>}
      </div>
      {showCategories && <CategoriesDialog onClose={() => setShowCategories(false)} />}
    </div>
  );
}
```

`src/features/products/ProductFormScreen.tsx` :
```tsx
import { ScanLine, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { saveProduct } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { draftFromProduct, emptyProductDraft, type ProductDraft, type ProductErrors } from '../../domain/product';
import { Button } from '../../ui/Button';
import { Field, toInt } from '../../ui/Field';
import { resizeImage } from '../../ui/image';
import { useToast } from '../../ui/Toast';
import './products.css';

export function ProductFormScreen() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const db = useDb();
  const store = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const { scanner } = useDevices();
  const existing = id ? db.products.find((p) => p.id === id) : undefined;
  const prefilledCode = params.get('code');
  const [draft, setDraft] = useState<ProductDraft>(() =>
    existing ? draftFromProduct(existing) : { ...emptyProductDraft(), barcodes: prefilledCode ? [prefilledCode] : [] },
  );
  const [numbers, setNumbers] = useState(() => ({
    salePrice: existing ? String(existing.salePrice) : '',
    costPrice: existing ? String(existing.costPrice) : '',
    alertThreshold: String(existing?.alertThreshold ?? 5),
  }));
  const [newCode, setNewCode] = useState('');
  const [errors, setErrors] = useState<ProductErrors>({});

  if (id && !existing) {
    return (
      <div className="page">
        <p className="empty">Produit introuvable</p>
      </div>
    );
  }

  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const addCode = (code: string) => {
    if (code.trim()) set('barcodes', [...draft.barcodes, code.trim()]);
    setNewCode('');
  };
  const scan = async () => {
    const code = await scanner.scan();
    if (code) addCode(code);
  };
  const save = () => {
    const result = saveProduct(
      store,
      {
        ...draft,
        salePrice: toInt(numbers.salePrice),
        costPrice: numbers.costPrice.trim() === '' ? 0 : toInt(numbers.costPrice),
        alertThreshold: toInt(numbers.alertThreshold),
      },
      existing?.id ?? null,
    );
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    toast.show('Produit enregistré');
    navigate('/produits');
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/produits" className="muted">← Produits</Link>
          <h1>{existing ? existing.name : 'Nouveau produit'}</h1>
        </div>
      </div>
      <div className="form-card">
        <Field label="Nom" error={errors.name}>
          <input className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="Catégorie" error={errors.categoryId}>
          <select className="input" value={draft.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">Choisir…</option>
            {db.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <div className="grid-2">
          <Field label="Prix de vente" error={errors.salePrice} hint={db.settings.currencySymbol}>
            <input className="input" inputMode="numeric" value={numbers.salePrice} onChange={(e) => setNumbers((n) => ({ ...n, salePrice: e.target.value }))} />
          </Field>
          <Field label="Prix d’achat" error={errors.costPrice} hint="Mis à jour à chaque livraison">
            <input className="input" inputMode="numeric" value={numbers.costPrice} onChange={(e) => setNumbers((n) => ({ ...n, costPrice: e.target.value }))} />
          </Field>
          <Field label="Seuil d’alerte" error={errors.alertThreshold} hint="« À commander » à partir de ce stock">
            <input className="input" inputMode="numeric" value={numbers.alertThreshold} onChange={(e) => setNumbers((n) => ({ ...n, alertThreshold: e.target.value }))} />
          </Field>
        </div>
        <div className="field">
          <span className="field-label">Codes-barres</span>
          <div className="chips">
            {draft.barcodes.map((code) => (
              <span key={code} className="chip">
                {code}
                <button type="button" aria-label={`Retirer le code ${code}`} onClick={() => set('barcodes', draft.barcodes.filter((c) => c !== code))}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
          <div className="toolbar">
            <input
              className="input"
              style={{ flex: 1 }}
              aria-label="Ajouter un code"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCode(newCode);
                }
              }}
            />
            <Button onClick={() => addCode(newCode)}>Ajouter le code</Button>
            <Button onClick={() => void scan()} aria-label="Scanner un code"><ScanLine size={18} /></Button>
          </div>
          {errors.barcodes && <span className="field-error" role="alert">{errors.barcodes}</span>}
        </div>
        <div className="field">
          <span className="field-label">Photo (facultatif)</span>
          <div className="toolbar">
            {draft.photo && <img className="photo-preview" src={draft.photo} alt="" />}
            <input
              type="file"
              accept="image/*"
              aria-label="Choisir une photo"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  set('photo', await resizeImage(file));
                } catch (err) {
                  toast.show((err as Error).message);
                }
              }}
            />
            {draft.photo && <Button variant="ghost" onClick={() => set('photo', null)}>Retirer la photo</Button>}
          </div>
        </div>
        <label className="check-label">
          <input type="checkbox" checked={draft.favorite} onChange={(e) => set('favorite', e.target.checked)} />
          Favori (affiché en premier à la caisse)
        </label>
        <label className="check-label">
          <input type="checkbox" checked={draft.active} onChange={(e) => set('active', e.target.checked)} />
          Actif (décocher pour archiver le produit)
        </label>
        <div className="toolbar">
          <Button variant="primary" size="lg" onClick={save}>Enregistrer</Button>
          <Link to="/produits" className="btn btn-ghost btn-lg">Annuler</Link>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Ajouter les routes**

Dans `src/app/routes.tsx`, importer `ProductsScreen`, `ProductFormScreen`, et ajouter avant `{/* routes des écrans */}` :
```tsx
        <Route path="produits" element={<RequirePermission action="products.edit"><ProductsScreen /></RequirePermission>} />
        <Route path="produits/nouveau" element={<RequirePermission action="products.edit"><ProductFormScreen /></RequirePermission>} />
        <Route path="produits/:id" element={<RequirePermission action="products.edit"><ProductFormScreen /></RequirePermission>} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(produits): liste, fiche produit avec codes-barres et photo, catégories"
```

---

### Task 18: Stock, ajustements et inventaire

**Files:**
- Create: `src/features/stock/StockScreen.tsx`, `src/features/stock/AdjustDialog.tsx`, `src/features/stock/InventoryScreen.tsx`, `src/features/stock/stock.css`
- Modify: `src/app/routes.tsx` (routes `/stock`, `/stock/inventaire`)
- Test: `src/features/stock/stock.test.tsx`

**Interfaces:**
- Consumes: `adjustStock`, `saveInventoryDraft`, `applyInventory` (Task 8), `ADJUSTMENT_REASONS`, `needsRestock`, `stockOf` (Task 4), `findByBarcode`, `matchesProduct` (Task 2), `useDevices` (Task 11), `Tabs`, `Numpad`, `Modal` (Task 10).
- Produces: écrans réservés à `stock.view` ; l'inventaire reprend le brouillon `db.inventoryDraft`.

- [ ] **Step 1: Écrire le test qui échoue**

`src/features/stock/stock.test.tsx` :
```tsx
import { screen, within } from '@testing-library/react';
import { stockLevels, stockOf } from '../../domain/stock';
import { renderApp } from '../../test/renderApp';

test('liste et filtre « À commander »', async () => {
  const { user } = await renderApp({ as: 'manager', path: '/stock' });
  expect(screen.getByLabelText('Stock de Coca-Cola 33 cl')).toHaveTextContent('10');
  await user.click(screen.getByRole('checkbox', { name: 'À commander (1)' }));
  expect(screen.queryByLabelText('Stock de Coca-Cola 33 cl')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Stock de Riz parfumé 1 kg')).toHaveTextContent('0');
});

test('ajustement avec motif', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/stock' });
  await user.click(screen.getByRole('button', { name: 'Ajuster Coca-Cola 33 cl' }));
  const dialog = screen.getByRole('dialog', { name: 'Ajuster Coca-Cola 33 cl' });
  await user.click(within(dialog).getByRole('button', { name: '2' }));
  await user.click(within(dialog).getByRole('button', { name: 'Valider' }));
  expect(screen.getByLabelText('Stock de Coca-Cola 33 cl')).toHaveTextContent('8');
  expect(store.get().movements.at(-1)).toMatchObject({ qty: -2, reason: 'Casse', type: 'adjustment' });
});

test('inventaire : brouillon puis validation', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/stock/inventaire' });
  const pad = () => screen.getByRole('complementary', { name: 'Comptage' });
  await user.click(screen.getByRole('button', { name: /Riz parfumé 1 kg/ }));
  await user.click(within(pad()).getByRole('button', { name: '3' }));
  await user.click(screen.getByRole('button', { name: 'Enregistrer le brouillon' }));
  expect(store.get().inventoryDraft).toEqual({ riz: 3 });
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await user.click(within(pad()).getByRole('button', { name: '7' }));
  await user.click(screen.getByRole('button', { name: 'Valider' }));
  await screen.findByRole('heading', { name: 'Stock' });
  const levels = stockLevels(store.get().movements);
  expect(stockOf(levels, 'coca')).toBe(7);
  expect(stockOf(levels, 'riz')).toBe(3);
  expect(store.get().inventoryDraft).toBeNull();
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/features/stock`
Expected: FAIL.

- [ ] **Step 3: Implémenter**

`src/features/stock/stock.css` :
```css
.check-toggle { display: flex; align-items: center; gap: 8px; color: var(--muted); }
.inventory-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 16px; }
.inventory-list { display: flex; flex-direction: column; gap: 12px; min-height: 0; overflow-y: auto; }
.inventory-pad {
  align-self: start; position: sticky; top: 0; display: flex; flex-direction: column; gap: 12px; padding: 16px;
  background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);
}
.counter { display: flex; align-items: center; justify-content: space-between; }
.list-row.selected { background: var(--accent-soft); }
@media (max-width: 767px) {
  .inventory-body { grid-template-columns: minmax(0, 1fr); }
  .inventory-pad { order: -1; position: static; }
}
```

`src/features/stock/AdjustDialog.tsx` :
```tsx
import { useState } from 'react';
import { useAuth } from '../../app/AuthContext';
import { adjustStock } from '../../data/actions';
import { useStore } from '../../data/StoreContext';
import { ADJUSTMENT_REASONS } from '../../domain/stock';
import type { Product } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';
import { Tabs } from '../../ui/Tabs';
import { useToast } from '../../ui/Toast';

interface Props {
  product: Product;
  level: number;
  onClose(): void;
}

export function AdjustDialog({ product, level, onClose }: Props) {
  const store = useStore();
  const { employee } = useAuth();
  const toast = useToast();
  const [direction, setDirection] = useState<'out' | 'in'>('out');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState<string>(ADJUSTMENT_REASONS[0]);
  const qty = Number(value);
  const valid = value !== '' && Number.isInteger(qty) && qty > 0;
  const signed = direction === 'in' ? qty : -qty;

  return (
    <Modal
      title={`Ajuster ${product.name}`}
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!valid}
          onClick={() => {
            try {
              adjustStock(store, { productId: product.id, qty: signed, reason, employeeId: employee!.id });
              toast.show('Stock ajusté');
              onClose();
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Valider
        </Button>
      }
    >
      <p className="muted">
        Stock actuel : {level}
        {valid ? ` → ${level + signed}` : ''}
      </p>
      <Tabs items={[{ id: 'out', label: 'Retirer' }, { id: 'in', label: 'Ajouter' }]} value={direction} onChange={setDirection} ariaLabel="Sens" />
      <Field label="Motif">
        <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
          {ADJUSTMENT_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <output className="amount-display" aria-label="Quantité">{value || '0'}</output>
      <Numpad value={value} onChange={setValue} maxLength={5} />
    </Modal>
  );
}
```

`src/features/stock/StockScreen.tsx` :
```tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb, useStockLevels } from '../../data/StoreContext';
import { matchesProduct } from '../../domain/search';
import { needsRestock, stockOf } from '../../domain/stock';
import type { Product } from '../../domain/types';
import { Button } from '../../ui/Button';
import { AdjustDialog } from './AdjustDialog';
import './stock.css';

export function StockScreen() {
  const db = useDb();
  const levels = useStockLevels();
  const [query, setQuery] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const active = db.products.filter((p) => p.active);
  const lowCount = active.filter((p) => needsRestock(p, stockOf(levels, p.id))).length;
  const rows = active
    .filter((p) => matchesProduct(p, query))
    .map((p) => ({ p, level: stockOf(levels, p.id) }))
    .filter((r) => !onlyLow || needsRestock(r.p, r.level))
    .sort((a, b) => a.level - b.level || a.p.name.localeCompare(b.p.name, 'fr'));

  return (
    <div className="page">
      <div className="page-header">
        <h1>Stock</h1>
        <Link to="/stock/inventaire" className="btn btn-primary btn-md">Inventaire</Link>
      </div>
      <div className="toolbar">
        <input type="search" className="input" style={{ flex: 1, minWidth: 200 }} aria-label="Rechercher" placeholder="Nom ou code-barres" value={query} onChange={(e) => setQuery(e.target.value)} />
        <label className="check-toggle">
          <input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} />
          À commander ({lowCount})
        </label>
      </div>
      <div className="list">
        {rows.map(({ p, level }) => (
          <div key={p.id} className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">
              <span className="list-row-title">{p.name}</span>
              <span className="list-row-sub">Seuil {p.alertThreshold}</span>
            </span>
            {needsRestock(p, level) && <span className="tag tag-warning">À commander</span>}
            <strong className="money" aria-label={`Stock de ${p.name}`}>{level}</strong>
            <Button onClick={() => setAdjusting(p)} aria-label={`Ajuster ${p.name}`}>Ajuster</Button>
          </div>
        ))}
        {rows.length === 0 && <p className="empty">Aucun produit</p>}
      </div>
      {adjusting && <AdjustDialog product={adjusting} level={stockOf(levels, adjusting.id)} onClose={() => setAdjusting(null)} />}
    </div>
  );
}
```

`src/features/stock/InventoryScreen.tsx` :
```tsx
import { Minus, Plus, ScanLine } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { applyInventory, saveInventoryDraft } from '../../data/actions';
import { useDb, useStockLevels, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { findByBarcode, matchesProduct } from '../../domain/search';
import { stockOf } from '../../domain/stock';
import type { Id } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';
import './stock.css';

export function InventoryScreen() {
  const db = useDb();
  const store = useStore();
  const levels = useStockLevels();
  const { employee } = useAuth();
  const { scanner } = useDevices();
  const toast = useToast();
  const navigate = useNavigate();
  const [counts, setCounts] = useState<Record<Id, number>>(() => db.inventoryDraft ?? {});
  const [selected, setSelected] = useState<Id | null>(null);
  const [query, setQuery] = useState('');

  const list = db.products.filter((p) => p.active && matchesProduct(p, query)).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const current = selected ? db.products.find((p) => p.id === selected) ?? null : null;
  const counted = Object.keys(counts).length;

  const setCount = (id: Id, v: string) =>
    setCounts((c) => {
      const next = { ...c };
      if (v === '') delete next[id];
      else next[id] = Number(v);
      return next;
    });

  const scan = async () => {
    const code = await scanner.scan();
    if (!code) return;
    const product = findByBarcode(db.products, code);
    if (product) setSelected(product.id);
    else toast.show(`Produit inconnu (${code})`);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/stock" className="muted">← Stock</Link>
          <h1>Inventaire</h1>
          <span className="muted">{counted} produit(s) compté(s)</span>
        </div>
        <div className="toolbar">
          <Button
            onClick={() => {
              saveInventoryDraft(store, counts);
              toast.show('Brouillon enregistré');
            }}
          >
            Enregistrer le brouillon
          </Button>
          <Button
            variant="primary"
            disabled={counted === 0}
            onClick={() => {
              saveInventoryDraft(store, counts);
              const n = applyInventory(store, { employeeId: employee!.id });
              toast.show(`${n} ajustement(s) enregistré(s)`);
              navigate('/stock');
            }}
          >
            Valider
          </Button>
        </div>
      </div>
      <div className="inventory-body">
        <div className="inventory-list">
          <div className="toolbar">
            <input type="search" className="input" style={{ flex: 1 }} aria-label="Rechercher" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Button onClick={() => void scan()} aria-label="Scanner">
              <ScanLine size={18} />
            </Button>
          </div>
          <div className="list">
            {list.map((p) => (
              <button key={p.id} type="button" className={p.id === selected ? 'list-row selected' : 'list-row'} onClick={() => setSelected(p.id)}>
                <span className="list-row-main">
                  <span className="list-row-title">{p.name}</span>
                  <span className="list-row-sub">Système : {stockOf(levels, p.id)}</span>
                </span>
                <span className="money">{counts[p.id] ?? '—'}</span>
              </button>
            ))}
          </div>
        </div>
        <aside className="inventory-pad" aria-label="Comptage">
          {current ? (
            <>
              <p className="muted">{current.name}</p>
              <div className="counter">
                <button type="button" className="icon-btn" aria-label="Moins un" onClick={() => setCount(current.id, String(Math.max(0, (counts[current.id] ?? 0) - 1)))}>
                  <Minus size={20} />
                </button>
                <output className="amount-display" aria-label="Quantité comptée">{counts[current.id] ?? 0}</output>
                <button type="button" className="icon-btn" aria-label="Plus un" onClick={() => setCount(current.id, String((counts[current.id] ?? 0) + 1))}>
                  <Plus size={20} />
                </button>
              </div>
              <Numpad value={counts[current.id] === undefined ? '' : String(counts[current.id])} onChange={(v) => setCount(current.id, v)} maxLength={5} />
            </>
          ) : (
            <p className="empty">Choisissez ou scannez un produit</p>
          )}
        </aside>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Ajouter les routes**

Dans `src/app/routes.tsx`, importer `StockScreen`, `InventoryScreen`, et ajouter avant `{/* routes des écrans */}` :
```tsx
        <Route path="stock" element={<RequirePermission action="stock.view"><StockScreen /></RequirePermission>} />
        <Route path="stock/inventaire" element={<RequirePermission action="stock.adjust"><InventoryScreen /></RequirePermission>} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Vérifier dans le navigateur**

Aperçu, Aïcha : `/stock` montre en tête les produits « À commander » (11 produits à 2 unités dans la démo) ; l'inventaire en tablette ressemble à `docs/references/3-inventaire.png` (liste à gauche, pavé à droite) et passe en une colonne sur téléphone.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(stock): liste à commander, ajustements avec motif, inventaire avec brouillon"
```

---

### Task 19: Achats fournisseurs

**Files:**
- Create: `src/features/purchases/PurchasesScreen.tsx`, `src/features/purchases/PurchaseFormScreen.tsx`, `src/features/purchases/SupplierDialog.tsx`
- Modify: `src/app/routes.tsx` (routes `/achats`, `/achats/nouvelle`)
- Test: `src/features/purchases/purchases.test.tsx`

**Interfaces:**
- Consumes: `recordPurchase`, `saveSupplier` (Task 8), `purchaseTotal` (Task 5), `matchesProduct`, `findByBarcode` (Task 2), `useDevices` (Task 11), `dateKey`, `formatDate` (Task 16), `toInt`, `Field`, `Tabs` (Task 10).
- Produces: `SupplierDialog({ supplier: Supplier | null; onSaved(s: Supplier): void; onClose(): void })`.

- [ ] **Step 1: Écrire le test qui échoue**

`src/features/purchases/purchases.test.tsx` :
```tsx
import { screen, within } from '@testing-library/react';
import { stockLevels, stockOf } from '../../domain/stock';
import { renderApp } from '../../test/renderApp';

test('enregistrer une livraison', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/achats/nouvelle' });
  await user.selectOptions(screen.getByRole('combobox', { name: 'Fournisseur' }), 'Grossiste Central');
  await user.type(screen.getByRole('searchbox', { name: 'Ajouter un produit' }), 'riz');
  await user.click(screen.getByRole('button', { name: /Riz parfumé 1 kg/ }));
  const qty = screen.getByRole('textbox', { name: 'Quantité Riz parfumé 1 kg' });
  await user.clear(qty);
  await user.type(qty, '20');
  const cost = screen.getByRole('textbox', { name: 'Prix d’achat Riz parfumé 1 kg' });
  expect(cost).toHaveValue('700');
  await user.clear(cost);
  await user.type(cost, '750');
  expect(screen.getByLabelText('Total de la livraison')).toHaveTextContent('15 000 F');
  await user.click(screen.getByRole('button', { name: 'Valider la livraison' }));
  expect(await screen.findByText('Grossiste Central')).toBeInTheDocument();
  expect(stockOf(stockLevels(store.get().movements), 'riz')).toBe(20);
  expect(store.get().products.find((p) => p.id === 'riz')?.costPrice).toBe(750);
});

test('quantité invalide refusée', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/achats/nouvelle' });
  await user.selectOptions(screen.getByRole('combobox', { name: 'Fournisseur' }), 'Grossiste Central');
  await user.type(screen.getByRole('searchbox', { name: 'Ajouter un produit' }), 'coca');
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  const qty = screen.getByRole('textbox', { name: 'Quantité Coca-Cola 33 cl' });
  await user.clear(qty);
  await user.type(qty, '0');
  await user.click(screen.getByRole('button', { name: 'Valider la livraison' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Quantité invalide');
  expect(store.get().purchases).toHaveLength(0);
});

test('ajouter un fournisseur', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/achats' });
  await user.click(screen.getByRole('tab', { name: 'Fournisseurs' }));
  await user.click(screen.getByRole('button', { name: 'Nouveau fournisseur' }));
  const dialog = screen.getByRole('dialog', { name: 'Nouveau fournisseur' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Nom' }), 'Fournisseur Test');
  await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(screen.getByText('Fournisseur Test')).toBeInTheDocument();
  expect(store.get().suppliers).toHaveLength(2);
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/features/purchases`
Expected: FAIL.

- [ ] **Step 3: Implémenter**

`src/features/purchases/SupplierDialog.tsx` :
```tsx
import { useState } from 'react';
import { saveSupplier } from '../../data/actions';
import { useStore } from '../../data/StoreContext';
import type { Supplier } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';

interface Props {
  supplier: Supplier | null;
  onSaved(s: Supplier): void;
  onClose(): void;
}

export function SupplierDialog({ supplier, onSaved, onClose }: Props) {
  const store = useStore();
  const [name, setName] = useState(supplier?.name ?? '');
  const [phone, setPhone] = useState(supplier?.phone ?? '');
  const [note, setNote] = useState(supplier?.note ?? '');
  const [error, setError] = useState('');
  return (
    <Modal
      title={supplier ? supplier.name : 'Nouveau fournisseur'}
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() => {
            try {
              onSaved(saveSupplier(store, { name, phone, note }, supplier?.id ?? null));
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          Enregistrer
        </Button>
      }
    >
      <Field label="Nom" error={error}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Téléphone">
        <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Field label="Note">
        <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Modal>
  );
}
```

`src/features/purchases/PurchasesScreen.tsx` :
```tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import type { Supplier } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Tabs } from '../../ui/Tabs';
import { SupplierDialog } from './SupplierDialog';

const displayDay = (day: string) => day.split('-').reverse().join('/');

export function PurchasesScreen() {
  const db = useDb();
  const [tab, setTab] = useState<'deliveries' | 'suppliers'>('deliveries');
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const purchases = [...db.purchases].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="page">
      <div className="page-header">
        <h1>Achats</h1>
        {tab === 'deliveries' ? (
          <Link to="/achats/nouvelle" className="btn btn-primary btn-md">Nouvelle livraison</Link>
        ) : (
          <Button variant="primary" onClick={() => setEditing('new')}>Nouveau fournisseur</Button>
        )}
      </div>
      <Tabs
        items={[{ id: 'deliveries', label: 'Livraisons' }, { id: 'suppliers', label: 'Fournisseurs' }]}
        value={tab}
        onChange={setTab}
        ariaLabel="Achats"
      />
      {tab === 'deliveries' && (
        <div className="list">
          {purchases.map((p) => {
            const lines = db.purchaseLines.filter((l) => l.purchaseId === p.id);
            return (
              <div key={p.id} className="list-row" style={{ cursor: 'default' }}>
                <span className="muted money">{displayDay(p.date)}</span>
                <span className="list-row-main">
                  <span className="list-row-title">{db.suppliers.find((s) => s.id === p.supplierId)?.name ?? '—'}</span>
                  <span className="list-row-sub">{lines.length} produit(s)</span>
                </span>
                <span className="money">{money(p.total)}</span>
              </div>
            );
          })}
          {purchases.length === 0 && <p className="empty">Aucune livraison enregistrée</p>}
        </div>
      )}
      {tab === 'suppliers' && (
        <div className="list">
          {db.suppliers.map((s) => (
            <button key={s.id} type="button" className="list-row" onClick={() => setEditing(s)}>
              <span className="list-row-main">
                <span className="list-row-title">{s.name}</span>
                <span className="list-row-sub">{[s.phone, s.note].filter(Boolean).join(' · ') || '—'}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {editing && (
        <SupplierDialog
          supplier={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      )}
    </div>
  );
}
```

`src/features/purchases/PurchaseFormScreen.tsx` :
```tsx
import { Plus, ScanLine, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { recordPurchase } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { formatMoney } from '../../domain/money';
import { purchaseTotal } from '../../domain/purchase';
import { findByBarcode, matchesProduct } from '../../domain/search';
import type { Id, Product } from '../../domain/types';
import { Button } from '../../ui/Button';
import { dateKey } from '../../ui/dates';
import { Field, toInt } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { SupplierDialog } from './SupplierDialog';

interface LineForm {
  productId: Id;
  qty: string;
  unitCost: string;
}

export function PurchaseFormScreen() {
  const db = useDb();
  const store = useStore();
  const { employee } = useAuth();
  const { scanner } = useDevices();
  const toast = useToast();
  const navigate = useNavigate();
  const [supplierId, setSupplierId] = useState('');
  const [date, setDate] = useState(dateKey(new Date()));
  const [lines, setLines] = useState<LineForm[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [newSupplier, setNewSupplier] = useState(false);
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const productOf = (id: Id) => db.products.find((p) => p.id === id)!;

  const addProduct = (p: Product) => {
    setLines((ls) =>
      ls.some((l) => l.productId === p.id)
        ? ls.map((l) => (l.productId === p.id ? { ...l, qty: String(toInt(l.qty) + 1) } : l))
        : [...ls, { productId: p.id, qty: '1', unitCost: String(p.costPrice) }],
    );
    setQuery('');
  };
  const scan = async () => {
    const code = await scanner.scan();
    if (!code) return;
    const p = findByBarcode(db.products, code);
    if (p) addProduct(p);
    else toast.show(`Produit inconnu (${code})`);
  };
  const updateLine = (id: Id, patch: Partial<LineForm>) => setLines((ls) => ls.map((l) => (l.productId === id ? { ...l, ...patch } : l)));
  const drafts = lines.map((l) => ({ productId: l.productId, qty: toInt(l.qty), unitCost: toInt(l.unitCost) }));
  const total = purchaseTotal(drafts.filter((d) => Number.isFinite(d.qty) && Number.isFinite(d.unitCost)));
  const results = query.trim() ? db.products.filter((p) => p.active && matchesProduct(p, query)).slice(0, 8) : [];

  const submit = () => {
    try {
      recordPurchase(store, { supplierId, date, lines: drafts, employeeId: employee!.id });
      toast.show('Livraison enregistrée, stock mis à jour');
      navigate('/achats');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/achats" className="muted">← Achats</Link>
          <h1>Nouvelle livraison</h1>
        </div>
      </div>
      <div className="grid-2">
        <div className="toolbar" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <Field label="Fournisseur">
              <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Choisir…</option>
                {db.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <Button aria-label="Nouveau fournisseur" onClick={() => setNewSupplier(true)}><Plus size={18} /></Button>
        </div>
        <Field label="Date de livraison">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      <div className="toolbar">
        <input type="search" className="input" style={{ flex: 1 }} aria-label="Ajouter un produit" placeholder="Rechercher un produit à ajouter" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button aria-label="Scanner" onClick={() => void scan()}><ScanLine size={18} /></Button>
      </div>
      {results.length > 0 && (
        <div className="list">
          {results.map((p) => (
            <button key={p.id} type="button" className="list-row" onClick={() => addProduct(p)}>
              <span className="list-row-main list-row-title">{p.name}</span>
              <span className="muted money">{money(p.costPrice)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="list">
        {lines.length === 0 && <p className="empty">Ajoutez les produits livrés</p>}
        {lines.map((l) => {
          const p = productOf(l.productId);
          const lineTotal = toInt(l.qty) * toInt(l.unitCost);
          return (
            <div key={l.productId} className="list-row" style={{ cursor: 'default', flexWrap: 'wrap' }}>
              <span className="list-row-main list-row-title">{p.name}</span>
              <input className="input" style={{ width: 90 }} inputMode="numeric" aria-label={`Quantité ${p.name}`} value={l.qty} onChange={(e) => updateLine(l.productId, { qty: e.target.value })} />
              <span className="muted">×</span>
              <input className="input" style={{ width: 110 }} inputMode="numeric" aria-label={`Prix d’achat ${p.name}`} value={l.unitCost} onChange={(e) => updateLine(l.productId, { unitCost: e.target.value })} />
              <span className="money" style={{ minWidth: 100, textAlign: 'right' }}>{Number.isFinite(lineTotal) ? money(lineTotal) : '—'}</span>
              <button type="button" className="icon-btn" aria-label={`Retirer ${p.name}`} onClick={() => setLines((ls) => ls.filter((x) => x.productId !== l.productId))}>
                <Trash2 size={18} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="page-header">
        <strong>
          Total : <span className="money" aria-label="Total de la livraison">{money(total)}</span>
        </strong>
        <Button variant="primary" size="lg" onClick={submit}>Valider la livraison</Button>
      </div>
      {error && <p role="alert" className="field-error">{error}</p>}
      {newSupplier && (
        <SupplierDialog
          supplier={null}
          onClose={() => setNewSupplier(false)}
          onSaved={(s) => {
            setSupplierId(s.id);
            setNewSupplier(false);
          }}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 4: Ajouter les routes**

Dans `src/app/routes.tsx`, importer `PurchasesScreen`, `PurchaseFormScreen`, et ajouter avant `{/* routes des écrans */}` :
```tsx
        <Route path="achats" element={<RequirePermission action="purchases"><PurchasesScreen /></RequirePermission>} />
        <Route path="achats/nouvelle" element={<RequirePermission action="purchases"><PurchaseFormScreen /></RequirePermission>} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(achats): livraisons fournisseurs avec entrée en stock et prix d'achat, fournisseurs"
```

---

### Task 20: Rapports

**Files:**
- Create: `src/features/reports/ReportsScreen.tsx`, `src/features/reports/SalesReport.tsx`, `src/features/reports/DrawerReport.tsx`, `src/features/reports/ClosuresReport.tsx`, `src/features/reports/BarChart.tsx`, `src/features/reports/reports.css`
- Modify: `src/app/routes.tsx` (route `/rapports`)
- Test: `src/features/reports/reports.test.tsx`

**Interfaces:**
- Consumes: `PERIODS`, `periodRanges`, `summarize`, `variation`, `topProducts`, `salesSeries` (Task 6), `expectedCash`, `sessionCashSales`, `discrepancy`, `findOpenSession` (Task 5), `usePrinting` (Task 11), `KpiTile`, `Tabs` (Task 10), `formatDate`, `formatTime` (Task 16), `methodLabel`, `employeeName` (Task 8).
- Produces: écran `/rapports` réservé à `reports`, avec trois sections : « Ventes », « Tiroir-caisse », « Clôtures ».

- [ ] **Step 1: Écrire le test qui échoue**

`src/features/reports/reports.test.tsx` :
```tsx
import { screen } from '@testing-library/react';
import { closeCashSession, openCashSession, recordSale } from '../../data/actions';
import { createStore } from '../../data/store';
import { makeTestDb } from '../../data/testDb';
import { addProduct, emptyCart } from '../../domain/cart';
import { cashPayment, mobilePayment } from '../../domain/payment';
import { renderApp } from '../../test/renderApp';

function storeWithSales() {
  const s = createStore(makeTestDb());
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  const coca = s.get().products.find((p) => p.id === 'coca')!;
  const riz = s.get().products.find((p) => p.id === 'riz')!;
  recordSale(s, { cart: addProduct(addProduct(emptyCart, coca), coca), payments: [cashPayment(800, 1000)!], employeeId: 'emp-caissier' });
  recordSale(s, { cart: addProduct(emptyCart, riz), payments: [mobilePayment('wave', 900, 900, '')!], employeeId: 'emp-caissier' });
  return s;
}

// « Ventes » et « Chiffre d’affaires » apparaissent aussi dans le menu, les titres et le tableau : on garde l'élément situé dans une tuile.
const kpi = (label: string) =>
  screen.getAllByText(label).map((e) => e.closest('.kpi')).find((e): e is HTMLElement => e instanceof HTMLElement)!;

test('chiffres clés du jour, répartition et top produits', async () => {
  await renderApp({ db: storeWithSales().get(), as: 'manager', path: '/rapports' });
  expect(kpi('Chiffre d’affaires')).toHaveTextContent('1 700 F');
  expect(kpi('Ventes')).toHaveTextContent('2');
  expect(kpi('Panier moyen')).toHaveTextContent('850 F');
  expect(kpi('Marge brute')).toHaveTextContent('400 F');
  expect(screen.getByRole('region', { name: 'Par mode de paiement' })).toHaveTextContent('Espèces');
  expect(screen.getByRole('region', { name: 'Par mode de paiement' })).toHaveTextContent('Wave');
  const top = screen.getAllByRole('row');
  expect(top[1]).toHaveTextContent('Riz parfumé 1 kg');
  expect(top[2]).toHaveTextContent('Coca-Cola 33 cl');
});

test('tiroir-caisse en cours', async () => {
  const { user } = await renderApp({ db: storeWithSales().get(), as: 'manager', path: '/rapports' });
  await user.click(screen.getByRole('button', { name: 'Tiroir-caisse' }));
  expect(screen.getByText('Espèces attendues').parentElement).toHaveTextContent('10 800 F');
});

test('historique des clôtures avec écart', async () => {
  const s = storeWithSales();
  closeCashSession(s, { employeeId: 'emp-gerante', countedCash: 10300 });
  const { user } = await renderApp({ db: s.get(), as: 'manager', path: '/rapports' });
  await user.click(screen.getByRole('button', { name: 'Clôtures' }));
  expect(screen.getByText('Écart -500 F')).toBeInTheDocument();
});

test('le caissier n’a pas accès aux rapports', async () => {
  await renderApp({ db: storeWithSales().get(), as: 'cashier', path: '/rapports' });
  expect(screen.queryByRole('heading', { name: 'Rapports' })).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/features/reports`
Expected: FAIL.

- [ ] **Step 3: Implémenter**

`src/features/reports/reports.css` :
```css
.reports { display: grid; grid-template-columns: 220px minmax(0, 1fr); height: 100%; }
.reports-menu { display: flex; flex-direction: column; background: var(--surface); border-right: 1px solid var(--border); }
.reports-menu h1 { padding: 20px 16px; }
.reports-menu button {
  padding: 16px; border: none; border-bottom: 1px solid var(--border); background: none;
  text-align: left; font-weight: 600; cursor: pointer;
}
.reports-menu button[aria-current='true'] { background: #1f2937; color: #fff; }
.kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
.bars { display: flex; align-items: flex-end; gap: 2px; height: 160px; padding-top: 8px; }
.bar { flex: 1; min-width: 2px; background: var(--accent); border-radius: 3px 3px 0 0; }
.bars-axis { display: flex; justify-content: space-between; font-size: 12px; color: var(--muted); }
.share { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; margin-top: 6px; }
.share > span { display: block; height: 100%; background: var(--accent); }
.report-card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.table { width: 100%; border-collapse: collapse; }
.table th, .table td { padding: 10px 8px; border-bottom: 1px solid var(--border); text-align: left; }
.table td.num, .table th.num { text-align: right; font-variant-numeric: tabular-nums; }
@media (max-width: 767px) {
  .reports { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .reports-menu { flex-direction: row; overflow-x: auto; border-right: none; border-bottom: 1px solid var(--border); }
  .reports-menu h1 { display: none; }
  .reports-menu button { flex: none; border-bottom: none; }
}
```

`src/features/reports/BarChart.tsx` :
```tsx
import type { Bucket } from '../../domain/reports';

export function BarChart({ buckets, format }: { buckets: Bucket[]; format(n: number): string }) {
  const max = Math.max(1, ...buckets.map((b) => b.gross));
  return (
    <figure style={{ margin: 0 }} aria-label="Chiffre d’affaires sur la période">
      <div className="bars">
        {buckets.map((b, i) => (
          <div key={i} className="bar" style={{ height: `${(b.gross / max) * 100}%` }} title={`${b.label} : ${format(b.gross)}`} />
        ))}
      </div>
      <div className="bars-axis">
        <span>{buckets[0]?.label}</span>
        <span>{buckets[Math.floor(buckets.length / 2)]?.label}</span>
        <span>{buckets[buckets.length - 1]?.label}</span>
      </div>
    </figure>
  );
}
```

`src/features/reports/SalesReport.tsx` :
```tsx
import { useMemo, useState } from 'react';
import { methodLabel } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { PERIODS, periodRanges, salesSeries, summarize, topProducts, variation, type Period } from '../../domain/reports';
import { KpiTile } from '../../ui/KpiTile';
import { Tabs } from '../../ui/Tabs';
import { BarChart } from './BarChart';

export function SalesReport() {
  const db = useDb();
  const [period, setPeriod] = useState<Period>('1D');
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const data = useMemo(() => {
    const { current, previous } = periodRanges(period, new Date());
    return {
      now: summarize(db, current),
      before: summarize(db, previous),
      series: salesSeries(db, current),
      top: topProducts(db, current),
    };
  }, [db, period]);
  const methods = Object.entries(data.now.byMethod).sort((a, b) => b[1] - a[1]);

  return (
    <div className="page">
      <div className="page-header">
        <h2>Ventes</h2>
      </div>
      <Tabs items={PERIODS.map((p) => ({ id: p.id, label: p.label }))} value={period} onChange={setPeriod} ariaLabel="Période" />
      <div className="kpi-grid">
        <KpiTile label="Chiffre d’affaires" value={money(data.now.gross)} change={variation(data.now.gross, data.before.gross)} />
        <KpiTile label="Ventes" value={String(data.now.count)} change={variation(data.now.count, data.before.count)} />
        <KpiTile label="Panier moyen" value={money(data.now.average)} change={variation(data.now.average, data.before.average)} />
        <KpiTile label="Marge brute" value={money(data.now.margin)} change={variation(data.now.margin, data.before.margin)} />
      </div>
      <section className="report-card" aria-label="Évolution">
        <h3>Chiffre d’affaires</h3>
        <BarChart buckets={data.series} format={money} />
      </section>
      <section className="report-card" aria-label="Par mode de paiement">
        <h3>Par mode de paiement</h3>
        {methods.length === 0 && <p className="muted">Aucune vente sur la période</p>}
        {methods.map(([method, amount]) => (
          <div key={method}>
            <div className="page-header">
              <span>{methodLabel(db.settings, method)}</span>
              <span className="money">{money(amount)}</span>
            </div>
            <div className="share">
              <span style={{ width: `${data.now.gross ? (amount / data.now.gross) * 100 : 0}%` }} />
            </div>
          </div>
        ))}
      </section>
      <section className="report-card" aria-label="Produits les plus vendus">
        <h3>Produits les plus vendus</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Produit</th>
              <th className="num">Quantité</th>
              <th className="num">Chiffre d’affaires</th>
            </tr>
          </thead>
          <tbody>
            {data.top.map((t) => (
              <tr key={t.key}>
                <td>{t.label}</td>
                <td className="num">{t.qty}</td>
                <td className="num">{money(t.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
```

`src/features/reports/DrawerReport.tsx` :
```tsx
import { employeeName } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { expectedCash, findOpenSession, sessionCashSales } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import { formatDate, formatTime } from '../../ui/dates';

export function DrawerReport() {
  const db = useDb();
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const open = findOpenSession(db.cashSessions);
  return (
    <div className="page">
      <h2>Tiroir-caisse en cours</h2>
      {!open ? (
        <p className="empty">Aucune caisse ouverte.</p>
      ) : (
        <div className="list">
          <div className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">Ouverte le {formatDate(open.openedAt)} à {formatTime(open.openedAt)} par {employeeName(db, open.openedById)}</span>
          </div>
          <div className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">Fond de caisse</span>
            <span className="money">{money(open.openingFloat)}</span>
          </div>
          <div className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">Ventes en espèces</span>
            <span className="money">{money(sessionCashSales(open.id, db.sales, db.payments))}</span>
          </div>
          <div className="list-row" style={{ cursor: 'default', fontWeight: 700 }}>
            <span className="list-row-main">Espèces attendues</span>
            <span className="money">{money(expectedCash(open, db.sales, db.payments))}</span>
          </div>
        </div>
      )}
    </div>
  );
}
```

`src/features/reports/ClosuresReport.tsx` :
```tsx
import { employeeName } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { usePrinting } from '../../devices/usePrinting';
import { discrepancy } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import { Button } from '../../ui/Button';
import { formatDate, formatTime } from '../../ui/dates';

export function ClosuresReport() {
  const db = useDb();
  const { printClosure } = usePrinting();
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const closed = db.cashSessions
    .filter((s) => s.closedAt !== null)
    .sort((a, b) => (b.closedAt as string).localeCompare(a.closedAt as string));
  return (
    <div className="page">
      <h2>Clôtures de caisse</h2>
      {closed.length === 0 && <p className="empty">Aucune clôture</p>}
      <div className="list">
        {closed.map((s) => {
          const gap = discrepancy(s);
          return (
            <div key={s.id} className="list-row" style={{ cursor: 'default' }}>
              <span className="list-row-main">
                <span className="list-row-title">
                  {formatDate(s.closedAt as string)} · {formatTime(s.closedAt as string)} · {employeeName(db, s.closedById)}
                </span>
                <span className="list-row-sub">
                  Attendu {money(s.expectedCash ?? 0)} · Compté {money(s.countedCash ?? 0)}
                </span>
              </span>
              <span className={gap === 0 ? 'tag tag-success' : 'tag tag-danger'}>Écart {money(gap)}</span>
              <Button onClick={() => void printClosure(s.id)}>Imprimer</Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
```

`src/features/reports/ReportsScreen.tsx` :
```tsx
import { useState } from 'react';
import { ClosuresReport } from './ClosuresReport';
import { DrawerReport } from './DrawerReport';
import './reports.css';
import { SalesReport } from './SalesReport';

const SECTIONS = [
  { id: 'sales', label: 'Ventes' },
  { id: 'drawer', label: 'Tiroir-caisse' },
  { id: 'closures', label: 'Clôtures' },
] as const;
type Section = (typeof SECTIONS)[number]['id'];

export function ReportsScreen() {
  const [section, setSection] = useState<Section>('sales');
  return (
    <div className="reports">
      <nav className="reports-menu" aria-label="Rapports">
        <h1>Rapports</h1>
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" aria-current={section === s.id} onClick={() => setSection(s.id)}>
            {s.label}
          </button>
        ))}
      </nav>
      {section === 'sales' && <SalesReport />}
      {section === 'drawer' && <DrawerReport />}
      {section === 'closures' && <ClosuresReport />}
    </div>
  );
}
```

- [ ] **Step 4: Ajouter la route**

Dans `src/app/routes.tsx`, importer `ReportsScreen` et ajouter avant `{/* routes des écrans */}` :
```tsx
        <Route path="rapports" element={<RequirePermission action="reports"><ReportsScreen /></RequirePermission>} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Vérifier dans le navigateur**

Aperçu, Aïcha, `/rapports` avec les données de démo : périodes 1J / 1S / 1M / 3M / 1A, tuiles avec variation ▲/▼, histogramme, répartition espèces / Orange Money / Wave / MTN, top 10. Comparer avec `docs/references/4-rapports.png`. « Clôtures » liste 60 jours avec quelques écarts de -500 F.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat(rapports): chiffres clés par période, répartition, top produits, tiroir et clôtures"
```

---

### Task 21: Réglages

**Files:**
- Create: `src/features/settings/SettingsScreen.tsx`, `src/features/settings/EmployeeDialog.tsx`, `src/features/settings/PrinterSection.tsx`
- Modify: `src/app/routes.tsx` (route `/reglages`)
- Test: `src/features/settings/settings.test.tsx`

**Interfaces:**
- Consumes: `updateSettings`, `saveEmployee`, `replaceDb` (Task 8), `createDemoDb` (Task 9), `useDevices` (Task 11), `useAuth` (Task 12), `roleLabel` (Task 12), `newId` (Task 8), `Field`, `Modal`, `Button` (Task 10).
- Produces: écran `/reglages` réservé à `settings`.

- [ ] **Step 1: Écrire le test qui échoue**

`src/features/settings/settings.test.tsx` :
```tsx
import { screen, within } from '@testing-library/react';
import { renderApp } from '../../test/renderApp';

test('modifier les informations de la boutique', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/reglages' });
  const name = screen.getByRole('textbox', { name: 'Nom de la boutique' });
  await user.clear(name);
  await user.type(name, 'Chez Awa');
  await user.click(screen.getByRole('button', { name: 'Enregistrer la boutique' }));
  expect(store.get().settings.shopName).toBe('Chez Awa');
});

test('ajouter un employé : PIN de 4 chiffres obligatoire', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/reglages' });
  await user.click(screen.getByRole('button', { name: 'Ajouter un employé' }));
  const dialog = screen.getByRole('dialog', { name: 'Nouvel employé' });
  await user.type(within(dialog).getByRole('textbox', { name: 'Nom' }), 'Awa');
  await user.type(within(dialog).getByLabelText('PIN (4 chiffres)'), '12');
  await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Le PIN doit contenir 4 chiffres');
  await user.type(within(dialog).getByLabelText('PIN (4 chiffres)'), '34');
  await user.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(await screen.findByText('Awa')).toBeInTheDocument();
  expect(store.get().employees.find((e) => e.name === 'Awa')?.role).toBe('cashier');
});

test('associer l’imprimante (simulation)', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/reglages' });
  expect(screen.getByText('Aucune imprimante associée')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Rechercher une imprimante' }));
  await user.click(screen.getByRole('button', { name: 'Connecter Imprimante démo 58 mm' }));
  expect(store.get().settings.printerName).toBe('Imprimante démo 58 mm');
  await user.click(screen.getByRole('button', { name: 'Imprimer un test' }));
  expect(screen.getByRole('dialog', { name: 'Ticket imprimé (aperçu)' })).toHaveTextContent('Test d’impression');
});
```

- [ ] **Step 2: Vérifier qu'il échoue**

Run: `npx vitest run src/features/settings`
Expected: FAIL.

- [ ] **Step 3: Implémenter**

`src/features/settings/EmployeeDialog.tsx` :
```tsx
import { useState } from 'react';
import { saveEmployee } from '../../data/actions';
import { useStore } from '../../data/StoreContext';
import type { Employee, Role } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';

export function EmployeeDialog({ employee, onClose }: { employee: Employee | null; onClose(): void }) {
  const store = useStore();
  const [name, setName] = useState(employee?.name ?? '');
  const [role, setRole] = useState<Role>(employee?.role ?? 'cashier');
  const [pin, setPin] = useState('');
  const [active, setActive] = useState(employee?.active ?? true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await saveEmployee(store, { name, role, pin, active }, employee?.id ?? null);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={employee ? employee.name : 'Nouvel employé'}
      onClose={onClose}
      footer={<Button variant="primary" size="lg" block disabled={saving} onClick={() => void save()}>Enregistrer</Button>}
    >
      <Field label="Nom">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Rôle">
        <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="cashier">Caissier</option>
          <option value="manager">Gérante</option>
        </select>
      </Field>
      <Field label="PIN (4 chiffres)" hint={employee ? 'Laisser vide pour garder le PIN actuel' : undefined}>
        <input className="input" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      </Field>
      <label className="check-label">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Actif
      </label>
      {error && <p role="alert" className="field-error">{error}</p>}
    </Modal>
  );
}
```

`src/features/settings/PrinterSection.tsx` :
```tsx
import { useState } from 'react';
import { updateSettings } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { center, RECEIPT_WIDTH } from '../../domain/receipt';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';

const SIMULATED_PRINTERS = ['Imprimante démo 58 mm'];

export function PrinterSection() {
  const db = useDb();
  const store = useStore();
  const { printer } = useDevices();
  const toast = useToast();
  const [searching, setSearching] = useState(false);
  const name = db.settings.printerName;

  return (
    <section className="report-card" aria-label="Imprimante">
      <h2>Imprimante</h2>
      <p className="muted">
        En phase 1, l’imprimante Bluetooth est simulée : le ticket s’affiche à l’écran. La vraie imprimante 58 mm sera branchée en phase 3.
      </p>
      {name ? (
        <div className="toolbar">
          <strong>{name}</strong>
          <Button
            onClick={() =>
              printer
                .print([center(db.settings.shopName), '-'.repeat(RECEIPT_WIDTH), center('Test d’impression'), center('Tout fonctionne !')])
                .catch((e: Error) => toast.show(e.message))
            }
          >
            Imprimer un test
          </Button>
          <Button variant="ghost" onClick={() => updateSettings(store, { printerName: null })}>Déconnecter</Button>
        </div>
      ) : (
        <>
          <p>Aucune imprimante associée</p>
          <Button onClick={() => setSearching(true)}>Rechercher une imprimante</Button>
          {searching && (
            <div className="list">
              {SIMULATED_PRINTERS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className="list-row"
                  aria-label={`Connecter ${p}`}
                  onClick={() => {
                    updateSettings(store, { printerName: p });
                    setSearching(false);
                  }}
                >
                  <span className="list-row-main list-row-title">{p}</span>
                  <span className="tag tag-success">Connecter</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <label className="check-label">
        <input type="checkbox" checked={db.settings.autoPrint} onChange={(e) => updateSettings(store, { autoPrint: e.target.checked })} />
        Imprimer le ticket automatiquement après chaque vente
      </label>
    </section>
  );
}
```

`src/features/settings/SettingsScreen.tsx` :
```tsx
import { Trash2 } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { useAuth } from '../../app/AuthContext';
import { replaceDb, updateSettings } from '../../data/actions';
import { newId } from '../../data/id';
import { roleLabel } from '../../data/labels';
import { useDb, useStore } from '../../data/StoreContext';
import { createDemoDb } from '../../demo/seed';
import type { Employee } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/Toast';
import '../products/products.css';
import '../reports/reports.css';
import { EmployeeDialog } from './EmployeeDialog';
import { PrinterSection } from './PrinterSection';

export function SettingsScreen() {
  const db = useDb();
  const store = useStore();
  const toast = useToast();
  const { lock } = useAuth();
  const s = db.settings;
  const [shop, setShop] = useState({
    shopName: s.shopName, address: s.address, phone: s.phone, receiptFooter: s.receiptFooter,
    currencySymbol: s.currencySymbol, deviceName: s.deviceName, ticketPrefix: s.ticketPrefix,
  });
  const [operatorName, setOperatorName] = useState('');
  const [operatorColor, setOperatorColor] = useState('#2563eb');
  const [editing, setEditing] = useState<Employee | 'new' | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const field = (key: keyof typeof shop) => ({
    className: 'input',
    value: shop[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setShop((x) => ({ ...x, [key]: e.target.value })),
  });

  return (
    <div className="page">
      <h1>Réglages</h1>

      <section className="report-card" aria-label="Boutique">
        <h2>Boutique et ticket</h2>
        <div className="grid-2">
          <Field label="Nom de la boutique"><input {...field('shopName')} /></Field>
          <Field label="Téléphone"><input {...field('phone')} /></Field>
          <Field label="Adresse"><input {...field('address')} /></Field>
          <Field label="Message en bas du ticket"><input {...field('receiptFooter')} /></Field>
          <Field label="Symbole de la monnaie" hint="Montants sans décimales"><input {...field('currencySymbol')} /></Field>
          <Field label="Nom de cet appareil"><input {...field('deviceName')} /></Field>
          <Field label="Préfixe des tickets" hint="Ex. C1 → C1-000123"><input {...field('ticketPrefix')} /></Field>
        </div>
        <div>
          <Button
            variant="primary"
            onClick={() => {
              if (!shop.shopName.trim() || !shop.ticketPrefix.trim() || !shop.currencySymbol.trim()) {
                toast.show('Nom, symbole et préfixe sont obligatoires');
                return;
              }
              updateSettings(store, shop);
              toast.show('Réglages enregistrés');
            }}
          >
            Enregistrer la boutique
          </Button>
        </div>
      </section>

      <section className="report-card" aria-label="Mobile Money">
        <h2>Mobile Money</h2>
        <div className="list">
          {s.operators.map((o) => (
            <div key={o.id} className="list-row" style={{ cursor: 'default' }}>
              <span className="color-dot" style={{ background: o.color }} aria-hidden="true" />
              <span className="list-row-main list-row-title">{o.name}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Retirer ${o.name}`}
                onClick={() => updateSettings(store, { operators: s.operators.filter((x) => x.id !== o.id) })}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
        <div className="toolbar">
          <input type="color" aria-label="Couleur de l’opérateur" value={operatorColor} onChange={(e) => setOperatorColor(e.target.value)} />
          <input className="input" style={{ flex: 1 }} aria-label="Nouvel opérateur" placeholder="Ex. Moov Money" value={operatorName} onChange={(e) => setOperatorName(e.target.value)} />
          <Button
            onClick={() => {
              if (!operatorName.trim()) return;
              updateSettings(store, { operators: [...s.operators, { id: newId(), name: operatorName.trim(), color: operatorColor }] });
              setOperatorName('');
            }}
          >
            Ajouter
          </Button>
        </div>
      </section>

      <PrinterSection />

      <section className="report-card" aria-label="Employés">
        <div className="page-header">
          <h2>Employés</h2>
          <Button onClick={() => setEditing('new')}>Ajouter un employé</Button>
        </div>
        <div className="list">
          {db.employees.map((e) => (
            <button key={e.id} type="button" className="list-row" onClick={() => setEditing(e)}>
              <span className="list-row-main">
                <span className="list-row-title">{e.name}</span>
                <span className="list-row-sub">
                  {roleLabel(e.role)}
                  {e.active ? '' : ' · inactif'}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="report-card" aria-label="Données de démonstration">
        <h2>Données de démonstration</h2>
        <p className="muted">Remet les 100 produits et les 60 jours de ventes d’exemple. Toutes les modifications faites sont effacées.</p>
        <div>
          <Button variant="danger" onClick={() => setConfirmReset(true)}>Réinitialiser les données</Button>
        </div>
      </section>

      {editing && <EmployeeDialog employee={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {confirmReset && (
        <Modal
          title="Réinitialiser les données ?"
          onClose={() => setConfirmReset(false)}
          footer={
            <>
              <Button size="lg" onClick={() => setConfirmReset(false)}>Annuler</Button>
              <Button
                variant="danger"
                size="lg"
                block
                onClick={() => {
                  replaceDb(store, createDemoDb());
                  lock();
                }}
              >
                Tout effacer et recommencer
              </Button>
            </>
          }
        >
          <p>Les ventes, produits, stocks et réglages actuels seront remplacés par les données de démonstration.</p>
        </Modal>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Ajouter la route**

Dans `src/app/routes.tsx`, importer `SettingsScreen` et ajouter avant `{/* routes des écrans */}` :
```tsx
        <Route path="reglages" element={<RequirePermission action="settings"><SettingsScreen /></RequirePermission>} />
```

- [ ] **Step 5: Vérifier**

Run: `npx vitest run && npm run typecheck`
Expected: tous PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(réglages): boutique, Mobile Money, imprimante simulée, employés, remise à zéro de la démo"
```

---

### Task 22: Vérification finale du design (tablette et téléphone)

**Files:**
- Modify: uniquement les fichiers CSS/composants qui présentent un défaut constaté pendant la vérification.

**Interfaces:**
- Consumes: toute l'application.
- Produces: une phase 1 vérifiée, prête à être montrée à la gérante.

- [ ] **Step 1: Suite complète**

Run: `export PATH=/Users/macbookm2pro/.local/node/bin:$PATH && cd ~/Documents/superette && npm test && npm run typecheck && npm run build`
Expected: tous les tests PASS, aucune erreur TypeScript, build Vite OK.

- [ ] **Step 2: Parcours tablette**

Démarrer `preview_start {name: "superette-dev"}`, vider les données (`localStorage.clear()` via `javascript_tool`, puis recharger), régler `resize_window {width: 1180, height: 820}`. Vérifier, captures à l'appui :
1. Verrouillage → Moussa `0000` → caisse fermée → ouverture avec 10 000 F.
2. Vente de 4 articles (tuiles + scan simulé) → paiement espèces par montant rapide → aperçu du ticket → « Vente terminée ».
3. Vente en paiement partagé espèces + Orange Money avec référence.
4. Clôture : écart affiché, rapport imprimable.
5. Verrouiller → Aïcha `1234` → Rapports (1J, 1S, 1M), Stock (« À commander »), Inventaire, Achats (nouvelle livraison), Produits (nouveau produit avec scan), Réglages.
6. `read_console_messages` avec `onlyErrors: true` : aucune erreur.

- [ ] **Step 3: Parcours téléphone**

`resize_window {preset: "mobile"}` puis recharger. Vérifier : barre d'onglets en bas (Caisse, Ventes, Stock, Rapports, Plus), barre « Panier · n · total » qui ouvre le panier en volet, fenêtres affichées en volet depuis le bas, aucun défilement horizontal de page (`javascript_tool` : `document.documentElement.scrollWidth <= window.innerWidth`), rapports avec menu horizontal. Remettre `resize_window {preset: "desktop"}`.

- [ ] **Step 4: Corriger et recommencer**

Pour chaque défaut constaté : corriger le fichier concerné, relancer `npm test`, revérifier l'écran concerné.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "fix(design): ajustements après vérification tablette et téléphone"
```
(Ne rien committer si aucun défaut n'a été corrigé.)
