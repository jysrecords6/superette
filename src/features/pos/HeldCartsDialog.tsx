import { Trash2 } from 'lucide-react';
import { cartCount, cartTotal } from '../../domain/cart';
import { formatMoney } from '../../domain/money';
import type { HeldCart, Id } from '../../domain/types';
import { Modal } from '../../ui/Modal';

interface Props {
  carts: HeldCart[];
  symbol: string;
  currentCartEmpty: boolean;
  onResume(id: Id): void;
  onDelete(id: Id): void;
  onClose(): void;
}

const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export function HeldCartsDialog({ carts, symbol, currentCartEmpty, onResume, onDelete, onClose }: Props) {
  return (
    <Modal title="Paniers en attente" onClose={onClose}>
      {!currentCartEmpty && <p className="field-error">Videz ou mettez en attente le panier en cours avant d’en reprendre un.</p>}
      <div className="list">
        {carts.map((h) => (
          <div key={h.id} className="list-row">
            <button type="button" className="list-row-main" style={{ border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer' }} disabled={!currentCartEmpty} onClick={() => onResume(h.id)}>
              <span className="list-row-title">{h.label}</span>
              <span className="list-row-sub">
                {time(h.createdAt)} · {cartCount(h.cart)} article(s) · {formatMoney(cartTotal(h.cart), symbol)}
              </span>
            </button>
            <button type="button" className="icon-btn" aria-label={`Supprimer ${h.label}`} onClick={() => onDelete(h.id)}>
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>
    </Modal>
  );
}
