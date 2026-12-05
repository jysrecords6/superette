import type { Bucket } from '../../domain/reports';

export function BarChart({ buckets, format }: { buckets: Bucket[]; format(n: number): string }) {
  const max = Math.max(1, ...buckets.map((b) => b.gross));
  return (
    <figure style={{ margin: 0 }} aria-label="Chiffre d’affaires sur la période">
      <div className="bars">
        {buckets.map((b, i) => (
          <div key={i} className="bar" style={{ height: `${(b.gross / max) * 100}%` }} title={`${b.label} : ${format(b.gross)}`} />
        ))}
      </div>
      <div className="bars-axis">
        <span>{buckets[0]?.label}</span>
        <span>{buckets[Math.floor(buckets.length / 2)]?.label}</span>
        <span>{buckets[buckets.length - 1]?.label}</span>
      </div>
    </figure>
  );
}
