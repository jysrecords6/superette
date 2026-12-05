import { formatTicketNumber } from './ticket';

test('préfixe + compteur sur 6 chiffres', () => {
  expect(formatTicketNumber('C1', 123)).toBe('C1-000123');
  expect(formatTicketNumber('C2', 1234567)).toBe('C2-1234567');
});
