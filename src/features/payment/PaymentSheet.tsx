import { Banknote, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { methodLabel } from '../../data/labels';
import { quickCashAmounts } from '../../domain/cash';
import { formatMoney } from '../../domain/money';
import { cashPayment, isCovered, mobilePayment, remainingDue, totalChange, type PaymentDraft } from '../../domain/payment';
import type { Settings } from '../../domain/types';
import { AmountDialog } from '../../ui/AmountDialog';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { OperatorBlock } from './OperatorBlock';
import './payment.css';

interface Props {
  total: number;
  settings: Settings;
  onCancel(): void;
  onDone(payments: PaymentDraft[]): boolean | void;
}

export function PaymentSheet({ total, settings, onCancel, onDone }: Props) {
  const [payments, setPayments] = useState<PaymentDraft[]>([]);
  const [asking, setAsking] = useState<'cash' | 'part' | null>(null);
  const submitted = useRef(false);
  const symbol = settings.currencySymbol;
  const money = (n: number) => formatMoney(n, symbol);
  const remaining = remainingDue(total, payments);
  const covered = isCovered(total, payments);
  const change = totalChange(payments);

  const add = (p: PaymentDraft | null) => {
    if (p) setPayments((ps) => [...ps, p]);
  };
  const submit = (list: PaymentDraft[]) => {
    if (submitted.current || !isCovered(total, list)) return;
    submitted.current = true;
    try {
      if (onDone(list) === false) submitted.current = false;
    } catch (e) {
      submitted.current = false;
      throw e;
    }
  };
  const finish = () => submit(payments);
  const payWith = (operatorId: string) => {
    const p = mobilePayment(operatorId, remaining, remaining, '');
    if (p) submit([...payments, p]);
  };

  return (
    <Modal
      title="Paiement"
      wide
      onClose={onCancel}
      footer={
        covered ? (
          <Button variant="primary" size="lg" block onClick={finish}>
            Terminer la vente
          </Button>
        ) : undefined
      }
    >
      <div className="pay-total">
        <div className="amount-display money">{money(covered ? total : remaining)}</div>
        <div className="muted">{covered ? 'Payé' : payments.length > 0 ? 'Reste à payer' : 'À payer'}</div>
      </div>

      {payments.length > 0 && (
        <div className="list">
          {payments.map((p, i) => (
            <div key={i} className="list-row">
              <span className="list-row-main">
                <span className="list-row-title">{methodLabel(settings, p.method)}</span>
                {p.received !== null && <span className="list-row-sub">Reçu {money(p.received)}</span>}
                {p.reference && <span className="list-row-sub">Réf. {p.reference}</span>}
              </span>
              <span className="money">{money(p.amount)}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Retirer le paiement ${methodLabel(settings, p.method)}`}
                onClick={() => setPayments((ps) => ps.filter((_, j) => j !== i))}
              >
                <X size={18} />
              </button>
            </div>
          ))}
        </div>
      )}

      {covered && change > 0 && (
        <div className="change-due" role="status" aria-label="Monnaie à rendre">
          <span>Monnaie à rendre</span>
          <strong className="money">{money(change)}</strong>
        </div>
      )}

      {!covered && (
        <>
          <div className="pay-row">
            <span className="pay-row-label">Espèces</span>
            <div className="pay-row-options">
              {payments.length === 0 &&
                quickCashAmounts(remaining).map((a) => (
                  <Button key={a} onClick={() => add(cashPayment(remaining, a))}>
                    {money(a)}
                  </Button>
                ))}
              <Button onClick={() => setAsking('cash')}>{payments.length === 0 ? 'Autre' : 'Saisir le montant'}</Button>
            </div>
          </div>
          {settings.operators.length > 0 && (
            <>
              <div className="pay-section-title">Mobile Money</div>
              <div className="op-blocks">
                {settings.operators.map((o) => (
                  <OperatorBlock key={o.id} operator={o} amountLabel={money(remaining)} onPay={() => payWith(o.id)} />
                ))}
              </div>
              {payments.length === 0 && (
                <Button size="lg" block onClick={() => setAsking('part')}>
                  <Banknote size={20} aria-hidden="true" /> Payer une partie en espèces
                </Button>
              )}
            </>
          )}
        </>
      )}

      {asking && (
        <AmountDialog
          title={asking === 'part' ? 'Partie payée en espèces' : 'Espèces reçues'}
          symbol={symbol}
          confirmLabel="Ajouter"
          onClose={() => setAsking(null)}
          onConfirm={(amount) => {
            add(cashPayment(remaining, amount));
            setAsking(null);
          }}
        />
      )}
    </Modal>
  );
}
