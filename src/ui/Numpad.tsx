import { Delete } from 'lucide-react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'];

export function pressKey(value: string, key: string, maxLength = 9, keepZeros = false): string {
  if (key === 'del') return value.slice(0, -1);
  const joined = value + key;
  const next = keepZeros ? joined : joined.replace(/^0+(?=\d)/, '');
  return next.length > maxLength ? value : next;
}

interface Props {
  value: string;
  onChange(value: string): void;
  maxLength?: number;
  keepZeros?: boolean;
}

export function Numpad({ value, onChange, maxLength = 9, keepZeros = false }: Props) {
  return (
    <div className="numpad">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          className="numpad-key"
          aria-label={k === 'del' ? 'Effacer' : k}
          onClick={() => onChange(pressKey(value, k, maxLength, keepZeros))}
        >
          {k === 'del' ? <Delete size={22} /> : k}
        </button>
      ))}
    </div>
  );
}
