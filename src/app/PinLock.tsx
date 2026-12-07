import { useEffect, useState } from 'react';
import { verifyPin } from '../domain/pin';
import type { Employee } from '../domain/types';
import { initials, roleLabel } from '../data/labels';
import { DEMO_PINS } from '../demo/seed';
import { useDb } from '../data/StoreContext';
import { Button } from '../ui/Button';
import { Numpad } from '../ui/Numpad';
import { useAuth } from './AuthContext';
import { LOGO_BANNER } from './brand/logos';

export function PinLock() {
  const db = useDb();
  const { signIn } = useAuth();
  const [selected, setSelected] = useState<Employee | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selected || pin.length < 4) return;
    let cancelled = false;
    verifyPin(selected, pin)
      .then((ok) => {
        if (cancelled) return;
        if (ok) signIn(selected);
        else {
          setError('Code incorrect');
          setPin('');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setError('Connexion impossible : ouvrez l’application en HTTPS');
        setPin('');
      });
    return () => {
      cancelled = true;
    };
  }, [pin, selected, signIn]);

  return (
    <main className="lock">
      <div className="lock-card">
        <img className="lock-logo" src={LOGO_BANNER} alt="" />
        <h1 className="sr-only">{db.settings.shopName}</h1>
        {selected === null ? (
          <>
            <p className="muted">Qui êtes-vous ?</p>
            <div className="lock-people">
              {db.employees
                .filter((e) => e.active)
                .map((e) => (
                  <button key={e.id} type="button" className="lock-person" onClick={() => setSelected(e)}>
                    <span className="avatar" aria-hidden="true">{initials(e.name)}</span>
                    <span>{e.name}</span>
                    <span className="muted">{roleLabel(e.role)}</span>
                  </button>
                ))}
            </div>
            <p className="muted lock-hint">
              Démo : Aïcha {DEMO_PINS.gerante} · Moussa {DEMO_PINS.caissier}
            </p>
          </>
        ) : (
          <>
            <p>Code de {selected.name}</p>
            <div className="pin-dots" aria-label={`${pin.length} chiffres saisis`}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={i < pin.length ? 'dot filled' : 'dot'} />
              ))}
            </div>
            {error && (
              <p role="alert" className="field-error">
                {error}
              </p>
            )}
            <Numpad
              value={pin}
              maxLength={4}
              keepZeros
              onChange={(v) => {
                setError('');
                setPin(v);
              }}
            />
            <Button
              variant="ghost"
              onClick={() => {
                setSelected(null);
                setPin('');
                setError('');
              }}
            >
              Changer de personne
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
