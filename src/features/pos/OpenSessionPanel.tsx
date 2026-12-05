import { useState } from 'react';
import { useAuth } from '../../app/AuthContext';
import { openCashSession } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { lastClosedSession } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import { Button } from '../../ui/Button';
import { Numpad } from '../../ui/Numpad';
import { useToast } from '../../ui/Toast';

export function OpenSessionPanel({ onOpened }: { onOpened?: () => void }) {
  const store = useStore();
  const db = useDb();
  const { employee } = useAuth();
  const toast = useToast();
  const [value, setValue] = useState('');
  const amount = value === '' ? 0 : Number(value);
  const money = (n: number) => formatMoney(n, db.settings.currencySymbol);
  const previous = lastClosedSession(db.cashSessions);
  const previousFloat = previous?.openingFloat ?? null;
  return (
    <div className="page">
      <div className="session-card">
        <h1>Ouverture de caisse</h1>
        <p className="muted">Comptez les espèces présentes dans le tiroir ce matin (fond de caisse), saisissez le montant, puis ouvrez la caisse.</p>
        <output className="amount-display money" aria-label="Fond de caisse">
          {money(amount)}
        </output>
        {previousFloat !== null && previousFloat > 0 && (
          <Button size="md" onClick={() => setValue(String(previousFloat))}>
            Même fond que la dernière fois : {money(previousFloat)}
          </Button>
        )}
        <Numpad value={value} onChange={setValue} />
        <Button
          variant="primary"
          size="lg"
          block
          onClick={() => {
            try {
              openCashSession(store, { employeeId: employee!.id, openingFloat: amount });
              toast.show(`Caisse ouverte avec ${money(amount)} en tiroir`);
              onOpened?.();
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
