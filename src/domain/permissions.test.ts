import { can } from './permissions';

test('la gérante peut tout faire', () => {
  expect(can('manager', 'settings')).toBe(true);
  expect(can('manager', 'costs.view')).toBe(true);
});

test('le caissier ne peut que la caisse et ses ventes', () => {
  expect(can('cashier', 'pos')).toBe(true);
  expect(can('cashier', 'sales.view')).toBe(true);
  expect(can('cashier', 'sales.viewAll')).toBe(false);
  expect(can('cashier', 'sales.void')).toBe(false);
  expect(can('cashier', 'costs.view')).toBe(false);
  expect(can('cashier', 'products.edit')).toBe(false);
  expect(can('cashier', 'reports')).toBe(false);
});
