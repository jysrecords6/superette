import { cleanBarcodes, draftFromProduct, emptyProductDraft, validateProduct, type ProductDraft } from './product';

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

const draft = (over: Partial<ProductDraft> = {}): ProductDraft => ({ ...emptyProductDraft('cat'), name: 'Coca', salePrice: 400, ...over });
const p6 = { id: 'p6', label: 'Pack de 6', size: 6, price: 2200, barcode: null };

test('paquets : libellé, taille ≥ 2 et prix > 0 obligatoires', () => {
  expect(validateProduct(draft({ packs: [p6] }), [], null)).toEqual({});
  expect(validateProduct(draft({ packs: [{ ...p6, label: ' ' }] }), [], null).packs).toBe('Paquet : libellé obligatoire');
  expect(validateProduct(draft({ packs: [{ ...p6, size: 1 }] }), [], null).packs).toBe('Paquet : au moins 2 unités');
  expect(validateProduct(draft({ packs: [{ ...p6, price: 0 }] }), [], null).packs).toBe('Paquet : prix invalide');
});

test('codes-barres uniques entre produits et paquets', () => {
  const others = [{ id: 'x', name: 'Sprite', barcodes: ['111'], packs: [{ ...p6, barcode: '222' }] }];
  expect(validateProduct(draft({ barcodes: ['222'] }), others, null).barcodes).toBe('Code 222 déjà utilisé par Sprite');
  expect(validateProduct(draft({ packs: [{ ...p6, barcode: '111' }] }), others, null).packs).toBe('Code 111 déjà utilisé par Sprite');
  expect(validateProduct(draft({ barcodes: ['333'], packs: [{ ...p6, barcode: '333' }] }), [], null).packs).toBe('Code 333 déjà utilisé par ce produit');
});

test('format obligatoire quand un groupe est saisi', () => {
  expect(validateProduct(draft({ groupName: 'Eau AWA', variantLabel: '' }), [], null).variantLabel).toBe('Format obligatoire');
});

test('draftFromProduct lit les valeurs par défaut', () => {
  const d = draftFromProduct({ id: 'a', name: 'A', categoryId: 'c', salePrice: 1, costPrice: 0, alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: [], createdAt: '', updatedAt: '' });
  expect(d).toMatchObject({ groupName: '', variantLabel: '', unit: 'piece', packs: [] });
});
