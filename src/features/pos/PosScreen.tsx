import { Clock, PauseCircle, PenLine, ScanLine, Search } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { usePosCart } from '../../app/PosCartContext';
import { deleteHeldCart, holdCart, recordSale, resumeHeldCart } from '../../data/actions';
import { useDb, useStockLevels, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { usePrinting } from '../../devices/usePrinting';
import { addCustomLine, addProduct, cartCount, cartTotal, emptyCart, removeLine, setQty } from '../../domain/cart';
import { findOpenSession } from '../../domain/cashSession';
import { formatMoney } from '../../domain/money';
import type { PaymentDraft } from '../../domain/payment';
import type { SaleRecords } from '../../domain/sale';
import { findByBarcode, matchesProduct } from '../../domain/search';
import type { Product } from '../../domain/types';
import { PaymentSheet } from '../payment/PaymentSheet';
import { SaleDoneDialog } from '../payment/SaleDoneDialog';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Tabs } from '../../ui/Tabs';
import { useToast } from '../../ui/Toast';
import { CartPanel } from './CartPanel';
import { CustomSaleDialog } from './CustomSaleDialog';
import { HeldCartsDialog } from './HeldCartsDialog';
import { OpenSessionPanel } from './OpenSessionPanel';
import './pos.css';
import { ProductGrid } from './ProductGrid';
import { QtyDialog } from './QtyDialog';

type Dialog = null | 'custom' | 'held' | 'cart' | 'pay';

