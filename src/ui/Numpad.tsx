import { Delete } from 'lucide-react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del'];
const KEYS_DEC = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'];

export function pressKey(value: string, key: string, maxLength = 9, keepZeros = false, decimal = false): string {
  if (key === 'del') return value.slice(0, -1);
  if (key === ',') return value.includes(',') ? value : value === '' ? '0,' : value + ',';
  if (decimal && /,\d{3}$/.test(value)) return value;
  const joined = value + key;
  const next = keepZeros ? joined : joined.replace(/^0+(?=\d)/, '');
  return next.length > maxLength ? value : next;
}

interface Props {
  value: string;
  onChange(value: string): void;
  maxLength?: number;
  keepZeros?: boolean;
  decimal?: boolean;
}

export function Numpad({ value, onChange, maxLength = 9, keepZeros = false, decimal = false }: Props) {
  return (
    <div className="numpad">
      {(decimal ? KEYS_DEC : KEYS).map((k) => (
        <button
          key={k}
          type="button"
          className="numpad-key"
          aria-label={k === 'del' ? 'Effacer' : k === ',' ? 'Virgule' : k}
          onClick={() => onChange(pressKey(value, k, maxLength, keepZeros, decimal))}
        >
          {k === 'del' ? <Delete size={22} /> : k}
        </button>
      ))}
    </div>
  );
}
