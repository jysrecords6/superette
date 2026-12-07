import { Banknote } from 'lucide-react';
import { initials, methodLabel } from '../../data/labels';
import { CASH, type Settings } from '../../domain/types';
import { OPERATOR_LOGOS } from './operatorLogos';
import './payment.css';

interface Props {
  settings: Settings;
  method: string;
  size?: number;
}

/** Petite pastille du moyen de paiement : logo Wave / Orange Money, billets pour les espèces, initiales sinon. */
export function PaymentMethodIcon({ settings, method, size = 32 }: Props) {
  const label = methodLabel(settings, method);
  const style = { width: size, height: size };
  if (method === CASH) {
    return (
      <span className="pm-icon pm-icon-cash" style={style} role="img" aria-label={label}>
        <Banknote size={Math.round(size * 0.6)} aria-hidden="true" />
      </span>
    );
  }
  const logo = OPERATOR_LOGOS[method];
  if (logo) {
    return (
      <span
        className={`pm-icon pm-icon-logo pm-icon-${method}`}
        style={{ ...style, backgroundImage: `url(${logo})` }}
        role="img"
        aria-label={label}
      />
    );
  }
  const color = settings.operators.find((o) => o.id === method)?.color ?? 'var(--muted)';
  return (
    <span className="pm-icon pm-icon-other" style={{ ...style, background: color, fontSize: size * 0.38 }} role="img" aria-label={label}>
      {initials(label)}
    </span>
  );
}
