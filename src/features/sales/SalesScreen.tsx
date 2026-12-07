import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { employeeName, methodLabel } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { CASH } from '../../domain/types';
import { dateKey, formatTime, isoDateKey } from '../../ui/dates';
import { PaymentMethodIcon } from '../payment/PaymentMethodIcon';

export function SalesScreen() {
  const db = useDb();
  const { employee, can } = useAuth();
  const [day, setDay] = useState(dateKey(new Date()));
  const [who, setWho] = useState('all');
  const [method, setMethod] = useState('all');
  const viewAll = can('sales.viewAll');
  const symbol = db.settings.currencySymbol;

  const sales = db.sales
    .filter((s) => isoDateKey(s.createdAt) === day)
    .filter((s) => (viewAll ? who === 'all' || s.employeeId === who : s.employeeId === employee!.id))
    .filter((s) => method === 'all' || db.payments.some((p) => p.saleId === s.id && p.method === method))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = sales.filter((s) => s.status === 'completed').reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="page">
      <div className="page-header">
        <h1>Ventes</h1>
        <span className="muted">
          {sales.length} vente(s) · {formatMoney(total, symbol)}
        </span>
      </div>
      <div className="toolbar">
        <input type="date" className="input" style={{ width: 'auto' }} aria-label="Jour" value={day} onChange={(e) => setDay(e.target.value)} />
        {viewAll && (
          <select className="input" style={{ width: 'auto' }} aria-label="Employé" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all">Tous les employés</option>
            {db.employees.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        )}
        <select className="input" style={{ width: 'auto' }} aria-label="Paiement" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="all">Tous les paiements</option>
          <option value={CASH}>Espèces</option>
          {db.settings.operators.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      </div>
      {sales.length === 0 ? (
        <p className="empty">Aucune vente ce jour-là</p>
      ) : (
        <div className="list">
          {sales.map((s) => {
            const count = db.saleLines.filter((l) => l.saleId === s.id).reduce((n, l) => n + l.qty, 0);
            const methodIds = [...new Set(db.payments.filter((p) => p.saleId === s.id).map((p) => p.method))];
            const methods = methodIds.map((m) => methodLabel(db.settings, m)).join(' + ');
            return (
              <Link key={s.id} to={`/ventes/${s.id}`} className="list-row">
                <span className="muted money">{formatTime(s.createdAt)}</span>
                <span className="list-row-main">
                  <span className="list-row-title">
                    <span>{s.ticketNumber}</span> {s.status === 'voided' && <span className="tag tag-danger">Annulée</span>}
                  </span>
                  <span className="list-row-sub">
                    {count} article(s) · {methods} · {employeeName(db, s.employeeId)}
                  </span>
                </span>
                <span className="pm-icons">
                  {methodIds.map((m) => <PaymentMethodIcon key={m} settings={db.settings} method={m} size={28} />)}
                </span>
                <span className="money">{formatMoney(s.total, symbol)}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
