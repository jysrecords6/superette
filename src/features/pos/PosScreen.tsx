import { Clock, PauseCircle, PenLine, ScanLine, Search } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/AuthContext';
import { usePosCart } from '../../app/PosCartContext';
import { deleteHeldCart, holdCart, recordSale, resumeHeldCart } from '../../data/actions';
import { useDb, useStockLevels, useStore } from '../../data/StoreContext';
import { useDevices } from '../../devices/DevicesProvider';
import { usePrinting } from '../../devices/usePrinting';
import { addCustomLine, addPack, addProduct, addWeight, cartCount, cartTotal, emptyCart, removeLine, replaceWeight, setQty } from '../../domain/cart';
import { findOpenSession, openedBeforeToday } from '../../domain/cashSession';
import { formatDate } from '../../ui/dates';
import { formatMoney } from '../../domain/money';
import type { PaymentDraft } from '../../domain/payment';
import type { SaleRecords } from '../../domain/sale';
import { findCode, matchesProduct } from '../../domain/search';
import { buildTiles } from '../../domain/tiles';
import { formatStock, isWeighed, packsOf } from '../../domain/units';
import { stockOf, needsRestock } from '../../domain/stock';
import type { Product } from '../../domain/types';
import { PaymentSheet } from '../payment/PaymentSheet';
import { SaleDoneDialog } from '../payment/SaleDoneDialog';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Tabs } from '../../ui/Tabs';
import { useToast } from '../../ui/Toast';
import { CartPanel } from './CartPanel';
import { ChoiceDialog } from './ChoiceDialog';
import { CustomSaleDialog } from './CustomSaleDialog';
import { HeldCartsDialog } from './HeldCartsDialog';
import { OpenSessionPanel } from './OpenSessionPanel';
import './pos.css';
import { ProductGrid } from './ProductGrid';
import { QtyDialog } from './QtyDialog';
import { WeightDialog } from './WeightDialog';

const SCAN_GAP_MS = 50;

