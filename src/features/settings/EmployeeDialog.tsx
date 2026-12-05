import { useState } from 'react';
import { saveEmployee } from '../../data/actions';
import { useStore } from '../../data/StoreContext';
import type { Employee, Role } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';

export function EmployeeDialog({ employee, onClose }: { employee: Employee | null; onClose(): void }) {
  const store = useStore();
  const [name, setName] = useState(employee?.name ?? '');
  const [role, setRole] = useState<Role>(employee?.role ?? 'cashier');
  const [pin, setPin] = useState('');
  const [active, setActive] = useState(employee?.active ?? true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await saveEmployee(store, { name, role, pin, active }, employee?.id ?? null);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={employee ? employee.name : 'Nouvel employé'}
      onClose={onClose}
      footer={<Button variant="primary" size="lg" block disabled={saving} onClick={() => void save()}>Enregistrer</Button>}
    >
      <Field label="Nom">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Rôle">
        <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="cashier">Caissier</option>
          <option value="manager">Gérante</option>
        </select>
      </Field>
      <Field label="PIN (4 chiffres)" hint={employee ? 'Laisser vide pour garder le PIN actuel' : undefined}>
        <input className="input" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      </Field>
      <label className="check-label">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Actif
      </label>
      {error && <p role="alert" className="field-error">{error}</p>}
    </Modal>
  );
}
