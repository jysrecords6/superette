import { CASH, type Db, type Id, type Role, type Settings } from '../domain/types';

export function methodLabel(settings: Settings, method: string): string {
  if (method === CASH) return 'Espèces';
  return settings.operators.find((o) => o.id === method)?.name ?? method;
}

export function employeeName(db: Db, id: Id | null): string {
  if (!id) return '—';
  return db.employees.find((e) => e.id === id)?.name ?? '—';
}

export function roleLabel(role: Role): string {
  return role === 'manager' ? 'Gérante' : 'Caissier';
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}
