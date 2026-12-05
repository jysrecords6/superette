import { useState } from 'react';
import { saveSupplier } from '../../data/actions';
import { useStore } from '../../data/StoreContext';
import type { Supplier } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';

interface Props {
  supplier: Supplier | null;
  onSaved(s: Supplier): void;
  onClose(): void;
}

export function SupplierDialog({ supplier, onSaved, onClose }: Props) {
  const store = useStore();
  const [name, setName] = useState(supplier?.name ?? '');
  const [phone, setPhone] = useState(supplier?.phone ?? '');
  const [note, setNote] = useState(supplier?.note ?? '');
  const [error, setError] = useState('');
  return (
    <Modal
      title={supplier ? supplier.name : 'Nouveau fournisseur'}
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() => {
            try {
              onSaved(saveSupplier(store, { name, phone, note }, supplier?.id ?? null));
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          Enregistrer
        </Button>
      }
    >
      <Field label="Nom" error={error}>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Téléphone">
        <input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Field label="Note">
        <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Modal>
  );
}
