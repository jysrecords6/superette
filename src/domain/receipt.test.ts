import { center, formatDateTime, renderClosure, renderReceipt, twoCols, RECEIPT_WIDTH, type ReceiptData } from './receipt';

const data: ReceiptData = {
  shopName: 'Supérette', address: 'Rue 10', phone: '77 000 00 00', footer: 'Merci de votre visite',
  ticketNumber: 'C1-000042', date: new Date(2026, 11, 5, 9, 7), cashierName: 'Moussa',
  lines: [
    { label: 'Coca-Cola 33 cl', qty: 2, unitPrice: 400 },
    { label: 'Un produit au nom vraiment beaucoup trop long', qty: 1, unitPrice: 400 },
  ],
  total: 1200,
  payments: [{ label: 'Espèces', amount: 1200, received: 2000, change: 800 }],
  symbol: 'F',
  voided: false,
};

test('helpers de mise en page', () => {
  expect(center('abcd')).toBe(' '.repeat(14) + 'abcd');
  expect(twoCols('TOTAL', '1 200 F')).toBe('TOTAL' + ' '.repeat(20) + '1 200 F');
  expect(twoCols('A'.repeat(40), '100 F')).toBe('A'.repeat(26) + ' 100 F');
  expect(formatDateTime(new Date(2026, 11, 5, 9, 7))).toBe('05/12/2026 09:07');
});

test('ticket : contenu et largeur maximale de 32 caractères', () => {
  const lines = renderReceipt(data);
  expect(lines[0].trim()).toBe('Supérette');
  expect(lines).toContain('Ticket C1-000042');
  expect(lines).toContain('05/12/2026 09:07');
  expect(lines).toContain('Caissier : Moussa');
  expect(lines).toContain('Coca-Cola 33 cl');
  expect(lines).toContain(twoCols('  2 x 400 F', '800 F'));
  expect(lines).toContain(twoCols('TOTAL', '1 200 F'));
  expect(lines).toContain(twoCols('Espèces', '1 200 F'));
  expect(lines).toContain(twoCols('  Reçu', '2 000 F'));
  expect(lines).toContain(twoCols('  Rendu', '800 F'));
  expect(lines[lines.length - 1].trim()).toBe('Merci de votre visite');
  for (const l of lines) expect(l.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
});

test('ticket d’une vente annulée', () => {
  expect(renderReceipt({ ...data, voided: true }).map((l) => l.trim())).toContain('*** VENTE ANNULÉE ***');
});

test('rapport de clôture', () => {
  const lines = renderClosure({
    shopName: 'Supérette', openedAt: new Date(2026, 11, 5, 8, 0), closedAt: new Date(2026, 11, 5, 20, 0),
    employeeName: 'Aïcha', openingFloat: 10000, cashSales: 3000, expected: 13000, counted: 12500,
    byMethod: [{ label: 'Espèces', amount: 3000 }, { label: 'Wave', amount: 2000 }], symbol: 'F',
  });
  expect(lines.map((l) => l.trim())).toContain('CLÔTURE DE CAISSE');
  expect(lines).toContain(twoCols('Espèces attendues', '13 000 F'));
  expect(lines).toContain(twoCols('Écart', '-500 F'));
  expect(lines).toContain(twoCols('Wave', '2 000 F'));
  for (const l of lines) expect(l.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
});
