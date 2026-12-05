import { Minus, Plus, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { applyInventory, saveInventoryDraft } from '../../data/actions';
import { useDb, useStockLevels, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { findByBarcode, matchesProduct } from '../../domain/search';
import { stockOf } from '../../domain/stock';
import type { Id } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';
import './stock.css';

export function InventoryScreen() {
  const db = useDb();
  const store = useStore();
  const levels = useStockLevels();
  const { employee } = useAuth();
  const { scanner } = useDevices();
  const toast = useToast();
  const navigate = useNavigate();
  const [counts, setCounts] = useState<Record<Id, number>>(() => db.inventoryDraft ?? {});
  const [base, setBase] = useState<Record<Id, number>>(() => db.inventoryBase ?? {});
  const [selected, setSelected] = useState<Id | null>(null);
  const [query, setQuery] = useState('');

  const list = db.products.filter((p) => p.active && matchesProduct(p, query)).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const current = selected ? db.products.find((p) => p.id === selected) ?? null : null;
  const counted = Object.keys(counts).length;

  // Sauvegarde automatique du brouillon à chaque changement de comptage.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    saveInventoryDraft(store, counts, base);
  }, [counts, base, store]);

  const setCount = (id: Id, v: string) => {
    setCounts((c) => {
      const next = { ...c };
      if (v === '') delete next[id];
      else next[id] = Number(v);
      return next;
    });
    // Stock système relevé à la première saisie du produit : sert de référence à la validation.
    setBase((b) => {
      if (v === '') {
        const { [id]: _removed, ...rest } = b;
        return rest;
      }
      return id in b ? b : { ...b, [id]: stockOf(levels, id) };
    });
  };

  const scan = async () => {
    const code = await scanner.scan();
    if (!code) return;
    const product = findByBarcode(db.products, code);
    if (product) setSelected(product.id);
    else toast.show(`Produit inconnu (${code})`);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/stock" className="muted">← Stock</Link>
          <h1>Inventaire</h1>
          <span className="muted">{counted} produit(s) compté(s)</span>
        </div>
        <div className="toolbar">
          <Button
            onClick={() => {
              saveInventoryDraft(store, counts, base);
              toast.show('Brouillon enregistré');
            }}
          >
            Enregistrer le brouillon
          </Button>
          <Button
            variant="primary"
            disabled={counted === 0}
            onClick={() => {
              saveInventoryDraft(store, counts, base);
              const n = applyInventory(store, { employeeId: employee!.id });
              toast.show(`${n} ajustement(s) enregistré(s)`);
              navigate('/stock');
            }}
          >
            Valider
          </Button>
        </div>
      </div>
      <div className="inventory-body">
        <div className="inventory-list">
          <div className="toolbar">
            <input type="search" className="input" style={{ flex: 1 }} aria-label="Rechercher" value={query} onChange={(e) => setQuery(e.target.value)} />
            <Button onClick={() => void scan()} aria-label="Scanner">
              <ScanLine size={18} />
            </Button>
          </div>
          <div className="list">
            {list.map((p) => (
              <button key={p.id} type="button" className={p.id === selected ? 'list-row selected' : 'list-row'} onClick={() => setSelected(p.id)}>
                <span className="list-row-main">
                  <span className="list-row-title">{p.name}</span>
                  <span className="list-row-sub">Système : {stockOf(levels, p.id)}</span>
                </span>
                <span className="money">{counts[p.id] ?? '—'}</span>
              </button>
            ))}
          </div>
        </div>
        <aside className="inventory-pad" aria-label="Comptage">
          {current ? (
            <>
              <p className="muted">{current.name}</p>
              <div className="counter">
                <button type="button" className="icon-btn" aria-label="Moins un" onClick={() => setCount(current.id, String(Math.max(0, (counts[current.id] ?? 0) - 1)))}>
                  <Minus size={20} />
                </button>
                <output className="amount-display" aria-label="Quantité comptée">{counts[current.id] ?? 0}</output>
                <button type="button" className="icon-btn" aria-label="Plus un" onClick={() => setCount(current.id, String((counts[current.id] ?? 0) + 1))}>
                  <Plus size={20} />
                </button>
              </div>
              <Numpad value={counts[current.id] === undefined ? '' : String(counts[current.id])} onChange={(v) => setCount(current.id, v)} maxLength={5} />
            </>
          ) : (
            <p className="empty">Choisissez ou scannez un produit</p>
          )}
        </aside>
      </div>
    </div>
  );
}
