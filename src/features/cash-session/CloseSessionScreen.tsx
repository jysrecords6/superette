import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { closeCashSession } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { usePrinting } from '../../devices/usePrinting';
import { discrepancy, expectedCash, findOpenSession, sessionCashSales } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import type { CashSession } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';
import '../pos/pos.css';

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="list-row" style={{ cursor: 'default' }}>
      <span className="list-row-main">{label}</span>
      <span className="money" style={strong ? { fontWeight: 700 } : undefined}>{value}</span>
    </div>
  );
}

export function CloseSessionScreen() {
  const db = useDb();
  const store = useStore();
  const { employee } = useAuth();
  const toast = useToast();
  const { printClosure } = usePrinting();
  const [value, setValue] = useState('');
  const [closed, setClosed] = useState<CashSession | null>(null);
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);

  if (closed) {
    const gap = discrepancy(closed);
    return (
      <div className="page">
        <div className="session-card">
          <h1>Caisse clôturée</h1>
          <div className="list">
            <Row label="Espèces attendues" value={money(closed.expectedCash ?? 0)} />
            <Row label="Espèces comptées" value={money(closed.countedCash ?? 0)} />
            <Row label="Écart" value={money(gap)} strong />
          </div>
          {gap !== 0 && <p className={gap < 0 ? 'field-error' : 'muted'}>{gap < 0 ? 'Il manque de l’argent dans la caisse.' : 'Il y a plus d’argent que prévu.'}</p>}
          <Button size="lg" onClick={() => void printClosure(closed.id)}>Imprimer le rapport</Button>
          <Link to="/caisse" className="btn btn-primary btn-lg btn-block">Retour à la caisse</Link>
        </div>
      </div>
    );
  }

  const open = findOpenSession(db.cashSessions);
  if (!open) {
    return (
      <div className="page">
        <p className="empty">Aucune caisse ouverte.</p>
        <Link to="/caisse" className="btn btn-secondary btn-md">Retour à la caisse</Link>
      </div>
    );
  }

  const expected = expectedCash(open, db.sales, db.payments);
  const counted = value === '' ? 0 : Number(value);

  return (
    <div className="page">
      <div className="session-card">
        <h1>Clôture de caisse</h1>
        <div className="list">
          <Row label="Fond de caisse" value={money(open.openingFloat)} />
          <Row label="Ventes en espèces" value={money(sessionCashSales(open.id, db.sales, db.payments))} />
          <Row label="Espèces attendues" value={money(expected)} strong />
        </div>
        <p className="muted">Comptez les espèces du tiroir et saisissez le total.</p>
        <output className="amount-display money" aria-label="Espèces comptées">{money(counted)}</output>
        <Numpad value={value} onChange={setValue} />
        <Button
          variant="primary"
          size="lg"
          block
          disabled={value === ''}
          onClick={() => {
            try {
              setClosed(closeCashSession(store, { employeeId: employee!.id, countedCash: counted }));
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Clôturer la caisse
        </Button>
      </div>
    </div>
  );
}
