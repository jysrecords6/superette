import { Plus, ScanLine, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { recordPurchase } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { formatMoney } from '../../domain/money';
import { purchaseLineTotal, purchaseTotal } from '../../domain/purchase';
import { findByBarcode, matchesProduct } from '../../domain/search';
import type { Id, Product } from '../../domain/types';
import { isWeighed, kgInput, parseKg } from '../../domain/units';
import { Button } from '../../ui/Button';
import { dateKey } from '../../ui/dates';
import { Field, toInt } from '../../ui/Field';
import { useToast } from '../../ui/Toast';
import { SupplierDialog } from './SupplierDialog';

interface LineForm {
  productId: Id;
  qty: string;
  unitCost: string;
}

export function PurchaseFormScreen() {
  const db = useDb();
  const store = useStore();
  const { employee } = useAuth();
  const { scanner } = useDevices();
  const toast = useToast();
  const navigate = useNavigate();
  const [supplierId, setSupplierId] = useState('');
  const [date, setDate] = useState(dateKey(new Date()));
  const [lines, setLines] = useState<LineForm[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [newSupplier, setNewSupplier] = useState(false);
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const productOf = (id: Id) => db.products.find((p) => p.id === id)!;

  const addProduct = (p: Product) => {
    setLines((ls) =>
      ls.some((l) => l.productId === p.id)
        ? ls.map((l) => (l.productId === p.id ? { ...l, qty: isWeighed(p) ? kgInput((parseKg(l.qty) ?? 0) + 1000) : String(toInt(l.qty) + 1) } : l))
        : [...ls, { productId: p.id, qty: '1', unitCost: String(p.costPrice) }],
    );
    setQuery('');
  };
  const scan = async () => {
    const code = await scanner.scan();
    if (!code) return;
    const p = findByBarcode(db.products, code);
    if (p) addProduct(p);
    else toast.show(`Produit inconnu (${code})`);
  };
  const updateLine = (id: Id, patch: Partial<LineForm>) => setLines((ls) => ls.map((l) => (l.productId === id ? { ...l, ...patch } : l)));
  const drafts = lines.map((l) => {
    const weighed = isWeighed(productOf(l.productId));
    return { productId: l.productId, qty: weighed ? parseKg(l.qty) ?? Number.NaN : toInt(l.qty), unitCost: toInt(l.unitCost), ...(weighed ? { scale: 1000 } : {}) };
  });
  const total = purchaseTotal(drafts.filter((d) => Number.isFinite(d.qty) && Number.isFinite(d.unitCost)));
  const results = query.trim() ? db.products.filter((p) => p.active && matchesProduct(p, query)).slice(0, 8) : [];

  const submit = () => {
    try {
      recordPurchase(store, { supplierId, date, lines: drafts, employeeId: employee!.id });
      toast.show('Livraison enregistrée, stock mis à jour');
      navigate('/achats');
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/achats" className="muted">← Achats</Link>
          <h1>Nouvelle livraison</h1>
        </div>
      </div>
      <div className="grid-2">
        <div className="toolbar" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <Field label="Fournisseur">
              <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                <option value="">Choisir…</option>
                {db.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <Button aria-label="Nouveau fournisseur" onClick={() => setNewSupplier(true)}><Plus size={18} /></Button>
        </div>
        <Field label="Date de livraison">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      <div className="toolbar">
        <input type="search" className="input" style={{ flex: 1 }} aria-label="Ajouter un produit" placeholder="Rechercher un produit à ajouter" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button aria-label="Scanner" onClick={() => void scan()}><ScanLine size={18} /></Button>
      </div>
      {results.length > 0 && (
        <div className="list">
          {results.map((p) => (
            <button key={p.id} type="button" className="list-row" onClick={() => addProduct(p)}>
              <span className="list-row-main list-row-title">{p.name}</span>
              <span className="muted money">{money(p.costPrice)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="list">
        {lines.length === 0 && <p className="empty">Ajoutez les produits livrés</p>}
        {lines.map((l, i) => {
          const p = productOf(l.productId);
          const weighed = isWeighed(p);
          const lineTotal = purchaseLineTotal(drafts[i]);
          return (
            <div key={l.productId} className="list-row" style={{ cursor: 'default', flexWrap: 'wrap' }}>
              <span className="list-row-main list-row-title">{p.name}</span>
              <input className="input" style={{ width: 90 }} inputMode={weighed ? 'decimal' : 'numeric'} aria-label={weighed ? `Quantité (kg) ${p.name}` : `Quantité ${p.name}`} value={l.qty} onChange={(e) => updateLine(l.productId, { qty: e.target.value })} />
              <span className="muted">{weighed ? '× /kg' : '×'}</span>
              <input className="input" style={{ width: 110 }} inputMode="numeric" aria-label={`Prix d’achat ${p.name}`} value={l.unitCost} onChange={(e) => updateLine(l.productId, { unitCost: e.target.value })} />
              <span className="money" style={{ minWidth: 100, textAlign: 'right' }}>{Number.isFinite(lineTotal) ? money(lineTotal) : '—'}</span>
              <button type="button" className="icon-btn" aria-label={`Retirer ${p.name}`} onClick={() => setLines((ls) => ls.filter((x) => x.productId !== l.productId))}>
                <Trash2 size={18} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="page-header">
        <strong>
          Total : <span className="money" aria-label="Total de la livraison">{money(total)}</span>
        </strong>
        <Button variant="primary" size="lg" onClick={submit}>Valider la livraison</Button>
      </div>
      {error && <p role="alert" className="field-error">{error}</p>}
      {newSupplier && (
        <SupplierDialog
          supplier={null}
          onClose={() => setNewSupplier(false)}
          onSaved={(s) => {
            setSupplierId(s.id);
            setNewSupplier(false);
          }}
        />
      )}
    </div>
  );
}
