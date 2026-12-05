import { Link, useNavigate } from 'react-router-dom';
import { useDb } from '../../data/StoreContext';
import { employeeName } from '../../data/labels';
import { discrepancy, expectedCash, findOpenSession, openedBeforeToday, sessionCashSales } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import { formatDate, formatTime } from '../../ui/dates';
import { OpenSessionPanel } from '../pos/OpenSessionPanel';
import '../pos/pos.css';

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="list-row" style={{ cursor: 'default' }}>
      <span className="list-row-main">{label}</span>
      <span className="money" style={strong ? { fontWeight: 700 } : undefined}>{value}</span>
    </div>
  );
}

function History() {
  const db = useDb();
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const recent = db.cashSessions
    .filter((s) => s.closedAt !== null)
    .sort((a, b) => (b.openedAt > a.openedAt ? 1 : -1))
    .slice(0, 7);
  if (recent.length === 0) return null;
  return (
    <div className="session-card" style={{ marginTop: 0 }}>
      <h2>Derniers jours</h2>
      <div className="list">
        {recent.map((s) => {
          const gap = discrepancy(s);
          return (
            <div key={s.id} className="list-row" style={{ cursor: 'default' }}>
              <span className="list-row-main">
                <span className="list-row-title">{formatDate(s.openedAt)}</span>
                <span className="list-row-sub">
                  Ouverture {formatTime(s.openedAt)} : {money(s.openingFloat)} · Fermeture {formatTime(s.closedAt as string)} : {money(s.countedCash ?? 0)}
                </span>
              </span>
              <span className={`money ${gap < 0 ? 'field-error' : ''}`}>{gap === 0 ? '✓' : money(gap)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SessionScreen() {
  const db = useDb();
  const navigate = useNavigate();
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const open = findOpenSession(db.cashSessions);

  if (!open) {
    return (
      <>
        <OpenSessionPanel onOpened={() => navigate('/caisse')} />
        <div className="page" style={{ paddingTop: 0 }}><History /></div>
      </>
    );
  }

  const stale = openedBeforeToday(open, new Date());
  return (
    <div className="page">
      <div className="session-card">
        <h1>Caisse ouverte</h1>
        <p className="muted">
          Depuis le {formatDate(open.openedAt)} à {formatTime(open.openedAt)} par {employeeName(db, open.openedById)}
        </p>
        {stale && (
          <p className="field-error" role="alert">
            La caisse n’a pas été fermée hier. Fermez-la, puis rouvrez-la avec le montant du tiroir de ce matin.
          </p>
        )}
        <div className="list">
          <Row label="Fond de caisse (ouverture)" value={money(open.openingFloat)} />
          <Row label="Ventes en espèces" value={money(sessionCashSales(open.id, db.sales, db.payments))} />
          <Row label="Espèces attendues" value={money(expectedCash(open, db.sales, db.payments))} strong />
        </div>
        <Link to="/caisse/cloture" className="btn btn-primary btn-lg btn-block">Fermer la caisse</Link>
        <Link to="/caisse" className="btn btn-secondary btn-md btn-block">Retour à la caisse</Link>
      </div>
      <History />
    </div>
  );
}
