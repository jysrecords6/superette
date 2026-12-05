import type { Db } from '../domain/types';

export const MANAGER_PIN_HASH = '96c699407d76b947b03c2f9eaccb3743603f135ea61d81828a281f8d76e6ec60';
export const CASHIER_PIN_HASH = '5f715112f53f3f161faccd00a1b5e370c2769d3e8fa4a7fb07f2b089400f8b8d';

export function makeTestDb(): Db {
  const t = '2026-12-01T08:00:00.000Z';
  return {
    version: 1,
    settings: {
      shopName: 'Supérette Test', address: 'Rue 1', phone: '77 000 00 00', receiptFooter: 'Merci',
      currencySymbol: 'F',
      operators: [
        { id: 'orange', name: 'Orange Money', color: '#FF7900' },
        { id: 'wave', name: 'Wave', color: '#1DC8F2' },
      ],
      autoPrint: false, deviceName: 'Caisse 1', ticketPrefix: 'C1', nextTicketNumber: 1, printerName: null,
    },
    employees: [
      { id: 'emp-gerante', name: 'Aïcha', role: 'manager', pinHash: MANAGER_PIN_HASH, active: true, createdAt: t },
      { id: 'emp-caissier', name: 'Moussa', role: 'cashier', pinHash: CASHIER_PIN_HASH, active: true, createdAt: t },
    ],
    categories: [
      { id: 'cat-boissons', name: 'Boissons', color: '#2563EB', position: 0 },
      { id: 'cat-epicerie', name: 'Épicerie', color: '#D97706', position: 1 },
    ],
    products: [
      { id: 'coca', name: 'Coca-Cola 33 cl', categoryId: 'cat-boissons', salePrice: 400, costPrice: 300, alertThreshold: 5, favorite: true, photo: null, active: true, barcodes: ['111'], createdAt: t, updatedAt: t },
      { id: 'riz', name: 'Riz parfumé 1 kg', categoryId: 'cat-epicerie', salePrice: 900, costPrice: 700, alertThreshold: 5, favorite: false, photo: null, active: true, barcodes: ['222'], createdAt: t, updatedAt: t },
    ],
    suppliers: [{ id: 'sup-1', name: 'Grossiste Central', phone: '', note: '', createdAt: t }],
    cashSessions: [],
    sales: [],
    saleLines: [],
    payments: [],
    purchases: [],
    purchaseLines: [],
    movements: [
      { id: 'mv-init-coca', productId: 'coca', qty: 10, type: 'adjustment', refId: null, reason: 'Stock initial', employeeId: 'emp-gerante', createdAt: t },
    ],
    heldCarts: [],
    inventoryDraft: null,
  };
}
