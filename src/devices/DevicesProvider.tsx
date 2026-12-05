import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useDb } from '../data/StoreContext';
import './devices.css';
import { ReceiptPreviewDialog } from './ReceiptPreviewDialog';
import { ScanSimulatorDialog } from './ScanSimulatorDialog';
import type { Devices } from './types';

const DevicesContext = createContext<Devices | null>(null);

type ScanResolver = (code: string | null) => void;

export function DevicesProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const pendingRef = useRef<ScanResolver | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [preview, setPreview] = useState<string[] | null>(null);
  const printerName = db.settings.printerName;

  useEffect(
    () => () => {
      pendingRef.current?.(null);
      pendingRef.current = null;
    },
    [],
  );

  const devices = useMemo<Devices>(
    () => ({
      scanner: {
        scan: () =>
          new Promise<string | null>((resolve) => {
            pendingRef.current?.(null);
            pendingRef.current = resolve;
            setScanOpen(true);
          }),
      },
      printer: {
        name: printerName,
        print: (lines: string[]) => {
          if (printerName === null) return Promise.reject(new Error('Aucune imprimante'));
          setPreview(lines);
          return Promise.resolve();
        },
      },
    }),
    [printerName],
  );

  return (
    <DevicesContext.Provider value={devices}>
      {children}
      {scanOpen && (
        <ScanSimulatorDialog
          products={db.products}
          onPick={(code) => {
            const resolve = pendingRef.current;
            pendingRef.current = null;
            setScanOpen(false);
            resolve?.(code);
          }}
        />
      )}
      {preview && <ReceiptPreviewDialog lines={preview} onClose={() => setPreview(null)} />}
    </DevicesContext.Provider>
  );
}

export function useDevices(): Devices {
  const devices = useContext(DevicesContext);
  if (!devices) throw new Error('DevicesProvider manquant');
  return devices;
}
