import { formatMoney } from './money';

test('groupe les milliers et ajoute le symbole', () => {
  expect(formatMoney(12500)).toBe('12 500 F');
  expect(formatMoney(1250000)).toBe('1 250 000 F');
  expect(formatMoney(0)).toBe('0 F');
  expect(formatMoney(400, 'FCFA')).toBe('400 FCFA');
});

test('montants négatifs', () => {
  expect(formatMoney(-2500)).toBe('-2 500 F');
});
