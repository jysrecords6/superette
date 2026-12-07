import { ScanLine, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePosCart } from '../../app/PosCartContext';
import { saveProduct } from '../../data/actions';
import { employeeName } from '../../data/labels';
import { useDb, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { newId } from '../../data/id';
import { addProduct } from '../../domain/cart';
import { draftFromProduct, emptyProductDraft, type ProductDraft, type ProductErrors } from '../../domain/product';
import { formatMoney } from '../../domain/money';
import type { PriceField } from '../../domain/types';
import { kgInput, parseKg, unitOf } from '../../domain/units';
import { Button } from '../../ui/Button';
import { Field, toInt } from '../../ui/Field';
import { resizeImage } from '../../ui/image';
import { formatDate, formatTime } from '../../ui/dates';
import { useToast } from '../../ui/Toast';
import { PriceDialog } from './PriceDialog';
import './products.css';

/** Remonte le formulaire quand on passe d'une fiche à « Ajouter un format » (même composant, autre route). */
export function ProductFormScreen() {
  const { id } = useParams();
  const [params] = useSearchParams();
  return <ProductForm key={`${id ?? ''}|${params.get('format') ?? ''}`} />;
}

function ProductForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const db = useDb();
  const store = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const { setCart } = usePosCart();
  const { scanner } = useDevices();
  const existing = id ? db.products.find((p) => p.id === id) : undefined;
  const prefilledCode = params.get('code');
  const formatId = params.get('format');
  const source = !existing && formatId ? db.products.find((p) => p.id === formatId) : undefined;
  const [draft, setDraft] = useState<ProductDraft>(() =>
    existing
      ? draftFromProduct(existing)
      : {
          ...emptyProductDraft(source?.categoryId),
          groupName: source?.groupName ?? '',
          name: source?.groupName ? `${source.groupName} ` : '',
          photo: source?.photo ?? null,
          favorite: source?.favorite ?? false,
          unit: source ? unitOf(source) : 'piece',
          barcodes: prefilledCode ? [prefilledCode] : [],
        },
  );
  const initial = existing ?? source;
  const [numbers, setNumbers] = useState(() => {
    const threshold = initial?.alertThreshold ?? 5;
    return {
      salePrice: existing ? String(existing.salePrice) : '',
      costPrice: existing ? String(existing.costPrice) : '',
      alertThreshold: initial && unitOf(initial) === 'kg' ? kgInput(threshold) : String(threshold),
    };
  });
  const [packRows, setPackRows] = useState(() =>
    (existing?.packs ?? []).map((k) => ({ id: k.id, label: k.label, size: String(k.size), price: String(k.price), barcode: k.barcode ?? '' })),
  );
  const [newCode, setNewCode] = useState('');
  const [errors, setErrors] = useState<ProductErrors>({});
  const [adjusting, setAdjusting] = useState<PriceField | null>(null);

  if (id && !existing) {
    return (
      <div className="page">
        <p className="empty">Produit introuvable</p>
      </div>
    );
  }

  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const addCode = (code: string) => {
    if (code.trim()) set('barcodes', [...draft.barcodes, code.trim()]);
    setNewCode('');
  };
  const scan = async () => {
    const code = await scanner.scan();
    if (code) addCode(code);
  };
  const weighed = draft.unit === 'kg';
  const setPack = (id: string, patch: Partial<(typeof packRows)[number]>) =>
    setPackRows((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const groupMates = existing?.groupName ? db.products.filter((p) => p.id !== existing.id && p.groupName === existing.groupName) : [];
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const save = () => {
    const result = saveProduct(
      store,
      {
        ...draft,
        salePrice: toInt(numbers.salePrice),
        costPrice: numbers.costPrice.trim() === '' ? 0 : toInt(numbers.costPrice),
        alertThreshold: weighed ? parseKg(numbers.alertThreshold) ?? -1 : toInt(numbers.alertThreshold),
        packs: weighed
          ? []
          : packRows.map((r) => ({ id: r.id, label: r.label.trim(), size: toInt(r.size), price: toInt(r.price), barcode: r.barcode.trim() === '' ? null : r.barcode.trim() })),
      },
      existing?.id ?? null,
    );
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    toast.show('Produit enregistré');
    if (prefilledCode && !existing) {
      // Arrivé depuis un scan inconnu à la caisse : retour à la caisse avec le produit au panier.
      setCart((c) => addProduct(c, result.product));
      navigate('/caisse');
    } else if (source) {
      navigate(`/produits/${result.product.id}`);
    } else {
      navigate('/produits');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <Link to="/produits" className="muted">← Produits</Link>
          <h1>{existing ? existing.name : 'Nouveau produit'}</h1>
        </div>
      </div>
      <div className="form-card">
        <Field label="Nom" error={errors.name}>
          <input className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} />
        </Field>
        <Field label="Nom du groupe" hint="Ex. Eau AWA — laisser vide si un seul format">
          <input className="input" value={draft.groupName} onChange={(e) => set('groupName', e.target.value)} />
        </Field>
        <Field label="Format" error={errors.variantLabel} hint="Ex. 1,5 L">
          <input className="input" value={draft.variantLabel} onChange={(e) => set('variantLabel', e.target.value)} />
        </Field>
        {existing?.groupName && (
          <div className="field">
            {groupMates.length > 0 && (
              <div className="chips">
                {groupMates.map((p) => (
                  <Link key={p.id} to={`/produits/${p.id}`} className="chip">{p.variantLabel || p.name}</Link>
                ))}
              </div>
            )}
            <div>
              <Button onClick={() => navigate(`/produits/nouveau?format=${existing.id}`)}>Ajouter un format</Button>
            </div>
          </div>
        )}
        <label className="check-label">
          <input
            type="checkbox"
            checked={weighed}
            onChange={(e) => {
              set('unit', e.target.checked ? 'kg' : 'piece');
              setErrors((x) => ({ ...x, unit: undefined }));
            }}
          />
          Vendu au poids (prix au kg)
        </label>
        {errors.unit && <span className="field-error" role="alert">{errors.unit}</span>}
        <Field label="Catégorie" error={errors.categoryId}>
          <select className="input" value={draft.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">Choisir…</option>
            {db.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <div className="grid-2">
          {existing ? (
            <>
              <PriceBox
                label="Prix de vente"
                value={`${money(existing.salePrice)}${weighed ? '/kg' : ''}`}
                onAdjust={() => setAdjusting('sale')}
              />
              <PriceBox
                label="Prix d’achat"
                value={`${money(existing.costPrice)}${weighed ? '/kg' : ''}`}
                hint={
                  existing.lastSupplierCost !== undefined && existing.lastSupplierCost !== existing.costPrice
                    ? `Coût moyen du stock · dernier prix fournisseur ${money(existing.lastSupplierCost)}`
                    : 'Coût moyen du stock, recalculé à chaque livraison'
                }
                onAdjust={() => setAdjusting('cost')}
              />
            </>
          ) : (
            <>
              <Field label={weighed ? 'Prix de vente (par kg)' : 'Prix de vente'} error={errors.salePrice} hint={db.settings.currencySymbol}>
                <input className="input" inputMode="numeric" value={numbers.salePrice} onChange={(e) => setNumbers((n) => ({ ...n, salePrice: e.target.value }))} />
              </Field>
              <Field label={weighed ? 'Prix d’achat (par kg)' : 'Prix d’achat'} error={errors.costPrice} hint="Recalculé à chaque livraison (coût moyen)">
                <input className="input" inputMode="numeric" value={numbers.costPrice} onChange={(e) => setNumbers((n) => ({ ...n, costPrice: e.target.value }))} />
              </Field>
            </>
          )}
          <Field label={weighed ? 'Seuil d’alerte (kg)' : 'Seuil d’alerte'} error={errors.alertThreshold} hint="« À commander » à partir de ce stock">
            <input className="input" inputMode={weighed ? 'decimal' : 'numeric'} value={numbers.alertThreshold} onChange={(e) => setNumbers((n) => ({ ...n, alertThreshold: e.target.value }))} />
          </Field>
        </div>
        {!weighed && (
          <div className="field">
            <span className="field-label">Paquets</span>
            {packRows.map((r, i) => (
              <div key={r.id} className="pack-row">
                <input className="input" aria-label={`Libellé du paquet ${i + 1}`} placeholder="Libellé" value={r.label} onChange={(e) => setPack(r.id, { label: e.target.value })} />
                <input className="input" inputMode="numeric" aria-label={`Unités du paquet ${i + 1}`} placeholder="Unités" value={r.size} onChange={(e) => setPack(r.id, { size: e.target.value })} />
                <input className="input" inputMode="numeric" aria-label={`Prix du paquet ${i + 1}`} placeholder="Prix" value={r.price} onChange={(e) => setPack(r.id, { price: e.target.value })} />
                <input className="input" aria-label={`Code-barres du paquet ${i + 1}`} placeholder="Code-barres (facultatif)" value={r.barcode} onChange={(e) => setPack(r.id, { barcode: e.target.value })} />
                <button type="button" className="btn btn-ghost btn-md" aria-label={`Retirer le paquet ${i + 1}`} onClick={() => setPackRows((rows) => rows.filter((x) => x.id !== r.id))}>
                  <X size={16} />
                </button>
              </div>
            ))}
            <div>
              <Button onClick={() => setPackRows((rows) => [...rows, { id: newId(), label: '', size: '', price: '', barcode: '' }])}>Ajouter un paquet</Button>
            </div>
            {errors.packs && <span className="field-error" role="alert">{errors.packs}</span>}
          </div>
        )}
        <div className="field">
          <span className="field-label">Codes-barres</span>
          <div className="chips">
            {draft.barcodes.map((code) => (
              <span key={code} className="chip">
                {code}
                <button type="button" aria-label={`Retirer le code ${code}`} onClick={() => set('barcodes', draft.barcodes.filter((c) => c !== code))}>
                  <X size={14} />
                </button>
              </span>
            ))}
          </div>
          <div className="toolbar">
            <input
              className="input"
              style={{ flex: 1 }}
              aria-label="Ajouter un code"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCode(newCode);
                }
              }}
            />
            <Button onClick={() => addCode(newCode)}>Ajouter le code</Button>
            <Button onClick={() => void scan()} aria-label="Scanner un code"><ScanLine size={18} /></Button>
          </div>
          {errors.barcodes && <span className="field-error" role="alert">{errors.barcodes}</span>}
        </div>
        <div className="field">
          <span className="field-label">Photo (facultatif)</span>
          <div className="toolbar">
            {draft.photo && <img className="photo-preview" src={draft.photo} alt="" />}
            <input
              type="file"
              accept="image/*"
              aria-label="Choisir une photo"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  set('photo', await resizeImage(file));
                } catch (err) {
                  toast.show((err as Error).message);
                }
              }}
            />
            {draft.photo && <Button variant="ghost" onClick={() => set('photo', null)}>Retirer la photo</Button>}
          </div>
        </div>
        <label className="check-label">
          <input type="checkbox" checked={draft.favorite} onChange={(e) => set('favorite', e.target.checked)} />
          Favori (affiché en premier à la caisse)
        </label>
        <label className="check-label">
          <input type="checkbox" checked={draft.active} onChange={(e) => set('active', e.target.checked)} />
          Actif (décocher pour archiver le produit)
        </label>
        <div className="toolbar">
          <Button variant="primary" size="lg" onClick={save}>Enregistrer</Button>
          <Link to="/produits" className="btn btn-ghost btn-lg">Annuler</Link>
        </div>
      </div>
      {existing && <PriceHistory productId={existing.id} weighed={weighed} />}
      {existing && adjusting && (
        <PriceDialog product={existing} field={adjusting} symbol={db.settings.currencySymbol} onClose={() => setAdjusting(null)} />
      )}
    </div>
  );
}

