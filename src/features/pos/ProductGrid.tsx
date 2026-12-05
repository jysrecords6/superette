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
            className={p.photo ? 'tile tile-photo' : 'tile'}
            style={p.photo ? undefined : { background: colorOf(p.categoryId) }}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(p)}
          >
            {p.photo && <span className="tile-img" style={{ backgroundImage: `url("${p.photo}")` }} aria-hidden="true" />}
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
