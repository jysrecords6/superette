import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb, useStockLevels } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { matchesProduct } from '../../domain/search';
import { needsRestock, stockOf } from '../../domain/stock';
import { formatStock, isWeighed } from '../../domain/units';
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
                  {c?.name} · Stock {formatStock(p, level)}
                  {needsRestock(p, level) ? ' · à commander' : ''}
                </span>
              </span>
              <span className="money">{formatMoney(p.salePrice, db.settings.currencySymbol)}{isWeighed(p) ? '/kg' : ''}</span>
            </Link>
          );
        })}
        {list.length === 0 && <p className="empty">Aucun produit</p>}
      </div>
      {showCategories && <CategoriesDialog onClose={() => setShowCategories(false)} />}
    </div>
  );
}
