import { useState, type ReactNode } from 'react';
import { formatMoney } from '../domain/money';
import { Button } from './Button';
import { Modal } from './Modal';
import { Numpad } from './Numpad';

interface Props {
  title: string;
  symbol: string;
  initial?: number | null;
  confirmLabel?: string;
  allowZero?: boolean;
  onConfirm(amount: number): void;
  onClose(): void;
  children?: ReactNode;
}

export function AmountDialog({
  title, symbol, initial = null, confirmLabel = 'Valider', allowZero = false, onConfirm, onClose, children,
}: Props) {
  const [value, setValue] = useState(initial === null ? '' : String(initial));
  const amount = value === '' ? null : Number(value);
  const valid = amount !== null && Number.isInteger(amount) && (allowZero ? amount >= 0 : amount > 0);
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <Button variant="primary" size="lg" block disabled={!valid} onClick={() => valid && onConfirm(amount as number)}>
          {confirmLabel}
        </Button>
      }
    >
      <output className="amount-display" aria-label="Montant saisi">
        {formatMoney(amount ?? 0, symbol)}
      </output>
      {children}
      <Numpad value={value} onChange={setValue} />
    </Modal>
  );
}
