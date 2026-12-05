import { useState } from 'react';
import { verifyPin } from '../../domain/pin';
import type { Employee, Id } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';

interface Props {
  needsManagerPin: boolean;
  managers: Employee[];
  currentEmployeeId: Id;
  onConfirm(reason: string, byEmployeeId: Id): void;
  onClose(): void;
}

export function VoidDialog({ needsManagerPin, managers, currentEmployeeId, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const submit = async () => {
    if (!reason.trim()) {
      setError('Motif obligatoire');
      return;
    }
    if (!needsManagerPin) {
      onConfirm(reason, currentEmployeeId);
      return;
    }
    for (const m of managers) {
      if (await verifyPin(m, pin)) {
        onConfirm(reason, m.id);
        return;
      }
    }
    setError('PIN de la gérante incorrect');
    setPin('');
  };

  return (
    <Modal
      title="Annuler la vente"
      onClose={onClose}
      footer={
        <Button variant="danger" size="lg" block onClick={() => void submit()}>
          Confirmer l’annulation
        </Button>
      }
    >
      <p className="muted">Les articles seront remis en stock. L’annulation est enregistrée avec le nom de la personne qui l’autorise.</p>
      <Field label="Motif">
        <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      {needsManagerPin && (
        <>
          <span className="field-label">PIN de la gérante</span>
          <div className="pin-dots" aria-label={`${pin.length} chiffres saisis`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < pin.length ? 'dot filled' : 'dot'} />
            ))}
          </div>
          <Numpad value={pin} onChange={(v) => { setError(''); setPin(v); }} maxLength={4} keepZeros />
        </>
      )}
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
    </Modal>
  );
}
