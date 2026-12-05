import type { ReactNode } from 'react';

export const toInt = (s: string): number => (s.trim() === '' ? Number.NaN : Number(s));

interface Props {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ label, error, hint, children }: Props) {
  // Le <label> n'entoure que le libellé et le champ : l'indication et l'erreur restent
  // en dehors, pour que le nom accessible du champ soit exactement `label`.
  return (
    <div className="field">
      <label className="field">
        <span className="field-label">{label}</span>
        {children}
      </label>
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
