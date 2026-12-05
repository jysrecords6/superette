import { useCallback, useMemo } from 'react';
import { renderClosure, renderReceipt } from '../domain/receipt';
import type { Id } from '../domain/types';
import { useStore } from '../data/StoreContext';
import { useToast } from '../ui/Toast';
import { useDevices } from './DevicesProvider';
import { closureDataForSession, receiptDataForSale } from './printing';

export function usePrinting() {
  const store = useStore();
  const { printer } = useDevices();
  const toast = useToast();

  const printLines = useCallback(
    async (build: () => string[]) => {
      const attempt = async (): Promise<void> => {
        try {
          await printer.print(build());
        } catch {
          toast.show('Ticket non imprimé', { label: 'Réessayer', onAction: () => void attempt() });
        }
      };
      await attempt();
    },
    [printer, toast],
  );

  return useMemo(
    () => ({
      printSale: (saleId: Id) => printLines(() => renderReceipt(receiptDataForSale(store.get(), saleId))),
      printClosure: (sessionId: Id) => printLines(() => renderClosure(closureDataForSession(store.get(), sessionId))),
    }),
    [printLines, store],
  );
}
