import { quickCashAmounts } from './cash';

test('montant exact puis multiples supérieurs de 1 000, 5 000, 10 000', () => {
  expect(quickCashAmounts(12500)).toEqual([12500, 13000, 15000, 20000]);
  expect(quickCashAmounts(10000)).toEqual([10000, 11000, 15000, 20000]);
  expect(quickCashAmounts(400)).toEqual([400, 1000, 5000, 10000]);
});

test('pas de doublons', () => {
  expect(quickCashAmounts(4500)).toEqual([4500, 5000, 10000]);
});

test('montant nul : aucune proposition', () => {
  expect(quickCashAmounts(0)).toEqual([]);
});
