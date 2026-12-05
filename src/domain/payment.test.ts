import {
  cashPayment, changeOf, isCovered, mobilePayment, paidAmount, remainingDue, totalChange,
} from './payment';

test('espèces : rendu de monnaie', () => {
  const p = cashPayment(12500, 20000)!;
  expect(p).toEqual({ method: 'cash', amount: 12500, received: 20000, reference: null });
  expect(changeOf(p)).toBe(7500);
});

test('espèces partielles puis Mobile Money', () => {
  const cash = cashPayment(12500, 5000)!;
  expect(cash.amount).toBe(5000);
  expect(remainingDue(12500, [cash])).toBe(7500);
  const wave = mobilePayment('wave', 7500, 7500, ' TX123 ')!;
  expect(wave).toEqual({ method: 'wave', amount: 7500, received: null, reference: 'TX123' });
  expect(isCovered(12500, [cash, wave])).toBe(true);
  expect(paidAmount([cash, wave])).toBe(12500);
  expect(totalChange([cash, wave])).toBe(0);
});

test('saisies invalides refusées', () => {
  expect(cashPayment(1000, 0)).toBeNull();
  expect(cashPayment(1000, -500)).toBeNull();
  expect(cashPayment(1000, 99.5)).toBeNull();
  expect(cashPayment(0, 1000)).toBeNull();
  expect(mobilePayment('wave', 1000, 1500, '')).toBeNull();
  expect(mobilePayment('wave', 1000, 0, '')).toBeNull();
  expect(mobilePayment('wave', 1000, 1000, '   ')?.reference).toBeNull();
});

test('isCovered faux pour un total nul ou insuffisant', () => {
  expect(isCovered(0, [])).toBe(false);
  expect(isCovered(1000, [cashPayment(1000, 500)!])).toBe(false);
});
