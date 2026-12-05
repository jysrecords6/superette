import { cleanBarcodes, emptyProductDraft, validateProduct } from './product';

const valid = { ...emptyProductDraft('cat1'), name: 'Riz 1 kg', salePrice: 900, costPrice: 700 };
const others = [{ id: 'p2', name: 'Huile 1 L', barcodes: ['111'] }];

test('une fiche correcte n’a pas d’erreur', () => {
  expect(validateProduct(valid, others, null)).toEqual({});
});

test('champs obligatoires et montants', () => {
  const e = validateProduct({ ...valid, name: ' ', categoryId: '', salePrice: 0, costPrice: -1, alertThreshold: 1.5 }, others, null);
  expect(e).toEqual({
    name: 'Nom obligatoire',
    categoryId: 'Catégorie obligatoire',
    salePrice: 'Prix de vente invalide',
    costPrice: "Prix d'achat invalide",
    alertThreshold: 'Seuil invalide',
  });
  expect(validateProduct({ ...valid, salePrice: 99.5 }, others, null).salePrice).toBe('Prix de vente invalide');
});

test('code-barres déjà utilisé par un autre produit', () => {
  expect(validateProduct({ ...valid, barcodes: ['111'] }, others, null).barcodes).toBe('Code 111 déjà utilisé par Huile 1 L');
  expect(validateProduct({ ...valid, barcodes: ['111'] }, others, 'p2')).toEqual({});
});

test('cleanBarcodes : espaces, vides et doublons retirés', () => {
  expect(cleanBarcodes([' 123 ', '', '123', '456'])).toEqual(['123', '456']);
});
