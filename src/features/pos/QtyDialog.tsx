import { useState } from 'react';
import type { CartLine } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';

interface Props {
  line: CartLine;
  onSave(qty: number): void;
  onRemove(): void;
  onClose(): void;
}

export function QtyDialog({ line, onSave, onRemove, onClose }: Props) {
  const [value, setValue] = useState(String(line.qty));
  const [fresh, setFresh] = useState(true);
  const qty = Number(value);
  const valid = value !== '' && Number.isInteger(qty) && qty > 0;
  return (
    <Modal
      title={line.label}
      onClose={onClose}
      footer={
        <>
          <Button variant="danger" size="lg" onClick={onRemove}>Retirer</Button>
          <Button variant="primary" size="lg" block disabled={!valid} onClick={() => onSave(qty)}>Valider</Button>
        </>
      }
    >
      <output className="amount-display" aria-label="Quantité">{value || '0'}</output>
      <Numpad
        value={fresh ? '' : value}
        onChange={(v) => {
          setFresh(false);
          setValue(v);
        }}
        maxLength={4}
      />
    </Modal>
  );
}
