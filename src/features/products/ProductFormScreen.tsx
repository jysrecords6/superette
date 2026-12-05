import { ScanLine, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePosCart } from '../../app/PosCartContext';
import { saveProduct } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { addProduct } from '../../domain/cart';
import { draftFromProduct, emptyProductDraft, type ProductDraft, type ProductErrors } from '../../domain/product';
import { Button } from '../../ui/Button';
import { Field, toInt } from '../../ui/Field';
import { resizeImage } from '../../ui/image';
import { useToast } from '../../ui/Toast';
import './products.css';

export function ProductFormScreen() {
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
  const [draft, setDraft] = useState<ProductDraft>(() =>
    existing ? draftFromProduct(existing) : { ...emptyProductDraft(), barcodes: prefilledCode ? [prefilledCode] : [] },
  );
  const [numbers, setNumbers] = useState(() => ({
    salePrice: existing ? String(existing.salePrice) : '',
    costPrice: existing ? String(existing.costPrice) : '',
    alertThreshold: String(existing?.alertThreshold ?? 5),
  }));
  const [newCode, setNewCode] = useState('');
  const [errors, setErrors] = useState<ProductErrors>({});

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
  const save = () => {
    const result = saveProduct(
      store,
      {
        ...draft,
        salePrice: toInt(numbers.salePrice),
        costPrice: numbers.costPrice.trim() === '' ? 0 : toInt(numbers.costPrice),
        alertThreshold: toInt(numbers.alertThreshold),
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
        <Field label="Catégorie" error={errors.categoryId}>
          <select className="input" value={draft.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">Choisir…</option>
            {db.categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <div className="grid-2">
          <Field label="Prix de vente" error={errors.salePrice} hint={db.settings.currencySymbol}>
            <input className="input" inputMode="numeric" value={numbers.salePrice} onChange={(e) => setNumbers((n) => ({ ...n, salePrice: e.target.value }))} />
          </Field>
          <Field label="Prix d’achat" error={errors.costPrice} hint="Mis à jour à chaque livraison">
            <input className="input" inputMode="numeric" value={numbers.costPrice} onChange={(e) => setNumbers((n) => ({ ...n, costPrice: e.target.value }))} />
          </Field>
          <Field label="Seuil d’alerte" error={errors.alertThreshold} hint="« À commander » à partir de ce stock">
            <input className="input" inputMode="numeric" value={numbers.alertThreshold} onChange={(e) => setNumbers((n) => ({ ...n, alertThreshold: e.target.value }))} />
          </Field>
        </div>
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
    </div>
  );
}
