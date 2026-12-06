import { CheckCircle2, Printer } from 'lucide-react';
import { formatMoney } from '../../domain/money';
import type { Sale } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';

interface Props {
  sale: Sale;
  change: number;
  symbol: string;
  onPrint(): void;
  onClose(): void;
}

export function SaleDoneDialog({ sale, change, symbol, onPrint, onClose }: Props) {
  return (
    <Modal
      title="Vente terminée"
      onClose={onClose}
      footer={
        <div className="done-actions">
          <Button size="lg" block onClick={onPrint}>
            <Printer size={20} aria-hidden="true" /> Imprimer la facture
          </Button>
          <Button variant="primary" size="lg" block onClick={onClose}>Nouvelle vente</Button>
        </div>
      }
    >
      <CheckCircle2 size={48} color="var(--accent)" style={{ alignSelf: 'center' }} aria-hidden="true" />
      <p className="done-ticket">Ticket {sale.ticketNumber} · {formatMoney(sale.total, symbol)}</p>
      {change > 0 && (
        <div className="change-due">
          <span>Monnaie à rendre</span>
          <strong className="money">{formatMoney(change, symbol)}</strong>
        </div>
      )}
    </Modal>
  );
}
