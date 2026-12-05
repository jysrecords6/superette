const STEPS = [1000, 5000, 10000];

export function quickCashAmounts(total: number): number[] {
  if (total <= 0) return [];
  const ups = STEPS.map((s) => (Math.floor(total / s) + 1) * s);
  return [total, ...Array.from(new Set(ups)).filter((v) => v !== total).sort((a, b) => a - b)];
}
