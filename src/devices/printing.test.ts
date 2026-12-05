import { addProduct, emptyCart } from '../domain/cart';
import { cashPayment } from '../domain/payment';
import { closeCashSession, openCashSession, recordSale } from '../data/actions';
import { createStore } from '../data/store';
import { makeTestDb } from '../data/testDb';
import { closureDataForSession, receiptDataForSale } from './printing';

function setup() {
  const store = createStore(makeTestDb());
  const session = openCashSession(store, { employeeId: 'emp-caissier', openingFloat: 5000 });
  const coca = store.get().products.find((p) => p.id === 'coca')!;
  const cart = addProduct(addProduct(emptyCart, coca), coca);
  const r = recordSale(store, { cart, payments: [cashPayment(800, 1000)!], employeeId: 'emp-caissier' });
  return { store, session, saleId: r.sale.id };
}

test('données du ticket d’une vente', () => {
  const { store, saleId } = setup();
  const d = receiptDataForSale(store.get(), saleId);
  expect(d).toMatchObject({
    shopName: 'Supérette Test', ticketNumber: 'C1-000001', cashierName: 'Moussa', total: 800, symbol: 'F', voided: false,
    lines: [{ label: 'Coca-Cola 33 cl', qty: 2, unitPrice: 400 }],
    payments: [{ label: 'Espèces', amount: 800, received: 1000, change: 200 }],
  });
});

test('données du rapport de clôture', () => {
  const { store, session } = setup();
  closeCashSession(store, { employeeId: 'emp-gerante', countedCash: 5800 });
  expect(closureDataForSession(store.get(), session.id)).toMatchObject({
    employeeName: 'Aïcha', openingFloat: 5000, cashSales: 800, expected: 5800, counted: 5800,
    byMethod: [{ label: 'Espèces', amount: 800 }],
  });
});

test('erreurs explicites', () => {
  const { store, session } = setup();
  expect(() => receiptDataForSale(store.get(), 'inconnue')).toThrow('Vente introuvable');
  expect(() => closureDataForSession(store.get(), session.id)).toThrow('Session non clôturée');
});
