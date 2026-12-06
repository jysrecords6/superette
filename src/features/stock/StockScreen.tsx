import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb, useStockLevels } from '../../data/StoreContext';
import { matchesProduct } from '../../domain/search';
import { needsRestock, stockOf } from '../../domain/stock';
import { formatStock } from '../../domain/units';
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
              <span className="list-row-sub">Seuil {formatStock(p, p.alertThreshold)}</span>
            </span>
            {needsRestock(p, level) && <span className="tag tag-warning">À commander</span>}
            <strong className="money" aria-label={`Stock de ${p.name}`}>{formatStock(p, level)}</strong>
            <Button onClick={() => setAdjusting(p)} aria-label={`Ajuster ${p.name}`}>Ajuster</Button>
          </div>
        ))}
        {rows.length === 0 && <p className="empty">Aucun produit</p>}
      </div>
      {adjusting && <AdjustDialog product={adjusting} level={stockOf(levels, adjusting.id)} onClose={() => setAdjusting(null)} />}
    </div>
  );
}
