import { PRICE_REASONS, averageCost, buildPriceChange, validatePriceChange } from './pricing';

test('coût moyen pondéré entre le stock restant et la livraison', () => {
  expect(averageCost(10, 300, 24, 350)).toBe(335);
  expect(averageCost(3, 100, 3, 201)).toBe(151); // arrondi au franc
});

test('coût moyen : sans stock restant (ou stock négatif), on prend le prix de la livraison', () => {
  expect(averageCost(0, 300, 24, 350)).toBe(350);
  expect(averageCost(-4, 300, 24, 350)).toBe(350);
});

test('coût moyen : livraison vide, le coût ne change pas', () => {
  expect(averageCost(10, 300, 0, 350)).toBe(300);
});

test('validation d’un ajustement de prix', () => {
  expect(validatePriceChange('sale', 400, 450, 'Hausse fournisseur')).toBeNull();
  expect(validatePriceChange('sale', 400, 0, 'Correction')).toBe('Le prix de vente doit être supérieur à 0');
  expect(validatePriceChange('cost', 300, 0, 'Correction')).toBeNull();
  expect(validatePriceChange('cost', 300, 1.5, 'Correction')).toBe('Prix invalide');
  expect(validatePriceChange('sale', 400, 400, 'Correction')).toBe('Le prix n’a pas changé');
  expect(validatePriceChange('sale', 400, 450, '  ')).toBe('Motif obligatoire');
});

test('enregistrement d’un changement de prix', () => {
  const c = buildPriceChange({
    productId: 'coca', field: 'cost', oldPrice: 300, newPrice: 335, reason: 'Livraison — Sodibois',
    refId: 'pur-1', employeeId: 'emp-gerante', now: '2026-12-07T10:00:00.000Z', newId: () => 'pc-1',
  });
  expect(c).toEqual({
    id: 'pc-1', productId: 'coca', field: 'cost', oldPrice: 300, newPrice: 335, reason: 'Livraison — Sodibois',
    refId: 'pur-1', employeeId: 'emp-gerante', createdAt: '2026-12-07T10:00:00.000Z',
  });
});

test('motifs proposés', () => {
  expect(PRICE_REASONS).toEqual(['Hausse fournisseur', 'Baisse fournisseur', 'Promotion', 'Correction', 'Autre']);
});
