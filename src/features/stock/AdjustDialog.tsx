import { useState } from 'react';
import { useAuth } from '../../app/AuthContext';
import { adjustStock } from '../../data/actions';
import { useStore } from '../../data/StoreContext';
import { ADJUSTMENT_REASONS } from '../../domain/stock';
import type { Product } from '../../domain/types';
import { formatKg, isWeighed, parseKg } from '../../domain/units';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';
import { Tabs } from '../../ui/Tabs';
import { useToast } from '../../ui/Toast';

interface Props {
  product: Product;
  level: number;
  onClose(): void;
}

export function AdjustDialog({ product, level, onClose }: Props) {
  const store = useStore();
  const { employee } = useAuth();
  const toast = useToast();
  const [direction, setDirection] = useState<'out' | 'in'>('out');
  const [value, setValue] = useState('');
  const [reason, setReason] = useState<string>(ADJUSTMENT_REASONS[0]);
  const weighed = isWeighed(product);
  const qty = weighed ? parseKg(value) ?? 0 : Number(value);
  const valid = value !== '' && Number.isInteger(qty) && qty > 0;
  const show = (n: number) => (weighed ? formatKg(n) : String(n));
  const signed = direction === 'in' ? qty : -qty;

  return (
    <Modal
      title={`Ajuster ${product.name}`}
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!valid}
          onClick={() => {
            try {
              adjustStock(store, { productId: product.id, qty: signed, reason, employeeId: employee!.id });
              toast.show('Stock ajusté');
              onClose();
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Valider
        </Button>
      }
    >
      <p className="muted">
        Stock actuel : {show(level)}
        {valid ? ` → ${show(level + signed)}` : ''}
      </p>
      <Tabs items={[{ id: 'out', label: 'Retirer' }, { id: 'in', label: 'Ajouter' }]} value={direction} onChange={(id) => setDirection(id as 'out' | 'in')} ariaLabel="Sens" />
      <Field label="Motif">
        <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
          {ADJUSTMENT_REASONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <output className="amount-display" aria-label="Quantité">{value || '0'}{weighed ? ' kg' : ''}</output>
      <Numpad value={value} onChange={setValue} maxLength={weighed ? 7 : 5} decimal={weighed} />
    </Modal>
  );
}
