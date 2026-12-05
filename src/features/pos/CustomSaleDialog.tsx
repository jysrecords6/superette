import { useState } from 'react';
import { AmountDialog } from '../../ui/AmountDialog';
import { Field } from '../../ui/Field';

interface Props {
  symbol: string;
  onAdd(label: string, amount: number): void;
  onClose(): void;
}

export function CustomSaleDialog({ symbol, onAdd, onClose }: Props) {
  const [label, setLabel] = useState('');
  return (
    <AmountDialog title="Vente libre" symbol={symbol} confirmLabel="Ajouter" onClose={onClose} onConfirm={(amount) => onAdd(label, amount)}>
      <Field label="Libellé">
        <input className="input" value={label} placeholder="Vente libre" onChange={(e) => setLabel(e.target.value)} />
      </Field>
    </AmountDialog>
  );
}
