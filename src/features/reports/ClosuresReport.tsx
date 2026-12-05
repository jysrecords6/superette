import { employeeName } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { usePrinting } from '../../devices/usePrinting';
import { discrepancy } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import { Button } from '../../ui/Button';
import { formatDate, formatTime } from '../../ui/dates';

export function ClosuresReport() {
  const db = useDb();
  const { printClosure } = usePrinting();
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const closed = db.cashSessions
    .filter((s) => s.closedAt !== null)
    .sort((a, b) => (b.closedAt as string).localeCompare(a.closedAt as string));
  return (
    <div className="page">
      <h2>Clôtures de caisse</h2>
      {closed.length === 0 && <p className="empty">Aucune clôture</p>}
      <div className="list">
        {closed.map((s) => {
          const gap = discrepancy(s);
          return (
            <div key={s.id} className="list-row" style={{ cursor: 'default' }}>
              <span className="list-row-main">
                <span className="list-row-title">
                  {formatDate(s.closedAt as string)} · {formatTime(s.closedAt as string)} · {employeeName(db, s.closedById)}
                </span>
                <span className="list-row-sub">
                  Attendu {money(s.expectedCash ?? 0)} · Compté {money(s.countedCash ?? 0)}
                </span>
              </span>
              <span className={gap === 0 ? 'tag tag-success' : 'tag tag-danger'}>Écart {money(gap)}</span>
              <Button onClick={() => void printClosure(s.id)}>Imprimer</Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