function PriceBox({ label, value, hint, onAdjust }: { label: string; value: string; hint?: string; onAdjust(): void }) {
  return (
    <div className="field price-box" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="price-box-row">
        <strong className="money">{value}</strong>
        <Button onClick={onAdjust}>Ajuster</Button>
      </div>
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

function PriceHistory({ productId, weighed }: { productId: string; weighed: boolean }) {
  const db = useDb();
  const changes = (db.priceChanges ?? []).filter((c) => c.productId === productId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const money = (n: number) => `${formatMoney(n, db.settings.currencySymbol)}${weighed ? '/kg' : ''}`;
  return (
    <section className="form-card" aria-label="Historique des prix">
      <h2>Historique des prix</h2>
      {changes.length === 0 ? (
        <p className="muted">Aucun changement de prix enregistré</p>
      ) : (
        <div className="list">
          {changes.map((c) => (
            <div key={c.id} className="list-row" style={{ cursor: 'default' }}>
              <span className="list-row-main">
                <span className="list-row-title">
                  {c.field === 'sale' ? 'Prix de vente' : 'Prix d’achat'} : {money(c.oldPrice)} → {money(c.newPrice)}
                </span>
                <span className="list-row-sub">
                  {formatDate(c.createdAt)} {formatTime(c.createdAt)} · {c.reason} · {employeeName(db, c.employeeId)}
                </span>
              </span>
              <span className={`tag ${c.newPrice > c.oldPrice ? 'tag-danger' : 'tag-success'}`}>
                {c.newPrice > c.oldPrice ? '+' : '−'}{formatMoney(Math.abs(c.newPrice - c.oldPrice), db.settings.currencySymbol)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
