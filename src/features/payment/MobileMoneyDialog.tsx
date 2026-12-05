import { useState } from 'react';
import { formatMoney } from '../../domain/money';
import { AmountDialog } from '../../ui/AmountDialog';
import { Field } from '../../ui/Field';

interface Props {
  operatorName: string;
  remaining: number;
  symbol: string;
  onAdd(amount: number, reference: string): void;
  onClose(): void;
}

export function MobileMoneyDialog({ operatorName, remaining, symbol, onAdd, onClose }: Props) {
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  return (
    <AmountDialog
      title={operatorName}
      symbol={symbol}
      initial={remaining}
      confirmLabel="Ajouter"
      onClose={onClose}
      onConfirm={(amount) => {
        if (amount > remaining) {
          setError(`Maximum ${formatMoney(remaining, symbol)}`);
          return;
        }
        onAdd(amount, reference);
      }}
    >
      <Field label="Référence de transaction (facultatif)">
        <input className="input" value={reference} onChange={(e) => setReference(e.target.value)} />
      </Field>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </AmountDialog>
  );
}
