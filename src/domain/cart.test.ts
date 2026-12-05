import {
  addCustomLine,
  addPack,
  addProduct,
  addWeight,
  cartCount,
  cartTotal,
  emptyCart,
  removeLine,
  replaceWeight,
  setQty,
} from './cart';

const coca = {
  id: 'coca',
  name: 'Coca-Cola 33 cl',
  salePrice: 400,
  costPrice: 300,
  unit: 'piece' as const,
  packs: [{ id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: '666' }],
};
const riz = { id: 'riz', name: 'Riz 1 kg', salePrice: 900, costPrice: 700 };
const oignons = { id: 'oig', name: 'Oignons', salePrice: 600, costPrice: 450, unit: 'kg' as const };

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
  expect(c.lines[0]).toEqual({
    productId: null,
    label: 'Sachet glace',
    unitPrice: 250,
    unitCost: 0,
    qty: 1,
    stockUnits: 1,
  });
  expect(addCustomLine(emptyCart, 'x', 0)).toBe(emptyCart);
  expect(addCustomLine(emptyCart, 'x', 12.5)).toBe(emptyCart);
  expect(addCustomLine(emptyCart, '  ', 100).lines[0].label).toBe('Vente libre');
});

test('addProduct : ligne unitaire avec stockUnits 1', () => {
  const c = addProduct(emptyCart, coca);
  expect(c.lines[0]).toEqual({
    productId: 'coca',
    label: 'Coca-Cola 33 cl',
    unitPrice: 400,
    unitCost: 300,
    qty: 1,
    stockUnits: 1,
  });
});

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
  expect(c.lines.map((l) => [l.qty, l.stockUnits])).toEqual([
    [2, 1],
    [1, 6],
  ]);
});

test('addWeight : une ligne par pesée, montant arrondi, grammes en stockUnits', () => {
  let c = addWeight(emptyCart, oignons, 750);
  c = addWeight(c, oignons, 333);
  expect(c.lines[0]).toEqual({
    productId: 'oig',
    label: 'Oignons — 0,75 kg',
    unitPrice: 450,
    unitCost: 338,
    qty: 1,
    stockUnits: 750,
    weighed: true,
  });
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

test('setQty ne modifie pas une ligne pesée, mais 0 la retire', () => {
  const c = addWeight(emptyCart, oignons, 750);
  expect(setQty(c, 0, 3)).toBe(c);
  expect(setQty(c, 0, 0).lines).toHaveLength(0);
});
