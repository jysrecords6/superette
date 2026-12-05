import { employeeName } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { expectedCash, findOpenSession, sessionCashSales } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import { formatDate, formatTime } from '../../ui/dates';

export function DrawerReport() {
  const db = useDb();
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const open = findOpenSession(db.cashSessions);
  return (
    <div className="page">
      <h2>Tiroir-caisse en cours</h2>
      {!open ? (
        <p className="empty">Aucune caisse ouverte.</p>
      ) : (
        <div className="list">
          <div className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">Ouverte le {formatDate(open.openedAt)} à {formatTime(open.openedAt)} par {employeeName(db, open.openedById)}</span>
          </div>
          <div className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">Fond de caisse</span>
            <span className="money">{money(open.openingFloat)}</span>
          </div>
          <div className="list-row" style={{ cursor: 'default' }}>
            <span className="list-row-main">Ventes en espèces</span>
            <span className="money">{money(sessionCashSales(open.id, db.sales, db.payments))}</span>
          </div>
          <div className="list-row" style={{ cursor: 'default', fontWeight: 700 }}>
            <span className="list-row-main">Espèces attendues</span>
            <span className="money">{money(expectedCash(open, db.sales, db.payments))}</span>
          </div>
        </div>
      )}
    </div>
  );
}
