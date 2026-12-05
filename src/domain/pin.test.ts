import { hashPin, isValidPin, verifyPin } from './pin';

test('hash SHA-256 de "<id>:<pin>" en hexadécimal', async () => {
  expect(await hashPin('emp-gerante', '1234')).toBe(
    '96c699407d76b947b03c2f9eaccb3743603f135ea61d81828a281f8d76e6ec60',
  );
});

test('verifyPin', async () => {
  const e = { id: 'emp-gerante', pinHash: await hashPin('emp-gerante', '1234') };
  expect(await verifyPin(e, '1234')).toBe(true);
  expect(await verifyPin(e, '4321')).toBe(false);
  expect(await verifyPin(e, '12a4')).toBe(false);
});

test('isValidPin : exactement 4 chiffres', () => {
  expect(isValidPin('0000')).toBe(true);
  expect(isValidPin('123')).toBe(false);
  expect(isValidPin('12345')).toBe(false);
});
