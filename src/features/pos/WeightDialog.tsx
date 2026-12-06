import { useState } from 'react';
import { formatMoney } from '../../domain/money';
import type { Product } from '../../domain/types';
import { formatKg, kgInput, parseKg, weighedPrice } from '../../domain/units';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Numpad } from '../../ui/Numpad';

interface Props { product: Product; symbol: string; initialGrams?: number; onSave(grams: number): void; onRemove?(): void; onClose(): void }

export function WeightDialog({ product, symbol, initialGrams, onSave, onRemove, onClose }: Props) {
  const [value, setValue] = useState(initialGrams ? kgInput(initialGrams) : '');
  const [fresh, setFresh] = useState(true);
  const grams = parseKg(value);
  const valid = grams !== null && grams > 0;
  const money = (n: number) => formatMoney(n, symbol);
  return (
    <Modal
      title="Poids (kg)"
      onClose={onClose}
      footer={
        <>
          {onRemove && <Button variant="danger" size="lg" onClick={onRemove}>Retirer</Button>}
          <Button variant="primary" size="lg" block disabled={!valid} onClick={() => valid && onSave(grams)}>
            {onRemove ? 'Valider' : 'Ajouter'}
          </Button>
        </>
      }
    >
      <p className="muted">{product.name} · {money(product.salePrice)}/kg</p>
      <output className="amount-display" aria-label="Poids">{value || '0'} kg</output>
      <p className="weight-total">
        {valid ? `${formatKg(grams)} × ${money(product.salePrice)}/kg = ${money(weighedPrice(product.salePrice, grams))}` : 'Saisissez le poids'}
      </p>
      <Numpad
        value={fresh && initialGrams ? '' : value}
        onChange={(v) => {
          setFresh(false);
          setValue(v);
        }}
        decimal maxLength={7} />
    </Modal>
  );
}
