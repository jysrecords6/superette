import { CASH, type Db, type Id, type Settings } from '../domain/types';

export function methodLabel(settings: Settings, method: string): string {
  if (method === CASH) return 'Espèces';
  return settings.operators.find((o) => o.id === method)?.name ?? method;
}

export function employeeName(db: Db, id: Id | null): string {
  if (!id) return '—';
  return db.employees.find((e) => e.id === id)?.name ?? '—';
}
