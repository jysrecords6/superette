interface Props {
  label: string;
  value: string;
  change: number | null;
}

export function KpiTile({ label, value, change }: Props) {
  return (
    <div className="kpi">
      <div className="kpi-value money">{value}</div>
      <div className="kpi-label">{label}</div>
      {change !== null && (
        <div className={change >= 0 ? 'kpi-change up' : 'kpi-change down'}>
          {change >= 0 ? '▲' : '▼'} {Math.abs(change).toLocaleString('fr-FR')} %
        </div>
      )}
    </div>
  );
}
