import { unitOf } from './units';
import type { Id, Pack, Product, ProductUnit } from './types';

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
  groupName: string;
  variantLabel: string;
  unit: ProductUnit;
  packs: Pack[];
}

export type ProductErrors = Partial<
  Record<'name' | 'categoryId' | 'salePrice' | 'costPrice' | 'alertThreshold' | 'barcodes' | 'variantLabel' | 'packs' | 'unit', string>
>;

export function emptyProductDraft(categoryId: Id = ''): ProductDraft {
  return {
    name: '', categoryId, salePrice: 0, costPrice: 0, alertThreshold: 5,
    favorite: false, active: true, barcodes: [], photo: null,
    groupName: '', variantLabel: '', unit: 'piece', packs: [],
  };
}

export function draftFromProduct(p: Product): ProductDraft {
  return {
    name: p.name, categoryId: p.categoryId, salePrice: p.salePrice, costPrice: p.costPrice,
    alertThreshold: p.alertThreshold, favorite: p.favorite, active: p.active,
    barcodes: [...p.barcodes], photo: p.photo,
    groupName: p.groupName ?? '', variantLabel: p.variantLabel ?? '', unit: unitOf(p),
    packs: (p.packs ?? []).map((k) => ({ ...k })),
  };
}

export function cleanBarcodes(list: string[]): string[] {
  return Array.from(new Set(list.map((b) => b.trim()).filter((b) => b !== '')));
}

export function validateProduct(
  d: ProductDraft,
  others: Pick<Product, 'id' | 'name' | 'barcodes' | 'packs'>[],
  selfId: Id | null,
): ProductErrors {
  const e: ProductErrors = {};
  if (!d.name.trim()) e.name = 'Nom obligatoire';
  if (!d.categoryId) e.categoryId = 'Catégorie obligatoire';
  if (!Number.isInteger(d.salePrice) || d.salePrice <= 0) e.salePrice = 'Prix de vente invalide';
  if (!Number.isInteger(d.costPrice) || d.costPrice < 0) e.costPrice = "Prix d'achat invalide";
  if (!Number.isInteger(d.alertThreshold) || d.alertThreshold < 0) e.alertThreshold = 'Seuil invalide';
  if (d.groupName.trim() && !d.variantLabel.trim()) e.variantLabel = 'Format obligatoire';
  const owners = others
    .filter((o) => o.id !== selfId)
    .flatMap((o) =>
      [...o.barcodes, ...(o.packs ?? []).map((k) => k.barcode).filter((b): b is string => !!b)].map((code) => ({ code, name: o.name })),
    );
  const ownerOf = (code: string) => owners.find((x) => x.code === code);
  for (const code of cleanBarcodes(d.barcodes)) {
    const owner = ownerOf(code);
    if (owner) {
      e.barcodes = `Code ${code} déjà utilisé par ${owner.name}`;
      break;
    }
  }
  const own = new Set(cleanBarcodes(d.barcodes));
  for (const k of d.unit === 'kg' ? [] : d.packs) {
    if (!k.label.trim()) { e.packs = 'Paquet : libellé obligatoire'; break; }
    if (!Number.isInteger(k.size) || k.size < 2) { e.packs = 'Paquet : au moins 2 unités'; break; }
    if (!Number.isInteger(k.price) || k.price <= 0) { e.packs = 'Paquet : prix invalide'; break; }
    const code = k.barcode?.trim();
    if (code) {
      const owner = ownerOf(code);
      if (owner) { e.packs = `Code ${code} déjà utilisé par ${owner.name}`; break; }
      if (own.has(code)) { e.packs = `Code ${code} déjà utilisé par ce produit`; break; }
      own.add(code);
    }
  }
  return e;
}

/** Champs à enregistrer pour un produit, à partir d'une fiche validée. */
export function productFromDraft(d: ProductDraft) {
  const group = d.groupName.trim();
  return {
    name: d.name.trim(),
    categoryId: d.categoryId,
    salePrice: d.salePrice,
    costPrice: d.costPrice,
    alertThreshold: d.alertThreshold,
    favorite: d.favorite,
    active: d.active,
    barcodes: cleanBarcodes(d.barcodes),
    photo: d.photo,
    groupName: group || null,
    variantLabel: group ? d.variantLabel.trim() : null,
    unit: d.unit,
    packs: d.unit === 'kg' ? [] : d.packs.map((k) => ({ ...k, label: k.label.trim(), barcode: k.barcode?.trim() || null })),
  };
}
