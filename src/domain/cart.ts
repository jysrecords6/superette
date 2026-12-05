import { formatKg, isWeighed, stockUnitsOf, weighedPrice } from './units';
import type { Cart, CartLine, Pack, Product } from './types';

export const emptyCart: Cart = { lines: [] };

type Sellable = Pick<Product, 'id' | 'name' | 'salePrice' | 'costPrice' | 'unit'>;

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
  if (cart.lines[index].weighed) return cart;
  return { lines: cart.lines.map((l, i) => (i === index ? { ...l, qty } : l)) };
}

export function removeLine(cart: Cart, index: number): Cart {
  return { lines: cart.lines.filter((_, i) => i !== index) };
}

/** Ajoute la ligne, ou incrémente une ligne identique (même produit, même taille de stock, non pesée). */
function addMerged(cart: Cart, line: CartLine): Cart {
  const index = cart.lines.findIndex(
    (l) => !l.weighed && l.productId === line.productId && stockUnitsOf(l) === stockUnitsOf(line),
  );
  if (index >= 0) return setQty(cart, index, cart.lines[index].qty + 1);
  return { lines: [...cart.lines, line] };
}

export function addProduct(cart: Cart, p: Sellable): Cart {
  if (isWeighed(p)) return cart;
  return addMerged(cart, {
    productId: p.id,
    label: p.name,
    unitPrice: p.salePrice,
    unitCost: p.costPrice,
    qty: 1,
    stockUnits: 1,
  });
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

const validGrams = (grams: number): boolean => Number.isInteger(grams) && grams > 0;

export function addWeight(cart: Cart, p: Sellable, grams: number): Cart {
  if (!validGrams(grams)) return cart;
  return { lines: [...cart.lines, weightLine(p, grams)] };
}

export function replaceWeight(cart: Cart, index: number, p: Sellable, grams: number): Cart {
  if (!validGrams(grams) || index < 0 || index >= cart.lines.length) return cart;
  return { lines: cart.lines.map((l, i) => (i === index ? weightLine(p, grams) : l)) };
}

export function addCustomLine(cart: Cart, label: string, amount: number): Cart {
  if (!Number.isInteger(amount) || amount <= 0) return cart;
  const name = label.trim() || 'Vente libre';
  return {
    lines: [
      ...cart.lines,
      { productId: null, label: name, unitPrice: amount, unitCost: 0, qty: 1, stockUnits: 1 },
    ],
  };
}
