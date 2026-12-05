import { useState } from 'react';
import { matchesProduct } from '../domain/search';
import type { Product } from '../domain/types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface Props {
  products: Product[];
  onPick(code: string | null): void;
}

export function ScanSimulatorDialog({ products, onPick }: Props) {
  const [query, setQuery] = useState('');
  const visible = products.filter((p) => p.active && p.barcodes.length > 0 && matchesProduct(p, query)).slice(0, 12);
  return (
    <Modal title="Scanner (simulation)" onClose={() => onPick(null)}>
      <p className="muted">En phase 1, le scan est simulé : choisissez un produit ou saisissez un code.</p>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) onPick(query.trim());
        }}
      >
        <input className="input" style={{ flex: 1 }} placeholder="Code ou nom" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button type="submit" variant="primary">Valider</Button>
      </form>
      <div className="list">
        {visible.map((p) => (
          <button key={p.id} type="button" className="list-row" onClick={() => onPick(p.barcodes[0])}>
            <span className="list-row-main">
              <span className="list-row-title">{p.name}</span>
              <span className="list-row-sub">{p.barcodes[0]}</span>
            </span>
          </button>
        ))}
      </div>
      <Button variant="ghost" onClick={() => onPick('9999999999999')}>Simuler un code inconnu</Button>
    </Modal>
  );
}
