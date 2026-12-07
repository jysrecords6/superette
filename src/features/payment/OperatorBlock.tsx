import type { MobileMoneyOperator } from '../../domain/types';
import { OPERATOR_LOGOS } from './operatorLogos';

interface Props {
  operator: MobileMoneyOperator;
  amountLabel: string;
  onPay(): void;
}

/** Bloc façon widget : un appui encaisse tout le reste dû avec cet opérateur. */
export function OperatorBlock({ operator, amountLabel, onPay }: Props) {
  const logo = OPERATOR_LOGOS[operator.id];
  return (
    <button
      type="button"
      className={`op-block${logo ? ` op-block-${operator.id}` : ''}`}
      style={logo ? undefined : { background: operator.color }}
      aria-label={`Payer ${amountLabel} avec ${operator.name}`}
      onClick={onPay}
    >
      {logo ? (
        <img className="op-block-logo" src={logo} alt={operator.name} />
      ) : (
        <span className="op-block-name">{operator.name}</span>
      )}
      <span className="op-block-amount money">{amountLabel}</span>
    </button>
  );
}
