import type { Id, Product } from './types';

export interface ProductDraft {
  name: string;
  categoryId: Id;
  salePrice: number;
  costPrice: number;
  alertThreshold: number;
  favorite: boolean;
  active: boolean;
  barcodes: string[];
  photo: string | null;
}

export type ProductErrors = Partial<
  Record<'name' | 'categoryId' | 'salePrice' | 'costPrice' | 'alertThreshold' | 'barcodes', string>
>;

export function emptyProductDraft(categoryId: Id = ''): ProductDraft {
  return {
    name: '', categoryId, salePrice: 0, costPrice: 0, alertThreshold: 5,
    favorite: false, active: true, barcodes: [], photo: null,
  };
}

export function draftFromProduct(p: Product): ProductDraft {
  return {
    name: p.name, categoryId: p.categoryId, salePrice: p.salePrice, costPrice: p.costPrice,
    alertThreshold: p.alertThreshold, favorite: p.favorite, active: p.active,
    barcodes: [...p.barcodes], photo: p.photo,
  };
}

export function cleanBarcodes(list: string[]): string[] {
  return Array.from(new Set(list.map((b) => b.trim()).filter((b) => b !== '')));
}

export function validateProduct(
  d: ProductDraft,
  others: Pick<Product, 'id' | 'name' | 'barcodes'>[],
  selfId: Id | null,
): ProductErrors {
  const e: ProductErrors = {};
  if (!d.name.trim()) e.name = 'Nom obligatoire';
  if (!d.categoryId) e.categoryId = 'Catégorie obligatoire';
  if (!Number.isInteger(d.salePrice) || d.salePrice <= 0) e.salePrice = 'Prix de vente invalide';
  if (!Number.isInteger(d.costPrice) || d.costPrice < 0) e.costPrice = "Prix d'achat invalide";
  if (!Number.isInteger(d.alertThreshold) || d.alertThreshold < 0) e.alertThreshold = 'Seuil invalide';
  for (const code of cleanBarcodes(d.barcodes)) {
    const owner = others.find((o) => o.id !== selfId && o.barcodes.includes(code));
    if (owner) {
      e.barcodes = `Code ${code} déjà utilisé par ${owner.name}`;
      break;
    }
  }
  return e;
}
