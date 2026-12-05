import { dateKey, formatDate, formatTime, isoDateKey } from './dates';

test('dates locales', () => {
  const d = new Date(2026, 11, 5, 9, 7);
  expect(dateKey(d)).toBe('2026-12-05');
  expect(isoDateKey(d.toISOString())).toBe('2026-12-05');
  expect(formatTime(d.toISOString())).toBe('09:07');
  expect(formatDate(d.toISOString())).toBe('05/12/2026');
});
