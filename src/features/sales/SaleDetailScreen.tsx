import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { LOGO_BANNER } from '../../app/brand/logos';
import { voidSale } from '../../data/actions';
import { employeeName, methodLabel } from '../../data/labels';
import { useDb, useStore } from '../../data/StoreContext';
import { usePrinting } from '../../devices/usePrinting';
import { formatMoney } from '../../domain/money';
import { isWeighed, stockUnitsOf } from '../../domain/units';
import { Button } from '../../ui/Button';
import { PaymentMethodIcon } from '../payment/PaymentMethodIcon';
import { formatDate, formatTime } from '../../ui/dates';
import { useToast } from '../../ui/Toast';
import '../pos/pos.css';
import { VoidDialog } from './VoidDialog';

export function SaleDetailScreen() {
  const { id } = useParams();
  const db = useDb();
  const store = useStore();
  const { employee, can } = useAuth();
  const { printSale } = usePrinting();
  const toast = useToast();
  const [voiding, setVoiding] = useState(false);
  const sale = db.sales.find((s) => s.id === id);

  if (!sale || (!can('sales.viewAll') && sale.employeeId !== employee!.id)) {
    return (
      <div className="page">
        <p className="empty">Vente introuvable</p>
        <Link to="/ventes" className="btn btn-secondary btn-md">Retour aux ventes</Link>
      </div>
    );
  }

  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const unitLabel = (l: (typeof lines)[number]) =>
    isWeighed(db.products.find((p) => p.id === l.productId) ?? {}) ? 'Pesée' : stockUnitsOf(l) > 1 ? `${money(l.unitPrice)} le paquet` : `${money(l.unitPrice)} l’unité`;
  const lines = db.saleLines.filter((l) => l.saleId === sale.id);
  const payments = db.payments.filter((p) => p.saleId === sale.id);

  return (
    <div className="page">
      <Link to="/ventes" className="muted">← Ventes</Link>
      <img className="sale-logo" src={LOGO_BANNER} alt="Logo de la supérette" />
      <div className="page-header">
        <div>
          <h1>Ticket {sale.ticketNumber}</h1>
          <span className="muted">
            {formatDate(sale.createdAt)} {formatTime(sale.createdAt)} · {employeeName(db, sale.employeeId)}
          </span>
        </div>
        <div className="toolbar">
          <Button onClick={() => void printSale(sale.id)}>Réimprimer</Button>
          {sale.status === 'completed' && (
            <Button variant="danger" onClick={() => setVoiding(true)}>Annuler la vente</Button>
          )}
        </div>
      </div>
      {sale.status === 'voided' && (
        <p className="tag tag-danger" style={{ alignSelf: 'flex-start', fontSize: 14 }}>
          Annulée — {sale.voidReason} ({employeeName(db, sale.voidedById)})
        </p>
      )}
      <div className="list">
        {lines.map((l) => (
          <div key={l.id} className="list-row" style={{ cursor: 'default' }}>
            <span className="qty-badge">{l.qty}×</span>
            <span className="list-row-main">
              <span className="list-row-title">{l.label}</span>
              <span className="list-row-sub">{unitLabel(l)}</span>
            </span>
            <span className="money">{money(l.qty * l.unitPrice)}</span>
          </div>
        ))}
        <div className="list-row" style={{ cursor: 'default', fontWeight: 700 }}>
          <span className="list-row-main">Total</span>
          <span className="money">{money(sale.total)}</span>
        </div>
      </div>
      <h2>Paiement</h2>
      <div className="list">
        {payments.map((p) => (
          <div key={p.id} className="list-row" style={{ cursor: 'default' }}>
            <PaymentMethodIcon settings={db.settings} method={p.method} size={40} />
            <span className="list-row-main">
              <span className="list-row-title">{methodLabel(db.settings, p.method)}</span>
              {p.received !== null && <span className="list-row-sub">Reçu {money(p.received)} · Rendu {money(p.change)}</span>}
              {p.reference && <span className="list-row-sub">Réf. {p.reference}</span>}
            </span>
            <span className="money">{money(p.amount)}</span>
          </div>
        ))}
      </div>
      {voiding && (
        <VoidDialog
          needsManagerPin={!can('sales.void')}
          managers={db.employees.filter((e) => e.active && e.role === 'manager')}
          currentEmployeeId={employee!.id}
          onClose={() => setVoiding(false)}
          onConfirm={(reason, byEmployeeId) => {
            try {
              voidSale(store, { saleId: sale.id, reason, employeeId: byEmployeeId });
              setVoiding(false);
              toast.show('Vente annulée, articles remis en stock');
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        />
      )}
    </div>
  );
}
