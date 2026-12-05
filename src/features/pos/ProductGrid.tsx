import type { ReactNode } from 'react';
import { formatMoney } from '../../domain/money';
import { needsRestock, stockOf } from '../../domain/stock';
import type { Tile } from '../../domain/tiles';
import type { Category, Id, Product } from '../../domain/types';
import { formatStock, isWeighed } from '../../domain/units';

interface Props {
  tiles: Tile[];
  categories: Category[];
  levels: Map<Id, number>;
  symbol: string;
  onPickProduct(p: Product): void;
  onPickGroup(products: Product[]): void;
  actions: ReactNode;
}

export function ProductGrid({ tiles, categories, levels, symbol, onPickProduct, onPickGroup, actions }: Props) {
  const colorOf = (id: Id) => categories.find((c) => c.id === id)?.color ?? '#475569';
  const keepFocus = (e: { preventDefault(): void }) => e.preventDefault();
  return (
    <section className="pos-grid" aria-label="Produits">
      {actions}
      {tiles.map((t) => {
        if (t.kind === 'group') {
          const photo = t.products.find((p) => p.photo)?.photo ?? null;
          const min = Math.min(...t.products.map((p) => p.salePrice));
          const low = t.products.some((p) => needsRestock(p, stockOf(levels, p.id)));
          const n = t.products.length;
          return (
            <button
              key={`g-${t.name}`}
              type="button"
              className={photo ? 'tile tile-photo' : 'tile'}
              style={photo ? undefined : { background: colorOf(t.products[0].categoryId) }}
              aria-label={`${t.name}, ${n} formats, dès ${formatMoney(min, symbol)}`}
              onMouseDown={keepFocus}
              onClick={() => onPickGroup(t.products)}
            >
              {photo && <span className="tile-img" style={{ backgroundImage: `url("${photo}")` }} aria-hidden="true" />}
              {low && <span className="tile-badge">Stock bas</span>}
              <span className="tile-name">{t.name}</span>
              <span className="tile-sub">{n} formats</span>
              <span className="tile-price">dès {formatMoney(min, symbol)}</span>
            </button>
          );
        }
        const p = t.product;
        const level = stockOf(levels, p.id);
        return (
          <button
            key={p.id}
            type="button"
            className={p.photo ? 'tile tile-photo' : 'tile'}
            style={p.photo ? undefined : { background: colorOf(p.categoryId) }}
            onMouseDown={keepFocus}
            onClick={() => onPickProduct(p)}
          >
            {p.photo && <span className="tile-img" style={{ backgroundImage: `url("${p.photo}")` }} aria-hidden="true" />}
            {needsRestock(p, level) && <span className="tile-badge">Stock {formatStock(p, level)}</span>}
            <span className="tile-name">{p.name}</span>
            <span className="tile-price">{formatMoney(p.salePrice, symbol)}{isWeighed(p) ? '/kg' : ''}</span>
          </button>
        );
      })}
      {tiles.length === 0 && <p className="empty">Aucun produit</p>}
    </section>
  );
}
