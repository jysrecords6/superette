import { useState } from 'react';
import { updateSettings } from '../../data/actions';
import { useDb, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { center, RECEIPT_WIDTH } from '../../domain/receipt';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';

const SIMULATED_PRINTERS = ['Imprimante démo 58 mm'];

export function PrinterSection() {
  const db = useDb();
  const store = useStore();
  const { printer } = useDevices();
  const toast = useToast();
  const [searching, setSearching] = useState(false);
  const name = db.settings.printerName;

  return (
    <section className="report-card" aria-label="Imprimante">
      <h2>Imprimante</h2>
      <p className="muted">
        En phase 1, l’imprimante Bluetooth est simulée : le ticket s’affiche à l’écran. La vraie imprimante 58 mm sera branchée en phase 3.
      </p>
      {name ? (
        <div className="toolbar">
          <strong>{name}</strong>
          <Button
            onClick={() =>
              printer
                .print([center(db.settings.shopName), '-'.repeat(RECEIPT_WIDTH), center('Test d’impression'), center('Tout fonctionne !')])
                .catch((e: Error) => toast.show(e.message))
            }
          >
            Imprimer un test
          </Button>
          <Button variant="ghost" onClick={() => updateSettings(store, { printerName: null })}>Déconnecter</Button>
        </div>
      ) : (
        <>
          <p>Aucune imprimante associée</p>
          <Button onClick={() => setSearching(true)}>Rechercher une imprimante</Button>
          {searching && (
            <div className="list">
              {SIMULATED_PRINTERS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className="list-row"
                  aria-label={`Connecter ${p}`}
                  onClick={() => {
                    updateSettings(store, { printerName: p });
                    setSearching(false);
                  }}
                >
                  <span className="list-row-main list-row-title">{p}</span>
                  <span className="tag tag-success">Connecter</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <label className="check-label">
        <input type="checkbox" checked={db.settings.autoPrint} onChange={(e) => updateSettings(store, { autoPrint: e.target.checked })} />
        Imprimer la facture automatiquement après chaque vente
      </label>
    </section>
  );
}