export function PosScreen() {
  const db = useDb();
  const store = useStore();
  const levels = useStockLevels();
  const { can, employee } = useAuth();
  const { cart, setCart } = usePosCart();
  const { scanner } = useDevices();
  const toast = useToast();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('fav');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [qtyIndex, setQtyIndex] = useState<number | null>(null);

  const { printSale } = usePrinting();
  const [done, setDone] = useState<SaleRecords | null>(null);

  const session = findOpenSession(db.cashSessions);
  if (!session) return <OpenSessionPanel />;

  const symbol = db.settings.currencySymbol;
  const add = (p: Product) => setCart((c) => addProduct(c, p));

  const handleCode = (code: string) => {
    const product = findByBarcode(db.products, code);
    if (product) {
      add(product);
      return;
    }
    if (can('products.edit')) {
      toast.show(`Code ${code} inconnu`, {
        label: 'Créer ce produit',
        onAction: () => navigate(`/produits/nouveau?code=${encodeURIComponent(code)}`),
      });
    } else {
      toast.show(`Produit inconnu (${code})`);
    }
  };

  const scan = async () => {
    const code = await scanner.scan();
    if (code) handleCode(code);
  };

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const product = findByBarcode(db.products, query);
    if (product) {
      add(product);
      setQuery('');
    }
  };

  const clearCart = () => {
    const previous = cart;
    setCart(emptyCart);
    toast.show('Panier vidé', { label: 'Annuler', onAction: () => setCart(previous) });
  };

  const hold = () => {
    holdCart(store, cart, '');
    setCart(emptyCart);
    toast.show('Panier mis en attente');
  };

  const completeSale = (payments: PaymentDraft[]): boolean => {
    try {
      const records = recordSale(store, { cart, payments, employeeId: employee!.id });
      setCart(emptyCart);
      setDialog(null);
      setDone(records);
      if (db.settings.autoPrint) void printSale(records.sale.id);
      return true;
    } catch (e) {
      toast.show((e as Error).message);
      return false;
    }
  };

  const categories = [...db.categories].sort((a, b) => a.position - b.position);
  const tabs = [{ id: 'fav', label: 'Favoris' }, ...categories.map((c) => ({ id: c.id, label: c.name })), { id: 'all', label: 'Tout' }];
  const visible = db.products.filter((p) => {
    if (!p.active) return false;
    if (query.trim()) return matchesProduct(p, query);
    if (tab === 'fav') return p.favorite;
    if (tab === 'all') return true;
    return p.categoryId === tab;
  });

  const actionTiles = query.trim() ? null : (
    <>
      <button type="button" className="tile tile-action" onClick={() => setDialog('custom')}>
        <PenLine size={22} aria-hidden="true" />
        <span className="tile-name">Vente libre</span>
      </button>
      <button type="button" className="tile tile-action" disabled={cart.lines.length === 0} onClick={hold}>
        <PauseCircle size={22} aria-hidden="true" />
        <span className="tile-name">Mettre en attente</span>
      </button>
      {db.heldCarts.length > 0 && (
        <button type="button" className="tile tile-action" onClick={() => setDialog('held')}>
          <Clock size={22} aria-hidden="true" />
          <span className="tile-name">Paniers en attente ({db.heldCarts.length})</span>
        </button>
      )}
    </>
  );

  const cartPanel = (
    <CartPanel
      cart={cart}
      symbol={symbol}
      onLineClick={setQtyIndex}
      onClear={clearCart}
      onCheckout={() => setDialog('pay')}
    />
  );

  return (
    <div className="pos">
      <div className="pos-catalog">
        <div className="pos-search">
          <div className="search-box">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="Rechercher un produit"
              placeholder="Rechercher ou scanner"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKey}
            />
            <button type="button" className="icon-btn" aria-label="Scanner" onClick={() => void scan()}>
              <ScanLine size={20} />
            </button>
          </div>
          <Link to="/caisse/cloture" className="btn btn-secondary btn-md">Clôturer</Link>
        </div>
        {!query.trim() && <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="Catégories" />}
        <ProductGrid products={visible} categories={db.categories} levels={levels} symbol={symbol} onPick={add} actions={actionTiles} />
      </div>
      {cartPanel}
      <div className="pos-cartbar">
        <Button variant="primary" size="lg" block onClick={() => setDialog('cart')}>
          Panier · {cartCount(cart)} · {formatMoney(cartTotal(cart), symbol)}
        </Button>
      </div>

      {dialog === 'cart' && (
        <Modal title="Panier" onClose={() => setDialog(null)}>
          <CartPanel
            cart={cart}
            symbol={symbol}
            onLineClick={setQtyIndex}
            onClear={clearCart}
            onCheckout={() => setDialog('pay')}
          />
        </Modal>
      )}
      {qtyIndex !== null && cart.lines[qtyIndex] && (
        <QtyDialog
          line={cart.lines[qtyIndex]}
          onClose={() => setQtyIndex(null)}
          onSave={(qty) => {
            setCart((c) => setQty(c, qtyIndex, qty));
            setQtyIndex(null);
          }}
          onRemove={() => {
            setCart((c) => removeLine(c, qtyIndex));
            setQtyIndex(null);
          }}
        />
      )}
      {dialog === 'custom' && (
        <CustomSaleDialog
          symbol={symbol}
          onClose={() => setDialog(null)}
          onAdd={(label, amount) => {
            setCart((c) => addCustomLine(c, label, amount));
            setDialog(null);
          }}
        />
      )}
      {dialog === 'held' && (
        <HeldCartsDialog
          carts={db.heldCarts}
          symbol={symbol}
          currentCartEmpty={cart.lines.length === 0}
          onClose={() => setDialog(null)}
          onDelete={(id) => deleteHeldCart(store, id)}
          onResume={(id) => {
            setCart(resumeHeldCart(store, id));
            setDialog(null);
          }}
        />
      )}
      {dialog === 'pay' && (
        <PaymentSheet
          total={cartTotal(cart)}
          settings={db.settings}
          onCancel={() => setDialog(null)}
          onDone={completeSale}
        />
      )}
      {done && (
        <SaleDoneDialog
          sale={done.sale}
          change={done.payments.reduce((sum, p) => sum + p.change, 0)}
          symbol={symbol}
          onReprint={() => void printSale(done.sale.id)}
          onClose={() => setDone(null)}
        />
      )}
    </div>
  );
}
