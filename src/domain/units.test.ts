import { formatKg, formatStock, isWeighed, kgInput, packsOf, parseKg, stockUnitsOf, unitOf, weighedPrice } from './units';

const pack = { id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: null };

test('valeurs par défaut des champs facultatifs', () => {
  expect(unitOf({})).toBe('piece');
  expect(isWeighed({ unit: 'kg' })).toBe(true);
  expect(packsOf({})).toEqual([]);
  expect(packsOf({ packs: [pack] })).toEqual([pack]);
  expect(packsOf({ unit: 'kg', packs: [pack] })).toEqual([]);
  expect(stockUnitsOf({})).toBe(1);
  expect(stockUnitsOf({ stockUnits: 750 })).toBe(750);
});

test('formatKg / kgInput', () => {
  expect(formatKg(750)).toBe('0,75 kg');
  expect(formatKg(1500)).toBe('1,5 kg');
  expect(formatKg(1000)).toBe('1 kg');
  expect(formatKg(1234)).toBe('1,234 kg');
  expect(kgInput(750)).toBe('0,75');
  expect(kgInput(2000)).toBe('2');
});

test('parseKg', () => {
  expect(parseKg('0,750')).toBe(750);
  expect(parseKg('1.5')).toBe(1500);
  expect(parseKg('2')).toBe(2000);
  expect(parseKg('0,')).toBe(0);
  expect(parseKg('')).toBeNull();
  expect(parseKg(',')).toBeNull();
  expect(parseKg('1,2345')).toBeNull();
  expect(parseKg('abc')).toBeNull();
});

test('weighedPrice arrondit au franc', () => {
  expect(weighedPrice(600, 750)).toBe(450);
  expect(weighedPrice(650, 333)).toBe(216); // 216,45
  expect(weighedPrice(750, 1)).toBe(1); // 0,75
});

test('formatStock', () => {
  expect(formatStock({ unit: 'kg' }, 2500)).toBe('2,5 kg');
  expect(formatStock({}, 12)).toBe('12');
});