type Dialog = null | 'custom' | 'held' | 'cart' | 'pay';
type Choosing =
  | null
  | { kind: 'variant'; products: Product[] }
  | { kind: 'pack'; product: Product }
  | { kind: 'weight'; product: Product; index?: number };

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
  const [choice, setChoice] = useState<Choosing>(null);

  const { printSale } = usePrinting();
  const [done, setDone] = useState<SaleRecords | null>(null);

  // Douchette « clavier » : rafale rapide de chiffres + Entrée hors champ de saisie → code-barres.
  const scanHandler = useRef<((code: string) => void) | null>(null);
  const scanActive = useRef(false);
  useEffect(() => {
    let buffer = '';
    let last = 0;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!scanActive.current) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) {
        buffer = '';
        return;
      }
      const now = e.timeStamp || Date.now();
      const fast = now - last < SCAN_GAP_MS;
      last = now;
      if (/^\d$/.test(e.key)) {
        buffer = fast ? buffer + e.key : e.key;
      } else if (e.key === 'Enter') {
        const code = buffer;
        buffer = '';
        if (fast && code.length >= 4) {
          e.preventDefault();
          scanHandler.current?.(code);
        }
      } else {
        buffer = '';
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const session = findOpenSession(db.cashSessions);
  if (!session) {
    scanActive.current = false;
    return <OpenSessionPanel />;
  }

  const symbol = db.settings.currencySymbol;
  const add = (p: Product) => setCart((c) => addProduct(c, p));
  const pick = (p: Product) => {
    if (isWeighed(p)) setChoice({ kind: 'weight', product: p });
    else if (packsOf(p).length > 0) setChoice({ kind: 'pack', product: p });
    else add(p);
  };

  const handleCode = (code: string) => {
    const hit = findCode(db.products, code);
    if (hit) {
      if (hit.pack) {
        const pack = hit.pack;
        setCart((c) => addPack(c, hit.product, pack));
      } else if (isWeighed(hit.product)) setChoice({ kind: 'weight', product: hit.product });
      else add(hit.product);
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

  scanHandler.current = handleCode;
  scanActive.current = dialog === null && qtyIndex === null && done === null && choice === null;

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = query.trim();
    if (findCode(db.products, code)) {
      handleCode(code);
      setQuery('');
    } else if (/^\d{4,}$/.test(code)) {
      handleCode(code);
      setQuery('');
    }
  };

  // Un toucher ne doit pas laisser le focus sur le bouton : la douchette enverrait « Entrée » dessus.
  const keepFocus = (e: MouseEvent) => e.preventDefault();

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

  const tiles = buildTiles(visible, db.products.filter((p) => p.active));
  const onLineClick = (i: number) => {
    const l = cart.lines[i];
    const p = l?.weighed ? db.products.find((x) => x.id === l.productId) : undefined;
    if (p) setChoice({ kind: 'weight', product: p, index: i });
    else setQtyIndex(i);
  };
  const money = (n: number) => formatMoney(n, symbol);

  const actionTiles = query.trim() ? null : (
    <>
      <button type="button" className="tile tile-action" onMouseDown={keepFocus} onClick={() => setDialog('custom')}>
        <PenLine size={22} aria-hidden="true" />
        <span className="tile-name">Vente libre</span>
      </button>
      <button type="button" className="tile tile-action" onMouseDown={keepFocus} disabled={cart.lines.length === 0} onClick={hold}>
        <PauseCircle size={22} aria-hidden="true" />
        <span className="tile-name">Mettre en attente</span>
      </button>
      {db.heldCarts.length > 0 && (
        <button type="button" className="tile tile-action" onMouseDown={keepFocus} onClick={() => setDialog('held')}>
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
      onLineClick={onLineClick}
      onClear={clearCart}
      onCheckout={() => setDialog('pay')}
    />
  );

  return (
    <div className="pos">
      <div className="pos-catalog">
        {openedBeforeToday(session, new Date()) && (
          <div className="pos-banner" role="alert">
            La caisse est ouverte depuis le {formatDate(session.openedAt)}.{' '}
            <Link to="/caisse/session">Fermez-la puis rouvrez-la avec le montant du tiroir de ce matin.</Link>
          </div>
        )}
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
          <Link to="/caisse/session" className="btn btn-secondary btn-md">Fermer</Link>
        </div>
        {!query.trim() && <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="Catégories" />}
        <ProductGrid
          tiles={tiles}
          categories={db.categories}
          levels={levels}
          symbol={symbol}
          onPickProduct={pick}
          onPickGroup={(products) => setChoice({ kind: 'variant', products })}
          actions={actionTiles}
        />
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
            onLineClick={onLineClick}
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
      {choice?.kind === 'variant' && (
        <ChoiceDialog
          title="Choisir le format"
          onClose={() => setChoice(null)}
          choices={choice.products.map((p) => {
            const level = stockOf(levels, p.id);
            return {
              key: p.id,
              title: p.variantLabel ?? p.name,
              detail: `Stock ${formatStock(p, level)}`,
              price: `${money(p.salePrice)}${isWeighed(p) ? '/kg' : ''}`,
              warn: needsRestock(p, level),
              onSelect: () => {
                setChoice(null);
                pick(p);
              },
            };
          })}
        />
      )}
      {choice?.kind === 'pack' && (
        <ChoiceDialog
          title="À l’unité ou en paquet ?"
          onClose={() => setChoice(null)}
          choices={[
            {
              key: 'unit',
              title: 'À l’unité',
              detail: `Stock ${stockOf(levels, choice.product.id)}`,
              price: money(choice.product.salePrice),
              onSelect: () => {
                add(choice.product);
                setChoice(null);
              },
            },
            ...packsOf(choice.product).map((pack) => ({
              key: pack.id,
              title: pack.label,
              detail: `${pack.size} unités`,
              price: money(pack.price),
              onSelect: () => {
                setCart((c) => addPack(c, choice.product, pack));
                setChoice(null);
              },
            })),
          ]}
        />
      )}
      {choice?.kind === 'weight' && (
        <WeightDialog
          product={choice.product}
          symbol={symbol}
          initialGrams={choice.index === undefined ? undefined : cart.lines[choice.index]?.stockUnits}
          onClose={() => setChoice(null)}
          onSave={(g) => {
            const { product, index } = choice;
            setCart((c) => (index === undefined ? addWeight(c, product, g) : replaceWeight(c, index, product, g)));
            setChoice(null);
          }}
          onRemove={
            choice.index === undefined
              ? undefined
              : () => {
                  const index = choice.index!;
                  setCart((c) => removeLine(c, index));
                  setChoice(null);
                }
          }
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
