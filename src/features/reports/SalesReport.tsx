import { useMemo, useState } from 'react';
import { methodLabel } from '../../data/labels';
import { useDb } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { formatStock } from '../../domain/units';
import { addDays, customRanges, PERIODS, periodRanges, salesSeries, summarize, topProducts, variation, type Period } from '../../domain/reports';
import { KpiTile } from '../../ui/KpiTile';
import { Tabs } from '../../ui/Tabs';
import { dateKey } from '../../ui/dates';
import { BarChart } from './BarChart';

type Choice = Period | 'custom';
const CHOICES: { id: Choice; label: string }[] = [...PERIODS, { id: 'custom', label: 'Dates' }];

export function SalesReport() {
  const db = useDb();
  const [period, setPeriod] = useState<Choice>('1D');
  const [from, setFrom] = useState(() => dateKey(addDays(new Date(), -6)));
  const [to, setTo] = useState(() => dateKey(new Date()));
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const ranges = useMemo(
    () => (period === 'custom' ? customRanges(from, to) : periodRanges(period, new Date())),
    [period, from, to],
  );
  const error = typeof ranges === 'string' ? ranges : null;
  const data = useMemo(() => {
    const { current, previous } = typeof ranges === 'string' ? periodRanges('1D', new Date()) : ranges;
    return {
      now: summarize(db, current),
      before: summarize(db, previous),
      series: salesSeries(db, current),
      top: topProducts(db, current),
    };
  }, [db, ranges]);
  const methods = Object.entries(data.now.byMethod).sort((a, b) => b[1] - a[1]);

  return (
    <div className="page">
      <div className="page-header">
        <h2>Ventes</h2>
      </div>
      <Tabs<Choice> items={CHOICES} value={period} onChange={setPeriod} ariaLabel="Période" />
      {period === 'custom' && (
        <div className="custom-range">
          <label>
            Du
            <input type="date" className="input" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label>
            Au
            <input type="date" className="input" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </label>
          {error ? (
            <p role="alert" className="field-error">{error}</p>
          ) : (
            <span className="muted">Comparé à la même durée juste avant</span>
          )}
        </div>
      )}
      {!error && (
        <>
          <div className="kpi-grid">
            <KpiTile label="Chiffre d’affaires" value={money(data.now.gross)} change={variation(data.now.gross, data.before.gross)} />
            <KpiTile label="Ventes" value={String(data.now.count)} change={variation(data.now.count, data.before.count)} />
            <KpiTile label="Panier moyen" value={money(data.now.average)} change={variation(data.now.average, data.before.average)} />
            <KpiTile label="Marge brute" value={money(data.now.margin)} change={variation(data.now.margin, data.before.margin)} />
          </div>
          <section className="report-card" aria-label="Évolution">
            <h3>Chiffre d’affaires</h3>
            <BarChart buckets={data.series} format={money} />
          </section>
          <section className="report-card" aria-label="Par mode de paiement">
            <h3>Par mode de paiement</h3>
            {methods.length === 0 && <p className="muted">Aucune vente sur la période</p>}
            {methods.map(([method, amount]) => (
              <div key={method}>
                <div className="page-header">
                  <span>{methodLabel(db.settings, method)}</span>
                  <span className="money">{money(amount)}</span>
                </div>
                <div className="share">
                  <span style={{ width: `${data.now.gross ? (amount / data.now.gross) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </section>
          <section className="report-card" aria-label="Produits les plus vendus">
            <h3>Produits les plus vendus</h3>
            <table className="table">
              <thead>
                <tr>
                  <th>Produit</th>
                  <th className="num">Quantité</th>
                  <th className="num">Chiffre d’affaires</th>
                </tr>
              </thead>
              <tbody>
                {data.top.map((t) => {
                  const product = db.products.find((p) => p.id === t.key);
                  return (
                  <tr key={t.key}>
                    <td>{product?.name ?? t.label}</td>
                    <td className="num">{formatStock(product ?? {}, t.qty)}</td>
                    <td className="num">{money(t.revenue)}</td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
