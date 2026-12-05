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
