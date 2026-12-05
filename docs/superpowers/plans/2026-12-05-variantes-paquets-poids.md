# Variantes, paquets et vente au poids — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** À la caisse, un appui sur une tuile permet de choisir un format (variante), l'unité ou un paquet, ou de saisir un poids ; le stock, le ticket et les annulations restent justes.

**Architecture:** Chaque format est un `Product` relié par `groupName`. Les paquets sont une liste `packs` sur le produit ; une ligne de panier/vente porte `stockUnits` (unités de stock retirées par quantité vendue). Les produits au poids (`unit: 'kg'`) ont leur stock en grammes. Les nouveaux champs sont facultatifs et lus via `src/domain/units.ts` (valeurs par défaut), donc aucune migration.

**Tech Stack:** React 18, TypeScript, Vite 6, Vitest + Testing Library, lucide-react. Node : préfixer chaque commande par `export PATH=/Users/macbookm2pro/.local/node/bin:$PATH && cd /Users/macbookm2pro/Documents/superette && `.

**Spec:** `docs/superpowers/specs/2026-12-05-variantes-paquets-poids-design.md` (s'appuie sur `docs/superpowers/specs/2026-12-05-superette-caisse-design.md`).

## Global Constraints

- Argent en FCFA **entiers** ; montants au poids = `Math.round(prixKg × grammes / 1000)`.
- Stock = somme des mouvements ; mouvements de vente `-(qty × stockUnits)`, annulation l'opposé.
- Écritures uniquement via `src/data/actions.ts`, un seul `store.update` par action ; enregistrements en ajout seul (sauf `voided`).
- Produits au poids : stock, seuil, quantités d'achat et d'inventaire stockés en **grammes entiers**, affichés en kg (`formatKg`), saisis en kg avec virgule et au plus 3 décimales (`parseKg`).
- Interface en français ; libellés exacts de cette spec (« Choisir le format », « À l'unité ou en paquet ? », « Poids (kg) », « Ajouter », « Ajouter un format », « Ajouter un paquet », « Vendu au poids (prix au kg) »).
- Nouveaux champs **facultatifs** dans les types ; toujours lus via `unitOf`, `isWeighed`, `packsOf`, `stockUnitsOf`.
- Tests : `npx vitest run` ; types : `npx tsc -b` ; build : `npm run build` — tout vert à chaque tâche (153 tests au départ).
- Commits : messages conventionnels en français, trailer `Co-Authored-By:` au nom du modèle qui écrit le commit.

## Review Focus

1. Un panier en attente ou une vente enregistrés **avant** cette évolution (lignes sans `stockUnits`) : reprise, annulation et rapports doivent compter 1 unité par quantité.
2. Un code-barres de paquet identique au code d'un produit (ou d'un autre paquet) : refusé à l'enregistrement de la fiche, avec le nom du propriétaire.
3. Poids saisi « 0 », « , », « 1,2345 » ou vide : bouton « Ajouter » désactivé, aucune ligne à 0 F.
4. Changer « Vendu au poids » sur un produit qui a déjà des mouvements : refusé avec un message (sinon le stock en unités serait relu en grammes).
5. Un groupe dont un seul format est actif ou visible : afficher une tuile produit normale, pas un choix à une seule option.

---

### Task 1: Domaine — unités, panier, vente

**Files:**
- Modify: `src/domain/types.ts`
- Create: `src/domain/units.ts`, `src/domain/units.test.ts`
- Modify: `src/domain/cart.ts`, `src/domain/cart.test.ts`, `src/domain/sale.ts`, `src/domain/sale.test.ts`

**Interfaces:**
- Produces: `Pack`, `ProductUnit`; `Product.groupName? / variantLabel? / unit? / packs?`; `CartLine.stockUnits? / weighed?`; `SaleLine.stockUnits?`; `unitOf`, `isWeighed`, `packsOf`, `stockUnitsOf`, `formatKg`, `kgInput`, `parseKg`, `weighedPrice`, `formatStock`; `addPack`, `addWeight`, `replaceWeight`.

- [ ] **Step 1: Types** — dans `src/domain/types.ts` ajouter :

```ts
export type ProductUnit = 'piece' | 'kg';

export interface Pack {
  id: Id;
  label: string;
  size: number;
  price: number;
  barcode: string | null;
}
```

et dans `Product` (après `barcodes`) :

```ts
  /** Nom commun des formats d'un même produit (ex. « Eau AWA ») ; absent/null = pas de variantes. */
  groupName?: string | null;
  /** Libellé du format (ex. « 1,5 L »). */
  variantLabel?: string | null;
  /** 'kg' = vendu au poids : prix par kg, stock en grammes. Défaut 'piece'. */
  unit?: ProductUnit;
  /** Ventes en paquet ; le stock reste en unités. */
  packs?: Pack[];
```

dans `CartLine` :

```ts
  /** Unités de stock retirées par quantité (1, taille du paquet, ou grammes). Défaut 1. */
  stockUnits?: number;
  /** Ligne pesée (quantité non modifiable, on ressaisit le poids). */
  weighed?: boolean;
```

dans `SaleLine` : `stockUnits?: number;` (même commentaire).

- [ ] **Step 2: Test units** — `src/domain/units.test.ts` :

```ts
import { formatKg, formatStock, isWeighed, kgInput, packsOf, parseKg, stockUnitsOf, unitOf, weighedPrice } from './units';

const pack = { id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: null };

test('valeurs par défaut des champs facultatifs', () => {
  expect(unitOf({})).toBe('piece');
  expect(isWeighed({ unit: 'kg' })).toBe(true);
  expect(packsOf({})).toEqual([]);
  expect(packsOf({ packs: [pack] })).toEqual([pack]);
  expect(packsOf({ unit: 'kg', packs: [pack] })).toEqual([]);
  expect(stockUnitsOf({})).toBe(1);
  expect(stockUnitsOf({ stockUnits: 750 })).toBe(750);
});

test('formatKg / kgInput', () => {
  expect(formatKg(750)).toBe('0,75 kg');
  expect(formatKg(1500)).toBe('1,5 kg');
  expect(formatKg(1000)).toBe('1 kg');
  expect(formatKg(1234)).toBe('1,234 kg');
  expect(kgInput(750)).toBe('0,75');
  expect(kgInput(2000)).toBe('2');
});

test('parseKg', () => {
  expect(parseKg('0,750')).toBe(750);
  expect(parseKg('1.5')).toBe(1500);
  expect(parseKg('2')).toBe(2000);
  expect(parseKg('0,')).toBe(0);
  expect(parseKg('')).toBeNull();
  expect(parseKg(',')).toBeNull();
  expect(parseKg('1,2345')).toBeNull();
  expect(parseKg('abc')).toBeNull();
});

test('weighedPrice arrondit au franc', () => {
  expect(weighedPrice(600, 750)).toBe(450);
  expect(weighedPrice(650, 333)).toBe(216); // 216,45
  expect(weighedPrice(750, 1)).toBe(1); // 0,75
});

test('formatStock', () => {
  expect(formatStock({ unit: 'kg' }, 2500)).toBe('2,5 kg');
  expect(formatStock({}, 12)).toBe('12');
});
```

- [ ] **Step 3:** `npx vitest run src/domain/units.test.ts` → FAIL (module introuvable).

- [ ] **Step 4: Implémentation** — `src/domain/units.ts` :

```ts
import type { Pack, Product, ProductUnit } from './types';

export const GRAMS_PER_KG = 1000;

export const unitOf = (p: Pick<Product, 'unit'>): ProductUnit => p.unit ?? 'piece';
export const isWeighed = (p: Pick<Product, 'unit'>): boolean => unitOf(p) === 'kg';
export const packsOf = (p: Pick<Product, 'unit' | 'packs'>): Pack[] => (isWeighed(p) ? [] : p.packs ?? []);
export const stockUnitsOf = (l: { stockUnits?: number }): number => l.stockUnits ?? 1;

/** 750 → « 0,75 » (sans unité). */
export function kgInput(grams: number): string {
  return (grams / GRAMS_PER_KG).toFixed(3).replace(/\.?0+$/, '').replace('.', ',');
}

/** 750 → « 0,75 kg ». */
export function formatKg(grams: number): string {
  return `${kgInput(grams)} kg`;
}

/** « 0,750 » → 750 g ; null si vide ou invalide (au plus 3 décimales). */
export function parseKg(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d{0,3})?$/.test(t)) return null;
  return Math.round(Number(t) * GRAMS_PER_KG);
}

export const weighedPrice = (perKg: number, grams: number): number => Math.round((perKg * grams) / GRAMS_PER_KG);

export const formatStock = (p: Pick<Product, 'unit'>, level: number): string =>
  isWeighed(p) ? formatKg(level) : String(level);
```

- [ ] **Step 5:** `npx vitest run src/domain/units.test.ts` → PASS.

- [ ] **Step 6: Test panier** — ajouter à `src/domain/cart.test.ts` :

```ts
import { addPack, addWeight, replaceWeight } from './cart';

const coca = { id: 'coca', name: 'Coca-Cola 33 cl', salePrice: 400, costPrice: 300, unit: 'piece' as const, packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }] };
const oignons = { id: 'oig', name: 'Oignons', salePrice: 600, costPrice: 450, unit: 'kg' as const };

test('addPack : prix du paquet, coût = coût unitaire × taille, fusion par taille', () => {
  let c = addPack(emptyCart, coca, coca.packs[0]);
  c = addPack(c, coca, coca.packs[0]);
  c = addProduct(c, coca);
  expect(c.lines).toEqual([
    { productId: 'coca', label: 'Coca-Cola 33 cl (Pack de 6)', unitPrice: 2200, unitCost: 1800, qty: 2, stockUnits: 6 },
    { productId: 'coca', label: 'Coca-Cola 33 cl', unitPrice: 400, unitCost: 300, qty: 1, stockUnits: 1 },
  ]);
});

test('addProduct ne fusionne pas avec une ligne paquet', () => {
  let c = addProduct(emptyCart, coca);
  c = addPack(c, coca, coca.packs[0]);
  c = addProduct(c, coca);
  expect(c.lines.map((l) => [l.qty, l.stockUnits])).toEqual([[2, 1], [1, 6]]);
});

test('addWeight : une ligne par pesée, montant arrondi, grammes en stockUnits', () => {
  let c = addWeight(emptyCart, oignons, 750);
  c = addWeight(c, oignons, 333);
  expect(c.lines[0]).toEqual({ productId: 'oig', label: 'Oignons — 0,75 kg', unitPrice: 450, unitCost: 338, qty: 1, stockUnits: 750, weighed: true });
  expect(c.lines[1].unitPrice).toBe(200); // 199,8
  expect(addWeight(emptyCart, oignons, 0)).toEqual(emptyCart);
  expect(addWeight(emptyCart, oignons, 1.5)).toEqual(emptyCart);
});

test('replaceWeight remplace la pesée de la ligne', () => {
  const c = replaceWeight(addWeight(emptyCart, oignons, 750), 0, oignons, 1000);
  expect(c.lines).toHaveLength(1);
  expect(c.lines[0]).toMatchObject({ label: 'Oignons — 1 kg', unitPrice: 600, stockUnits: 1000 });
});

test('addProduct ignore un produit au poids', () => {
  expect(addProduct(emptyCart, oignons)).toEqual(emptyCart);
});
```

Les tests existants de `addProduct` qui comparent des lignes avec `toEqual` doivent être mis à jour pour inclure `stockUnits: 1` (les nouvelles lignes l'écrivent toujours).

- [ ] **Step 7:** `npx vitest run src/domain/cart.test.ts` → FAIL.

- [ ] **Step 8: Implémentation panier** — dans `src/domain/cart.ts`, remplacer `addProduct` et ajouter :

```ts
import { formatKg, isWeighed, stockUnitsOf, weighedPrice } from './units';
import type { Cart, CartLine, Pack, Product } from './types';

type Sellable = Pick<Product, 'id' | 'name' | 'salePrice' | 'costPrice' | 'unit'>;

function addMerged(cart: Cart, line: CartLine): Cart {
  const index = cart.lines.findIndex(
    (l) => !l.weighed && l.productId === line.productId && stockUnitsOf(l) === stockUnitsOf(line),
  );
  if (index >= 0) return setQty(cart, index, cart.lines[index].qty + 1);
  return { lines: [...cart.lines, line] };
}

export function addProduct(cart: Cart, p: Sellable): Cart {
  if (isWeighed(p)) return cart;
  return addMerged(cart, { productId: p.id, label: p.name, unitPrice: p.salePrice, unitCost: p.costPrice, qty: 1, stockUnits: 1 });
}

export function addPack(cart: Cart, p: Sellable, pack: Pack): Cart {
  return addMerged(cart, {
    productId: p.id,
    label: `${p.name} (${pack.label})`,
    unitPrice: pack.price,
    unitCost: p.costPrice * pack.size,
    qty: 1,
    stockUnits: pack.size,
  });
}

function weightLine(p: Sellable, grams: number): CartLine {
  return {
    productId: p.id,
    label: `${p.name} — ${formatKg(grams)}`,
    unitPrice: weighedPrice(p.salePrice, grams),
    unitCost: weighedPrice(p.costPrice, grams),
    qty: 1,
    stockUnits: grams,
    weighed: true,
  };
}

const validGrams = (g: number) => Number.isInteger(g) && g > 0;

export function addWeight(cart: Cart, p: Sellable, grams: number): Cart {
  if (!validGrams(grams)) return cart;
  return { lines: [...cart.lines, weightLine(p, grams)] };
}

export function replaceWeight(cart: Cart, index: number, p: Sellable, grams: number): Cart {
  if (!validGrams(grams) || index < 0 || index >= cart.lines.length) return cart;
  return { lines: cart.lines.map((l, i) => (i === index ? weightLine(p, grams) : l)) };
}
```

`setQty` doit ignorer une ligne pesée (`if (cart.lines[index]?.weighed) return cart;` avant la modification, sauf `qty <= 0` qui retire la ligne).

- [ ] **Step 9:** `npx vitest run src/domain/cart.test.ts` → PASS.

- [ ] **Step 10: Test vente** — ajouter à `src/domain/sale.test.ts` (adapter le constructeur d'entrée existant du fichier) :

```ts
test('mouvements en unités de stock : paquet et pesée, annulation symétrique', () => {
  const cart = {
    lines: [
      { productId: 'coca', label: 'Coca-Cola 33 cl (Pack de 6)', unitPrice: 2200, unitCost: 1800, qty: 2, stockUnits: 6 },
      { productId: 'oig', label: 'Oignons — 0,75 kg', unitPrice: 450, unitCost: 338, qty: 1, stockUnits: 750, weighed: true },
      { productId: 'riz', label: 'Riz', unitPrice: 900, unitCost: 700, qty: 1 }, // ancienne ligne sans stockUnits
    ],
  };
  const r = buildSale({ cart, payments: [{ method: 'cash', amount: 6250, received: 6250, reference: null }], employeeId: 'e', sessionId: 's', ticketNumber: 'C1-000001', now: 'n', newId: seqId() });
  expect(r.lines.map((l) => l.stockUnits)).toEqual([6, 750, 1]);
  expect(r.movements.map((m) => [m.productId, m.qty])).toEqual([['coca', -12], ['oig', -750], ['riz', -1]]);
  const v = buildVoid({ sale: r.sale, lines: r.lines, reason: 'Erreur', employeeId: 'e', now: 'n2', newId: seqId() });
  expect(v.movements.map((m) => [m.productId, m.qty])).toEqual([['coca', 12], ['oig', 750], ['riz', 1]]);
});
```

(`seqId` = l'aide déjà utilisée dans le fichier pour générer des ids ; si absente, `const seqId = () => { let n = 0; return () => \`id-${++n}\`; };`. Vérifier que `PaymentDraft` a bien la forme utilisée ; sinon reprendre celle des tests existants.)

- [ ] **Step 11:** FAIL attendu, puis dans `src/domain/sale.ts` : lignes `stockUnits: stockUnitsOf(l)` ; mouvement de vente `qty: -(l.qty * stockUnitsOf(l))` ; dans `buildVoid` `qty: l.qty * stockUnitsOf(l)`. Importer `stockUnitsOf` depuis `./units`.

- [ ] **Step 12:** `npx vitest run && npx tsc -b` → tout vert.

- [ ] **Step 13: Commit** — `git add src/domain && git commit -m "feat(domaine): paquets, pesées et unités de stock sur les lignes de vente"`.

---

### Task 2: Domaine — fiche produit, recherche, tuiles, achats, rapports

**Files:**
- Modify: `src/domain/product.ts`, `src/domain/product.test.ts`, `src/domain/search.ts`, `src/domain/search.test.ts`, `src/domain/purchase.ts`, `src/domain/purchase.test.ts`, `src/domain/reports.ts`, `src/domain/reports.test.ts`
- Create: `src/domain/tiles.ts`, `src/domain/tiles.test.ts`

**Interfaces:**
- Consumes: Task 1 (`Pack`, `unitOf`, `packsOf`, `stockUnitsOf`).
- Produces: `ProductDraft.groupName: string`, `variantLabel: string`, `unit: ProductUnit`, `packs: Pack[]`; `ProductErrors` clés `variantLabel | packs | unit`; `findCode(products, code): { product: Product; pack: Pack | null } | null`; `buildTiles(visible, pool): Tile[]`; `PurchaseLineDraft.scale?: number`; `purchaseLineTotal(l)`; `TopProduct.qty` en unités de stock.

- [ ] **Step 1: Tests fiche produit** — ajouter à `src/domain/product.test.ts` :

```ts
const draft = (over: Partial<ProductDraft> = {}): ProductDraft => ({ ...emptyProductDraft('cat'), name: 'Coca', salePrice: 400, ...over });
const p6 = { id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: null };

test('paquets : libellé, taille ≥ 2 et prix > 0 obligatoires', () => {
  expect(validateProduct(draft({ packs: [p6] }), [], null)).toEqual({});
  expect(validateProduct(draft({ packs: [{ ...p6, label: ' ' }] }), [], null).packs).toBe('Paquet : libellé obligatoire');
  expect(validateProduct(draft({ packs: [{ ...p6, size: 1 }] }), [], null).packs).toBe('Paquet : au moins 2 unités');
  expect(validateProduct(draft({ packs: [{ ...p6, price: 0 }] }), [], null).packs).toBe('Paquet : prix invalide');
});

test('codes-barres uniques entre produits et paquets', () => {
  const others = [{ id: 'x', name: 'Sprite', barcodes: ['111'], packs: [{ ...p6, barcode: '222' }] }];
  expect(validateProduct(draft({ barcodes: ['222'] }), others, null).barcodes).toBe('Code 222 déjà utilisé par Sprite');
  expect(validateProduct(draft({ packs: [{ ...p6, barcode: '111' }] }), others, null).packs).toBe('Code 111 déjà utilisé par Sprite');
  expect(validateProduct(draft({ barcodes: ['333'], packs: [{ ...p6, barcode: '333' }] }), [], null).packs).toBe('Code 333 déjà utilisé par ce produit');
});

test('format obligatoire quand un groupe est saisi', () => {
  expect(validateProduct(draft({ groupName: 'Eau AWA', variantLabel: '' }), [], null).variantLabel).toBe('Format obligatoire');
});

test('draftFromProduct lit les valeurs par défaut', () => {
  const d = draftFromProduct({ id: 'a', name: 'A', categoryId: 'c', salePrice: 1, costPrice: 0, alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: [], createdAt: '', updatedAt: '' });
  expect(d).toMatchObject({ groupName: '', variantLabel: '', unit: 'piece', packs: [] });
});
```

- [ ] **Step 2:** FAIL attendu. **Implémentation** `src/domain/product.ts` :
  - `ProductDraft` + `groupName: string; variantLabel: string; unit: ProductUnit; packs: Pack[]` ; `emptyProductDraft` → `groupName: '', variantLabel: '', unit: 'piece', packs: []` ; `draftFromProduct` → `groupName: p.groupName ?? '', variantLabel: p.variantLabel ?? '', unit: unitOf(p), packs: (p.packs ?? []).map((k) => ({ ...k }))`.
  - `ProductErrors` : ajouter `'variantLabel' | 'packs' | 'unit'`.
  - `validateProduct(d, others: Pick<Product, 'id' | 'name' | 'barcodes' | 'packs'>[], selfId)` :

```ts
  if (d.groupName.trim() && !d.variantLabel.trim()) e.variantLabel = 'Format obligatoire';
  const owners = others
    .filter((o) => o.id !== selfId)
    .flatMap((o) => [...o.barcodes, ...(o.packs ?? []).map((k) => k.barcode).filter((b): b is string => !!b)].map((code) => ({ code, name: o.name })));
  const ownerOf = (code: string) => owners.find((x) => x.code === code);
  for (const code of cleanBarcodes(d.barcodes)) {
    const owner = ownerOf(code);
    if (owner) { e.barcodes = `Code ${code} déjà utilisé par ${owner.name}`; break; }
  }
  const own = new Set(cleanBarcodes(d.barcodes));
  for (const k of d.unit === 'kg' ? [] : d.packs) {
    if (!k.label.trim()) { e.packs = 'Paquet : libellé obligatoire'; break; }
    if (!Number.isInteger(k.size) || k.size < 2) { e.packs = 'Paquet : au moins 2 unités'; break; }
    if (!Number.isInteger(k.price) || k.price <= 0) { e.packs = 'Paquet : prix invalide'; break; }
    const code = k.barcode?.trim();
    if (code) {
      const owner = ownerOf(code);
      if (owner) { e.packs = `Code ${code} déjà utilisé par ${owner.name}`; break; }
      if (own.has(code)) { e.packs = `Code ${code} déjà utilisé par ce produit`; break; }
      own.add(code);
    }
  }
```

  - Ajouter `export function productFromDraft(d: ProductDraft)` qui renvoie les champs à enregistrer : `groupName: d.groupName.trim() || null`, `variantLabel: d.groupName.trim() ? d.variantLabel.trim() : null`, `unit: d.unit`, `packs: d.unit === 'kg' ? [] : d.packs.map((k) => ({ ...k, label: k.label.trim(), barcode: k.barcode?.trim() || null }))`, plus les champs existants.

- [ ] **Step 3: Tests recherche et tuiles** — `src/domain/search.test.ts` ajouter :

```ts
test('findCode : produit ou paquet', () => {
  const ps = [mk({ id: 'coca', barcodes: ['111'], packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }] })];
  expect(findCode(ps, '111')).toEqual({ product: ps[0], pack: null });
  expect(findCode(ps, '666')?.pack?.id).toBe('p6');
  expect(findCode(ps, '999')).toBeNull();
});

test('la recherche trouve un format par groupe ou libellé de format', () => {
  const p = mk({ name: 'Eau AWA 1,5 L', groupName: 'Eau AWA', variantLabel: '1,5 L' });
  expect(matchesProduct(p, 'awa')).toBe(true);
  expect(matchesProduct(p, '1,5')).toBe(true);
});
```

(`mk` = constructeur de produit du fichier de test ; s'il n'existe pas, en écrire un qui part d'un `Product` complet et applique `over`.)

`src/domain/tiles.test.ts` :

```ts
import { buildTiles } from './tiles';
import type { Product } from './types';

const base = { categoryId: 'c', costPrice: 0, alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: [], createdAt: '', updatedAt: '' };
const p = (id: string, salePrice: number, groupName: string | null = null, favorite = false): Product => ({ ...base, id, name: id, salePrice, groupName, variantLabel: groupName ? id : null, favorite });

test('regroupe par groupName, formats triés par prix, groupe à un seul format = tuile produit', () => {
  const a15 = p('awa15', 400, 'Eau AWA'), a30 = p('awa30', 150, 'Eau AWA', true), coca = p('coca', 400), solo = p('solo', 100, 'Seul');
  const pool = [a15, coca, a30, solo];
  const tiles = buildTiles([a15, coca, a30, solo], pool);
  expect(tiles.map((t) => (t.kind === 'group' ? `G:${t.name}:${t.products.map((x) => x.id).join(',')}` : t.product.id))).toEqual(['G:Eau AWA:awa30,awa15', 'coca', 'solo']);
});

test('un format favori fait apparaître tout son groupe', () => {
  const a15 = p('awa15', 400, 'Eau AWA'), a30 = p('awa30', 150, 'Eau AWA', true);
  const tiles = buildTiles([a30], [a15, a30]);
  expect(tiles).toHaveLength(1);
  expect(tiles[0].kind === 'group' && tiles[0].products.map((x) => x.id)).toEqual(['awa30', 'awa15']);
});
```

- [ ] **Step 4:** FAIL attendu. **Implémentation** :

`src/domain/search.ts` :

```ts
export function matchesProduct(p: Pick<Product, 'name' | 'barcodes' | 'groupName' | 'variantLabel' | 'packs'>, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  const codes = [...p.barcodes, ...(p.packs ?? []).map((k) => k.barcode ?? '')];
  if (codes.some((b) => b !== '' && b.startsWith(q))) return true;
  const hay = normalize([p.name, p.groupName ?? '', p.variantLabel ?? ''].join(' '));
  return q.split(/\s+/).every((word) => hay.includes(word));
}

export function findCode(products: Product[], code: string): { product: Product; pack: Pack | null } | null {
  const c = code.trim();
  if (!c) return null;
  for (const product of products) {
    if (!product.active) continue;
    if (product.barcodes.includes(c)) return { product, pack: null };
    const pack = packsOf(product).find((k) => k.barcode === c);
    if (pack) return { product, pack };
  }
  return null;
}
```

`src/domain/tiles.ts` :

```ts
import { normalize } from './search';
import type { Product } from './types';

export type Tile = { kind: 'product'; product: Product } | { kind: 'group'; name: string; products: Product[] };

const keyOf = (p: Product) => (p.groupName?.trim() ? normalize(p.groupName) : null);

/** `visible` = produits filtrés (onglet/recherche) ; `pool` = produits actifs, pour compléter un groupe. */
export function buildTiles(visible: Product[], pool: Product[]): Tile[] {
  const tiles: Tile[] = [];
  const seen = new Set<string>();
  for (const p of visible) {
    const key = keyOf(p);
    if (!key) { tiles.push({ kind: 'product', product: p }); continue; }
    if (seen.has(key)) continue;
    seen.add(key);
    const members = pool.filter((x) => keyOf(x) === key).sort((a, b) => a.salePrice - b.salePrice || a.name.localeCompare(b.name, 'fr'));
    if (members.length <= 1) tiles.push({ kind: 'product', product: p });
    else tiles.push({ kind: 'group', name: p.groupName!.trim(), products: members });
  }
  return tiles;
}
```

- [ ] **Step 5: Tests achats et rapports** — `src/domain/purchase.test.ts` :

```ts
test('ligne au poids : quantité en grammes, prix au kg, total arrondi', () => {
  const l = { productId: 'oig', qty: 25_000, unitCost: 450, scale: 1000 };
  expect(purchaseLineTotal(l)).toBe(11_250);
  expect(purchaseTotal([l, { productId: 'coca', qty: 24, unitCost: 300 }])).toBe(11_250 + 7_200);
});
```

`src/domain/reports.test.ts` : une vente avec une ligne `qty: 2, stockUnits: 6` et une ligne sans `stockUnits` du même produit `qty: 1` → `topProducts(...)[0].qty === 13`.

- [ ] **Step 6:** FAIL attendu. **Implémentation** :
  - `purchase.ts` : `PurchaseLineDraft.scale?: number` ; `export const purchaseLineTotal = (l: PurchaseLineDraft) => Math.round((l.qty * l.unitCost) / (l.scale ?? 1));` ; `purchaseTotal` somme `purchaseLineTotal`.
  - `reports.ts` `topProducts` : `t.qty += l.qty * stockUnitsOf(l);` (le chiffre d'affaires reste `l.qty * l.unitPrice`) ; commentaire sur `TopProduct.qty` : « unités de stock (grammes pour un produit au poids) ».

- [ ] **Step 7:** `npx vitest run && npx tsc -b` → vert (adapter les appels existants à `validateProduct` si le typage `others` l'exige : `db.products` convient).

- [ ] **Step 8: Commit** — `feat(domaine): validation des paquets et formats, recherche par groupe, tuiles groupées, achats au poids`.

---

### Task 3: Données — actions et démo

**Files:**
- Modify: `src/data/actions.ts`, `src/data/actions.test.ts`, `src/demo/seed.ts`, `src/demo/productArt.ts`, `src/demo/seed.test.ts` (s'il existe ; sinon `src/demo/productArt.test.ts`)

**Interfaces:**
- Consumes: Tasks 1–2 (`productFromDraft`, `isWeighed`, `purchaseLineTotal`, `weighedPrice`).
- Produces: `saveProduct` enregistre les nouveaux champs et refuse le changement d'unité d'un produit à mouvements (`errors.unit`) ; `recordPurchase` applique `scale: 1000` aux produits au poids ; démo : Eau AWA (5 formats), packs Coca/Sprite/Bouillon, Oignons/Riz au détail/Sucre au détail au poids.

- [ ] **Step 1: Tests** — `src/data/actions.test.ts` :

```ts
test('saveProduct enregistre formats et paquets', () => {
  const store = createStore(makeTestDb());
  const r = saveProduct(store, { ...emptyProductDraft('cat-boissons'), name: 'Eau AWA 1,5 L', salePrice: 400, groupName: 'Eau AWA', variantLabel: '1,5 L', packs: [{ id: 'k1', label: 'Pack de 6', size: 6, price: 2200, barcode: ' 999 ' }] }, null);
  expect(r.ok && r.product).toMatchObject({ groupName: 'Eau AWA', variantLabel: '1,5 L', unit: 'piece', packs: [{ barcode: '999' }] });
});

test("changer l'unité d'un produit qui a des mouvements est refusé", () => {
  const store = createStore(makeTestDb());
  const coca = store.get().products.find((p) => p.id === 'coca')!;
  const r = saveProduct(store, { ...draftFromProduct(coca), unit: 'kg' }, 'coca');
  expect(r.ok).toBe(false);
  expect(!r.ok && r.errors.unit).toBe('Impossible de passer au poids : ce produit a déjà du stock ou des ventes');
});

test('achat au poids : stock en grammes, total au kg', () => {
  const store = createStore(makeTestDb());
  saveProduct(store, { ...emptyProductDraft('cat-epicerie'), name: 'Oignons', salePrice: 600, costPrice: 450, unit: 'kg' }, null);
  const oig = store.get().products.find((p) => p.name === 'Oignons')!;
  const r = recordPurchase(store, { supplierId: 'sup-1', date: '2026-12-05', lines: [{ productId: oig.id, qty: 25_000, unitCost: 450 }], employeeId: 'emp-gerante' });
  expect(r.purchase.total).toBe(11_250);
  expect(stockOf(stockLevels(store.get().movements), oig.id)).toBe(25_000);
});
```

(Le message inverse « Impossible de repasser à l'unité : ce produit a déjà du stock ou des ventes » s'applique de kg vers pièce.)

- [ ] **Step 2:** FAIL attendu. **Implémentation** `actions.ts` :
  - `saveProduct` : après validation, `if (existing && unitOf(existing) !== d.unit && db.movements.some((m) => m.productId === existing.id)) return { ok: false, errors: { unit: d.unit === 'kg' ? 'Impossible de passer au poids : ce produit a déjà du stock ou des ventes' : 'Impossible de repasser à l’unité : ce produit a déjà du stock ou des ventes' } };` puis construire le produit avec `productFromDraft(d)`.
  - `recordPurchase` : `const lines = i.lines.map((l) => { const p = store.get().products.find((x) => x.id === l.productId); return p && isWeighed(p) ? { ...l, scale: 1000 } : l; });` passé à `buildPurchase`.

- [ ] **Step 3: Démo** — dans `src/demo/seed.ts` :
  - Boissons : remplacer `['Eau minérale 0,5 L', 200], ['Eau minérale 1,5 L', 400]` par `['Eau AWA 30 cl', 150], ['Eau AWA 50 cl', 200], ['Eau AWA 1 L', 300], ['Eau AWA 1,5 L', 400], ['Eau AWA 15 L', 2000]`.
  - Épicerie : `['Bouillon cube (boîte)', 1000]` → `['Bouillon cube', 25]` ; `['Oignons 1 kg', 600]` → `['Oignons', 600]` ; ajouter `['Riz au détail', 650], ['Sucre au détail', 750]`.
  - Tables :

```ts
const VARIANTS: Record<string, [string, string]> = {
  'Eau AWA 30 cl': ['Eau AWA', '30 cl'], 'Eau AWA 50 cl': ['Eau AWA', '50 cl'], 'Eau AWA 1 L': ['Eau AWA', '1 L'],
  'Eau AWA 1,5 L': ['Eau AWA', '1,5 L'], 'Eau AWA 15 L': ['Eau AWA', '15 L'],
};
const PACKS: Record<string, { label: string; size: number; price: number }[]> = {
  'Coca-Cola 33 cl': [{ label: 'Pack de 6', size: 6, price: 2200 }],
  'Sprite 33 cl': [{ label: 'Pack de 6', size: 6, price: 2200 }],
  'Bouillon cube': [{ label: 'Boîte de 20', size: 20, price: 450 }],
};
const WEIGHED = new Set(['Oignons', 'Riz au détail', 'Sucre au détail']);
```

  - À la création des produits : `groupName`/`variantLabel` depuis `VARIANTS`, `unit: WEIGHED.has(name) ? 'kg' : 'piece'`, `packs` depuis `PACKS` avec `id: \`pack-${n}-${k}\``, `barcode: \`62${String(n).padStart(9, '0')}${k}\``, `alertThreshold: WEIGHED.has(name) ? 5000 : 5`, `favorite: ii < 2 || name === 'Eau AWA 1,5 L'`.
  - Produits au poids : stock initial `20_000 + Math.floor(rand() * 30) * 1000` g ; lignes d'achat `qty: 25_000`, total `+= Math.round(qty * unitCost / 1000)` ; lignes de vente : `grams = 250 * (1 + Math.floor(rand() * 6))`, ligne `{ qty: 1, stockUnits: grams, unitPrice: weighedPrice(prod.salePrice, grams), unitCost: weighedPrice(prod.costPrice, grams), label: \`${prod.name} — ${formatKg(grams)}\` }`, mouvement `-grams`, `sale.total += unitPrice` ; toutes les autres lignes de vente reçoivent `stockUnits: 1`. La correction « stock bas » vise `2000` g pour un produit au poids au lieu de `2`.
  - Une vente sur dix contenant Coca-Cola 33 cl ou Sprite 33 cl le vend en « Pack de 6 » (`qty: 1, stockUnits: 6, unitPrice: 2200, unitCost: costPrice * 6`, mouvement `-6`).
- [ ] **Step 4: Illustrations** — `src/demo/productArt.ts` : remplacer les clés « Eau minérale … », « Bouillon cube (boîte) », « Oignons 1 kg » par `'Eau AWA 30 cl'` (bottle, `#bae6fd`/`#0284c7`, « AWA »), `'Eau AWA 50 cl'` (bottle, idem), `'Eau AWA 1 L'` (bigBottle, idem), `'Eau AWA 1,5 L'` (bigBottle, idem), `'Eau AWA 15 L'` (jar, `#bae6fd`/`#0284c7`, « AWA 15L »), `'Bouillon cube'` (box, `#dc2626`/`#facc15`, « BOUILLON », ink `#991b1b`), `'Oignons'` (onion), `'Riz au détail'` (bag, `#f8fafc`/`#a16207`, « RIZ VRAC »), `'Sucre au détail'` (bag, `#f8fafc`/`#2563eb`, « SUCRE VRAC »). Le test existant « chaque produit de démonstration a une illustration » doit rester vert.
- [ ] **Step 5: Test démo** — ajouter (dans `src/demo/productArt.test.ts` ou un nouveau `src/demo/seed.test.ts`) :

```ts
test('démo : formats AWA, paquets et produits au poids cohérents', () => {
  const db = createDemoDb(new Date(2026, 11, 5));
  const awa = db.products.filter((p) => p.groupName === 'Eau AWA');
  expect(awa.map((p) => p.variantLabel)).toEqual(['30 cl', '50 cl', '1 L', '1,5 L', '15 L']);
  expect(db.products.find((p) => p.name === 'Coca-Cola 33 cl')!.packs).toHaveLength(1);
  const oig = db.products.find((p) => p.name === 'Oignons')!;
  expect(oig.unit).toBe('kg');
  const levels = stockLevels(db.movements);
  expect(stockOf(levels, oig.id) % 250).toBe(0); // grammes
  for (const s of db.sales.filter((x) => x.status === 'completed')) {
    const total = db.saleLines.filter((l) => l.saleId === s.id).reduce((n, l) => n + l.qty * l.unitPrice, 0);
    expect(total).toBe(s.total);
  }
});
```

- [ ] **Step 6:** `npx vitest run && npx tsc -b` → vert.
- [ ] **Step 7: Commit** — `feat(données): enregistrement des formats, paquets et produits au poids ; démo Eau AWA, packs et vrac`.

---

### Task 4: Caisse — tuiles groupées, choix du format, unité/paquet, pesée

**Files:**
- Modify: `src/ui/Numpad.tsx`, `src/ui/Numpad.test.tsx`, `src/features/pos/ProductGrid.tsx`, `src/features/pos/PosScreen.tsx`, `src/features/pos/CartPanel.tsx`, `src/features/pos/pos.css`, `src/features/pos/pos.test.tsx`
- Create: `src/features/pos/ChoiceDialog.tsx`, `src/features/pos/WeightDialog.tsx`

**Interfaces:**
- Consumes: `buildTiles`, `Tile`, `findCode`, `addPack`, `addWeight`, `replaceWeight`, `isWeighed`, `packsOf`, `parseKg`, `kgInput`, `formatKg`, `weighedPrice`, `stockOf`, `needsRestock`, `formatStock`.
- Produces: `Numpad` prop `decimal?: boolean` (touche « , » à la place de « 00 ») ; `pressKey(value, key, maxLength, keepZeros, decimal?)`.

- [ ] **Step 1: Numpad décimal (test)** — `src/ui/Numpad.test.tsx` :

```ts
test('mode décimal : virgule unique, 3 décimales max, « , » seul devient « 0, »', () => {
  expect(pressKey('', ',', 9, false, true)).toBe('0,');
  expect(pressKey('0,', ',', 9, false, true)).toBe('0,');
  expect(pressKey('0,75', '0', 9, false, true)).toBe('0,750');
  expect(pressKey('0,750', '1', 9, false, true)).toBe('0,750');
  expect(pressKey('0', '7', 9, false, true)).toBe('7');
});
```

Implémentation : `pressKey(..., decimal = false)` — si `key === ','` : `value.includes(',') ? value : (value === '' ? '0,' : value + ',')` ; si `decimal` et la partie après la virgule a déjà 3 chiffres, ignorer les chiffres ; la suppression des zéros de tête ne s'applique pas à « 0, ». `Numpad` : `const KEYS_DEC = ['1','2','3','4','5','6','7','8','9',',','0','del']`, `aria-label` « Virgule » pour « , ».

- [ ] **Step 2: Tests caisse (écrire d'abord)** — dans `src/features/pos/pos.test.tsx`, une base de test enrichie :

```ts
function dbWithVariants() {
  const db = makeTestDb();
  const t = '2026-12-01T08:00:00.000Z';
  const base = { categoryId: 'cat-boissons', costPrice: 100, alertThreshold: 5, favorite: true, photo: null, active: true, createdAt: t, updatedAt: t };
  db.products.push(
    { ...base, id: 'awa05', name: 'Eau AWA 50 cl', salePrice: 200, barcodes: ['501'], groupName: 'Eau AWA', variantLabel: '50 cl' },
    { ...base, id: 'awa15', name: 'Eau AWA 1,5 L', salePrice: 400, barcodes: ['515'], groupName: 'Eau AWA', variantLabel: '1,5 L' },
    { ...base, id: 'oig', name: 'Oignons', categoryId: 'cat-epicerie', salePrice: 600, costPrice: 450, barcodes: ['700'], unit: 'kg', alertThreshold: 5000 },
  );
  db.products[0] = { ...db.products[0], packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }] }; // coca
  const s = createStore(db);
  openCashSession(s, { employeeId: 'emp-caissier', openingFloat: 10000 });
  return s.get();
}

test('une tuile par groupe ; choisir le format ajoute ce format', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  expect(within(products()).queryByRole('button', { name: /Eau AWA 50 cl/ })).toBeNull();
  await user.click(within(products()).getByRole('button', { name: /Eau AWA.*2 formats/ }));
  const d = screen.getByRole('dialog', { name: 'Choisir le format' });
  await user.click(within(d).getByRole('button', { name: /1,5 L/ }));
  expect(within(cart()).getByRole('button', { name: /Eau AWA 1,5 L/ })).toBeInTheDocument();
});

test('unité ou paquet ; le scan du code paquet ajoute le paquet', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  await user.click(within(products()).getByRole('button', { name: /Coca-Cola 33 cl/ }));
  const d = screen.getByRole('dialog', { name: 'À l’unité ou en paquet ?' });
  await user.click(within(d).getByRole('button', { name: /Pack de 6/ }));
  expect(within(cart()).getByRole('button', { name: /Coca-Cola 33 cl \(Pack de 6\)/ })).toBeInTheDocument();
  await user.type(screen.getByRole('searchbox', { name: 'Rechercher un produit' }), '666{Enter}');
  expect(within(cart()).getByText('2×')).toBeInTheDocument();
  expect(within(cart()).getByRole('button', { name: 'Encaisser 4 400 F' })).toBeEnabled();
});

test('pesée : 0,750 kg × 600 F = 450 F ; Ajouter désactivé à 0', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  await user.click(screen.getByRole('tab', { name: 'Épicerie' }));
  await user.click(within(products()).getByRole('button', { name: /Oignons/ }));
  const d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  expect(within(d).getByRole('button', { name: 'Ajouter' })).toBeDisabled();
  for (const k of ['0', 'Virgule', '7', '5']) await user.click(within(d).getByRole('button', { name: k }));
  expect(within(d).getByText('0,75 kg × 600 F/kg = 450 F')).toBeInTheDocument();
  await user.click(within(d).getByRole('button', { name: 'Ajouter' }));
  expect(within(cart()).getByRole('button', { name: /Oignons — 0,75 kg/ })).toBeInTheDocument();
  expect(within(cart()).getByRole('button', { name: 'Encaisser 450 F' })).toBeEnabled();
});

test('toucher une ligne pesée rouvre le poids', async () => {
  const { user } = await renderApp({ db: dbWithVariants(), as: 'cashier', path: '/caisse' });
  await user.type(screen.getByRole('searchbox', { name: 'Rechercher un produit' }), '700{Enter}');
  let d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  for (const k of ['1']) await user.click(within(d).getByRole('button', { name: k }));
  await user.click(within(d).getByRole('button', { name: 'Ajouter' }));
  await user.click(within(cart()).getByRole('button', { name: /Oignons — 1 kg/ }));
  d = screen.getByRole('dialog', { name: 'Poids (kg)' });
  await user.click(within(d).getByRole('button', { name: 'Effacer' }));
  await user.click(within(d).getByRole('button', { name: '2' }));
  await user.click(within(d).getByRole('button', { name: 'Valider' }));
  expect(within(cart()).getByRole('button', { name: /Oignons — 2 kg/ })).toBeInTheDocument();
  expect(within(cart()).queryByRole('button', { name: /Oignons — 1 kg/ })).toBeNull();
});
```

Mettre à jour le test existant « toucher une tuile ajoute au panier » si le Coca de `makeTestDb` n'a pas de paquets (il n'en a pas : inchangé).

- [ ] **Step 3:** `npx vitest run src/features/pos` → FAIL.

- [ ] **Step 4: `ChoiceDialog.tsx`** :

```tsx
import { Modal } from '../../ui/Modal';

export interface Choice { key: string; title: string; detail: string; price: string; warn?: boolean; onSelect(): void }

export function ChoiceDialog({ title, choices, onClose }: { title: string; choices: Choice[]; onClose(): void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="choice-list">
        {choices.map((c) => (
          <button key={c.key} type="button" className="choice" onMouseDown={(e) => e.preventDefault()} onClick={c.onSelect}>
            <span className="list-row-main">
              <span className="list-row-title">{c.title}</span>
              <span className={c.warn ? 'list-row-sub field-error' : 'list-row-sub'}>{c.detail}</span>
            </span>
            <span className="money">{c.price}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
```

- [ ] **Step 5: `WeightDialog.tsx`** :

```tsx
import { useState } from 'react';
import { formatMoney } from '../../domain/money';
import type { Product } from '../../domain/types';
import { formatKg, kgInput, parseKg, weighedPrice } from '../../domain/units';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';

interface Props { product: Product; symbol: string; initialGrams?: number; onSave(grams: number): void; onRemove?(): void; onClose(): void }

export function WeightDialog({ product, symbol, initialGrams, onSave, onRemove, onClose }: Props) {
  const [value, setValue] = useState(initialGrams ? kgInput(initialGrams) : '');
  const grams = parseKg(value);
  const valid = grams !== null && grams > 0;
  const money = (n: number) => formatMoney(n, symbol);
  return (
    <Modal
      title="Poids (kg)"
      onClose={onClose}
      footer={
        <>
          {onRemove && <Button variant="danger" size="lg" onClick={onRemove}>Retirer</Button>}
          <Button variant="primary" size="lg" block disabled={!valid} onClick={() => valid && onSave(grams)}>
            {onRemove ? 'Valider' : 'Ajouter'}
          </Button>
        </>
      }
    >
      <p className="muted">{product.name} · {money(product.salePrice)}/kg</p>
      <output className="amount-display" aria-label="Poids">{value || '0'} kg</output>
      <p className="weight-total">
        {valid ? `${formatKg(grams)} × ${money(product.salePrice)}/kg = ${money(weighedPrice(product.salePrice, grams))}` : 'Saisissez le poids'}
      </p>
      <Numpad value={value} onChange={setValue} decimal maxLength={7} />
    </Modal>
  );
}
```

- [ ] **Step 6: `ProductGrid.tsx`** — props `tiles: Tile[]`, `onPickProduct(p: Product)`, `onPickGroup(products: Product[])` à la place de `products` / `onPick`. Tuile groupe : bouton de classe `tile` (+ `tile-photo` si un format a une photo), nom = nom du groupe, prix `dès ${money(min)}`, sous-ligne `N formats`, badge « Stock bas » si un format `needsRestock`, `aria-label` `${name}, ${N} formats, dès ${money(min)}`. Tuile produit : inchangée, sauf prix `${money(salePrice)}/kg` pour un produit au poids et badge `Stock ${formatStock(p, level)}`. Garder `onMouseDown={(e) => e.preventDefault()}` sur toutes les tuiles.

- [ ] **Step 7: `PosScreen.tsx`** :
  - État `const [choice, setChoice] = useState<null | { kind: 'variant'; products: Product[] } | { kind: 'pack'; product: Product } | { kind: 'weight'; product: Product; index?: number }>(null);` et `scanActive.current = dialog === null && qtyIndex === null && done === null && choice === null;`.
  - `pick(p)` : `isWeighed(p) ? setChoice({ kind: 'weight', product: p }) : packsOf(p).length > 0 ? setChoice({ kind: 'pack', product: p }) : add(p)`.
  - `handleCode(code)` : `const hit = findCode(db.products, code); if (hit) { if (hit.pack) setCart((c) => addPack(c, hit.product, hit.pack!)); else if (isWeighed(hit.product)) setChoice({ kind: 'weight', product: hit.product }); else add(hit.product); return; }` puis le message « inconnu » existant. `onSearchKey` utilise `findCode` de la même façon (vider la recherche si trouvé).
  - Tuiles : `const pool = db.products.filter((p) => p.active); const tiles = buildTiles(visible, pool);`.
  - Clic sur une ligne : `onLineClick={(i) => { const l = cart.lines[i]; const p = l?.weighed ? db.products.find((x) => x.id === l.productId) : undefined; if (p) setChoice({ kind: 'weight', product: p, index: i }); else setQtyIndex(i); }}` (pour les deux `CartPanel`).
  - Rendu des choix :
    - variante → `ChoiceDialog` titre « Choisir le format », un choix par produit : titre `variantLabel ?? name`, détail `Stock ${formatStock(p, level)}` (`warn` si `needsRestock`), prix `money(salePrice)` (+ « /kg » si au poids) ; `onSelect` → `setChoice(null); pick(p)`.
    - paquet → `ChoiceDialog` titre « À l’unité ou en paquet ? » : « À l’unité » (détail `Stock ${level}`, prix `money(salePrice)`) puis un choix par paquet (titre `pack.label`, détail `${pack.size} unités`, prix `money(pack.price)`) ; sélection → `addProduct` ou `addPack`, puis `setChoice(null)`.
    - poids → `WeightDialog` ; `onSave(g)` → `index === undefined ? addWeight(c, product, g) : replaceWeight(c, index, product, g)` ; `onRemove` seulement si `index !== undefined` (→ `removeLine`).
- [ ] **Step 8: `CartPanel.tsx`** — sous-titre de ligne : `l.weighed ? 'Pesée' : (l.stockUnits ?? 1) > 1 ? \`${money(l.unitPrice)} le paquet\` : \`${money(l.unitPrice)} l’unité\``.
- [ ] **Step 9: CSS** (`pos.css`) : `.choice-list { display: flex; flex-direction: column; gap: 8px; }` `.choice { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 12px 16px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface); text-align: left; font-size: 16px; cursor: pointer; }` `.choice:active { background: var(--surface-2); }` `.weight-total { text-align: center; font-weight: 700; }` `.tile-sub { font-size: 12px; opacity: 0.85; }`.
- [ ] **Step 10:** `npx vitest run && npx tsc -b && npm run build` → vert.
- [ ] **Step 11: Commit** — `feat(caisse): choix du format, vente à l'unité ou en paquet, pesée au kg`.

---

### Task 5: Fiche produit — formats, paquets, vente au poids

**Files:**
- Modify: `src/features/products/ProductFormScreen.tsx`, `src/features/products/products.css`, `src/features/products/products.test.tsx`

**Interfaces:**
- Consumes: `ProductDraft` (Task 2), `saveProduct` (Task 3), `parseKg`, `kgInput`.
- Produces: route `/produits/nouveau?format=<idSource>` qui pré-remplit `groupName`, `categoryId`, `photo`, `favorite`, `unit`, `alertThreshold`, nom `${groupName} `.

- [ ] **Step 1: Tests** — `products.test.tsx` :

```ts
test('ajouter un format depuis une fiche du groupe', async () => {
  const db = makeTestDb();
  db.products[0] = { ...db.products[0], groupName: 'Coca-Cola', variantLabel: '33 cl' };
  const { user, store } = await renderApp({ db, as: 'manager', path: '/produits/coca' });
  await user.click(screen.getByRole('button', { name: 'Ajouter un format' }));
  expect(screen.getByLabelText('Nom du groupe')).toHaveValue('Coca-Cola');
  await user.clear(screen.getByLabelText('Nom'));
  await user.type(screen.getByLabelText('Nom'), 'Coca-Cola 1,5 L');
  await user.type(screen.getByLabelText('Format'), '1,5 L');
  await user.type(screen.getByLabelText('Prix de vente'), '1000');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(store.get().products.find((p) => p.name === 'Coca-Cola 1,5 L')).toMatchObject({ groupName: 'Coca-Cola', variantLabel: '1,5 L', categoryId: 'cat-boissons' });
});

test('ajouter un paquet', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/coca' });
  await user.click(screen.getByRole('button', { name: 'Ajouter un paquet' }));
  await user.type(screen.getByLabelText('Libellé du paquet 1'), 'Pack de 6');
  await user.type(screen.getByLabelText('Unités du paquet 1'), '6');
  await user.type(screen.getByLabelText('Prix du paquet 1'), '2200');
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(store.get().products.find((p) => p.id === 'coca')!.packs).toEqual([expect.objectContaining({ label: 'Pack de 6', size: 6, price: 2200, barcode: null })]);
});

test('vendu au poids : seuil en kg, refusé si le produit a déjà du stock', async () => {
  const { user, store } = await renderApp({ as: 'manager', path: '/produits/nouveau' });
  await user.type(screen.getByLabelText('Nom'), 'Oignons');
  await user.selectOptions(screen.getByLabelText('Catégorie'), 'cat-epicerie');
  await user.click(screen.getByLabelText('Vendu au poids (prix au kg)'));
  await user.type(screen.getByLabelText('Prix de vente (par kg)'), '600');
  await user.clear(screen.getByLabelText('Seuil d’alerte (kg)'));
  await user.type(screen.getByLabelText('Seuil d’alerte (kg)'), '2,5');
  expect(screen.queryByRole('button', { name: 'Ajouter un paquet' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect(store.get().products.find((p) => p.name === 'Oignons')).toMatchObject({ unit: 'kg', salePrice: 600, alertThreshold: 2500 });
});
```

ainsi qu'un test : sur `/produits/coca` (qui a un mouvement), cocher « Vendu au poids (prix au kg) » puis « Enregistrer » affiche `Impossible de passer au poids : ce produit a déjà du stock ou des ventes`.

(Vérifier dans `ui/Field.tsx` que `Field` relie bien `label` à son champ ; sinon, utiliser `aria-label` sur les nouveaux champs avec les mêmes textes.)

- [ ] **Step 2:** FAIL attendu. **Implémentation** dans `ProductFormScreen.tsx` :
  - Source de format : `const source = params.get('format') ? db.products.find((p) => p.id === params.get('format')) : undefined;` ; draft initial (nouveau produit) = `{ ...emptyProductDraft(source?.categoryId), groupName: source?.groupName ?? '', name: source?.groupName ? \`${source.groupName} \` : '', photo: source?.photo ?? null, favorite: source?.favorite ?? false, unit: unitOf(source ?? {}), alertThreshold: source?.alertThreshold ?? 5, barcodes: prefilledCode ? [prefilledCode] : [] }`.
  - `numbers.alertThreshold` : chaîne kg (`kgInput`) si `draft.unit === 'kg'`, entier sinon ; à l'enregistrement `alertThreshold: draft.unit === 'kg' ? parseKg(numbers.alertThreshold) ?? -1 : toInt(numbers.alertThreshold)` (−1 → erreur « Seuil invalide »). Basculer l'unité convertit la saisie (`5` ↔ `5`), sans calcul.
  - Libellés : « Prix de vente (par kg) », « Prix d’achat (par kg) », « Seuil d’alerte (kg) » quand `unit === 'kg'`.
  - Section **Formats** : `Field` « Nom du groupe » (indice « Ex. Eau AWA — laisser vide si un seul format ») et `Field` « Format » (`errors.variantLabel`, indice « Ex. 1,5 L ») ; si `existing?.groupName`, liste des autres formats du groupe (liens `/produits/:id`) et bouton **« Ajouter un format »** → `navigate(\`/produits/nouveau?format=${existing.id}\`)`.
  - Case **« Vendu au poids (prix au kg) »** (`errors.unit` affiché en `role="alert"` dessous).
  - Section **Paquets** (masquée si `unit === 'kg'`) : une ligne par paquet avec quatre champs `aria-label` « Libellé du paquet N », « Unités du paquet N », « Prix du paquet N », « Code-barres du paquet N » (facultatif) et un bouton « Retirer le paquet N » ; état local en chaînes, converti à l'enregistrement (`toInt`, code vide → `null`) ; bouton **« Ajouter un paquet »** (id `newId()` importé de `data/id`) ; `errors.packs` en `role="alert"`.
  - Après enregistrement d'un format créé depuis `?format=`, revenir à `/produits/${result.product.id}`.
- [ ] **Step 3:** `npx vitest run && npx tsc -b` → vert.
- [ ] **Step 4: Commit** — `feat(produits): formats (variantes), paquets et vente au poids dans la fiche produit`.

---

### Task 6: Stock, inventaire, achats, rapports et ventes en kg

**Files:**
- Modify: `src/features/stock/StockScreen.tsx`, `src/features/stock/AdjustDialog.tsx`, `src/features/stock/InventoryScreen.tsx`, `src/features/stock/stock.test.tsx`, `src/features/purchases/PurchaseFormScreen.tsx`, `src/features/purchases/purchases.test.tsx`, `src/features/reports/SalesReport.tsx`, `src/features/reports/reports.test.tsx`

**Interfaces:**
- Consumes: `isWeighed`, `formatStock`, `formatKg`, `parseKg`, `kgInput`, `Numpad decimal`, `purchaseLineTotal`.

- [ ] **Step 1: Tests** :
  - `stock.test.tsx` : avec un produit `oig` au poids et un mouvement `+2500` → la ligne affiche `aria-label="Stock de Oignons"` = « 2,5 kg » et « Seuil 5 kg » ; « Ajuster » → saisir `0`, `Virgule`, `5` en « Retirer » → mouvement `-500` ; inventaire : choisir Oignons, saisir `1`, `Virgule`, `2` → brouillon `1200`, la liste affiche « 1,2 kg ».
  - `purchases.test.tsx` : ajouter Oignons, quantité `2,5`, prix `450` → total affiché « 1 125 F » ; après validation, mouvement `+2500` et `purchase.total === 1125`.
  - `reports.test.tsx` : meilleures ventes avec une vente d'Oignons `stockUnits: 750` → la cellule quantité affiche « 0,75 kg ».
- [ ] **Step 2:** FAIL attendu. **Implémentation** :
  - `StockScreen` : niveau `formatStock(p, level)`, sous-ligne `Seuil ${formatStock(p, p.alertThreshold)}`.
  - `AdjustDialog` : si `isWeighed(product)` → `Numpad decimal`, quantité = `parseKg(value)` (valide si > 0), affichage `formatKg` pour « Stock actuel : … → … » ; sinon inchangé.
  - `InventoryScreen` : pour un produit au poids, le pavé est décimal et travaille sur une chaîne locale `typing` (réinitialisée au changement de produit, initialisée par `kgInput(counts[id])`) ; `setCount(id, String(parseKg(typing)))` quand la saisie est valide, `''` si vide ; les boutons −/+ ajoutent/retirent 100 g ; liste « Système : `formatStock` » et valeur comptée `formatStock`. `base` reste en grammes.
  - `PurchaseFormScreen` : pour une ligne au poids, quantité saisie en kg (`'1'` par défaut, `inputMode="decimal"`, `aria-label` `Quantité (kg) ${name}`), `qty = parseKg(l.qty) ?? NaN`, prix d'achat `/kg`, `scale: 1000` dans le brouillon, total de ligne `purchaseLineTotal` ; ajouter le même produit deux fois incrémente de 1 kg.
  - `SalesReport` : cellule quantité `formatStock(db.products.find((p) => p.id === t.key) ?? {}, t.qty)`.
- [ ] **Step 3:** `npx vitest run && npx tsc -b && npm run build` → vert.
- [ ] **Step 4: Commit** — `feat(stock): stock, inventaire, achats et rapports en kg pour les produits au poids`.

---

### Task 7: Vérification dans le navigateur (contrôleur)

- [ ] Vider `localStorage` (`superette-demo-v1`), recharger, se connecter en Moussa (0000), ouvrir la caisse.
- [ ] Tablette 1180×820 puis téléphone 375 : tuile « Eau AWA · 5 formats » → choix → panier ; Coca → « À l’unité ou en paquet ? » → Pack de 6 ; Épicerie → Oignons → 0,750 kg = 450 F ; toucher la ligne pesée → 1 kg ; encaisser ; Stock : Coca −6, Oignons −0,75 kg ; Ventes → annuler (PIN 1234) → stock restauré.
- [ ] Fiche « Eau AWA 1,5 L » (Aïcha 1234) : « Ajouter un format » → « Eau AWA 17 L » 2 200 F → visible dans le choix de format.
- [ ] Remettre la démo à zéro (Réglages → Réinitialiser les données) en fin de vérification.
