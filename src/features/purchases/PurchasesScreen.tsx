import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDb } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import type { Supplier } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Tabs } from '../../ui/Tabs';
import { SupplierDialog } from './SupplierDialog';

type Tab = 'deliveries' | 'suppliers';
const tabItems: { id: Tab; label: string }[] = [
  { id: 'deliveries', label: 'Livraisons' },
  { id: 'suppliers', label: 'Fournisseurs' },
];

const displayDay = (day: string) => day.split('-').reverse().join('/');

export function PurchasesScreen() {
  const db = useDb();
  const [tab, setTab] = useState<Tab>('deliveries');
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const purchases = [...db.purchases].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="page">
      <div className="page-header">
        <h1>Achats</h1>
        {tab === 'deliveries' ? (
          <Link to="/achats/nouvelle" className="btn btn-primary btn-md">Nouvelle livraison</Link>
        ) : (
          <Button variant="primary" onClick={() => setEditing('new')}>Nouveau fournisseur</Button>
        )}
      </div>
      <Tabs<Tab> items={tabItems} value={tab} onChange={setTab} ariaLabel="Achats" />
      {tab === 'deliveries' && (
        <div className="list">
          {purchases.map((p) => {
            const lines = db.purchaseLines.filter((l) => l.purchaseId === p.id);
            return (
              <div key={p.id} className="list-row" style={{ cursor: 'default' }}>
                <span className="muted money">{displayDay(p.date)}</span>
                <span className="list-row-main">
                  <span className="list-row-title">{db.suppliers.find((s) => s.id === p.supplierId)?.name ?? '—'}</span>
                  <span className="list-row-sub">{lines.length} produit(s)</span>
                </span>
                <span className="money">{money(p.total)}</span>
              </div>
            );
          })}
          {purchases.length === 0 && <p className="empty">Aucune livraison enregistrée</p>}
        </div>
      )}
      {tab === 'suppliers' && (
        <div className="list">
          {db.suppliers.map((s) => (
            <button key={s.id} type="button" className="list-row" onClick={() => setEditing(s)}>
              <span className="list-row-main">
                <span className="list-row-title">{s.name}</span>
                <span className="list-row-sub">{[s.phone, s.note].filter(Boolean).join(' · ') || '—'}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {editing && (
        <SupplierDialog
          supplier={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      )}
    </div>
  );
}
