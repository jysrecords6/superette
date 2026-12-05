import type { Role } from './types';

export type Action =
  | 'pos'
  | 'sales.view'
  | 'sales.viewAll'
  | 'sales.void'
  | 'products.edit'
  | 'costs.view'
  | 'stock.view'
  | 'stock.adjust'
  | 'purchases'
  | 'reports'
  | 'settings';

const CASHIER_ACTIONS: readonly Action[] = ['pos', 'sales.view'];

export function can(role: Role, action: Action): boolean {
  return role === 'manager' || CASHIER_ACTIONS.includes(action);
}
