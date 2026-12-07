import { useState } from 'react';
import { useAuth } from '../../app/AuthContext';
import { adjustPrice } from '../../data/actions';
import { useStore } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { PRICE_REASONS, validatePriceChange } from '../../domain/pricing';
import type { PriceField, Product } from '../../domain/types';
import { isWeighed } from '../../domain/units';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';

interface Props {
  product: Product;
  field: PriceField;
  symbol: string;
  onClose(): void;
}

export function PriceDialog({ product, field, symbol, onClose }: Props) {
  const store = useStore();
  const { employee } = useAuth();
  const toast = useToast();
  const oldPrice = field === 'sale' ? product.salePrice : product.costPrice;
  const [value, setValue] = useState(String(oldPrice));
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const newPrice = value === '' ? NaN : Number(value);
  const finalReason = reason === 'Autre' ? other.trim() && `Autre — ${other.trim()}` : reason;
  const error = value === '' ? 'Prix invalide' : validatePriceChange(field, oldPrice, newPrice, finalReason);
  const perKg = isWeighed(product) ? '/kg' : '';
  const money = (n: number) => `${formatMoney(n, symbol)}${perKg}`;
  const diff = newPrice - oldPrice;
  const label = field === 'sale' ? 'prix de vente' : 'prix d’achat';

  const confirm = () => {
    try {
      adjustPrice(store, { productId: product.id, field, newPrice, reason: finalReason, employeeId: employee!.id });
      toast.show(field === 'sale' ? 'Prix de vente ajusté' : 'Prix d’achat ajusté');
      onClose();
    } catch (e) {
      toast.show((e as Error).message);
    }
  };

  return (
    <Modal
      title={`Ajuster le ${label}`}
      onClose={onClose}
      footer={
        <Button variant="primary" size="lg" block disabled={error !== null} onClick={confirm}>
          Valider
        </Button>
      }
    >
      <p className="muted">{product.name}</p>
      <output className="amount-display" aria-label="Nouveau prix">{money(Number.isNaN(newPrice) ? 0 : newPrice)}</output>
      <p className="price-preview">
        {money(oldPrice)}
        {!Number.isNaN(newPrice) && diff !== 0 && ` → ${money(newPrice)} (${diff > 0 ? '+' : '−'}${formatMoney(Math.abs(diff), symbol)})`}
      </p>
      <Field label="Motif">
        <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
          <option value="">Choisir…</option>
          {PRICE_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      {reason === 'Autre' && (
        <Field label="Précisez">
          <input className="input" value={other} onChange={(e) => setOther(e.target.value)} />
        </Field>
      )}
      {field === 'cost' && (
        <p className="field-hint">
          Le prix d’achat sert au calcul de la marge des prochaines ventes. Les ventes déjà faites gardent leur prix et leur coût.
        </p>
      )}
      <Numpad value={value} onChange={setValue} maxLength={7} />
    </Modal>
  );
}
