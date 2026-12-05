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
          <button key={`${l.productId ?? l.label}-${i}`} type="button" className="cart-line" onMouseDown={(e) => e.preventDefault()} onClick={() => onLineClick(i)}>
            <span className="qty-badge">{l.qty}×</span>
            <span className="list-row-main">
              <span className="list-row-title">{l.label}</span>
              <span className="list-row-sub">{l.weighed ? 'Pesée' : (l.stockUnits ?? 1) > 1 ? `${money(l.unitPrice)} le paquet` : `${money(l.unitPrice)} l’unité`}</span>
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
