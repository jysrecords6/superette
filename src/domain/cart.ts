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
