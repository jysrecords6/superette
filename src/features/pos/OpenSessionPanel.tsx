import { useState } from 'react';
import { useAuth } from '../../app/AuthContext';
import { openCashSession } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { formatMoney } from '../../domain/money';
import { Button } from '../../ui/Button';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';

export function OpenSessionPanel() {
  const store = useStore();
  const db = useDb();
  const { employee } = useAuth();
  const toast = useToast();
  const [value, setValue] = useState('');
  const amount = value === '' ? 0 : Number(value);
  return (
    <div className="page">
      <div className="session-card">
        <h1>Caisse fermée</h1>
        <p className="muted">Comptez les espèces présentes dans le tiroir (fond de caisse), puis ouvrez la caisse.</p>
        <output className="amount-display money" aria-label="Fond de caisse">
          {formatMoney(amount, db.settings.currencySymbol)}
        </output>
        <Numpad value={value} onChange={setValue} />
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() => {
            try {
              openCashSession(store, { employeeId: employee!.id, openingFloat: amount });
            } catch (e) {
              toast.show((e as Error).message);
            }
          }}
        >
          Ouvrir la caisse
        </Button>
      </div>
    </div>
  );
}
