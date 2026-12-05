import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useDb } from '../data/StoreContext';
import './devices.css';
import { ReceiptPreviewDialog } from './ReceiptPreviewDialog';
import { ScanSimulatorDialog } from './ScanSimulatorDialog';
import type { Devices } from './types';

const DevicesContext = createContext<Devices | null>(null);

export function DevicesProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [pendingScan, setPendingScan] = useState<((code: string | null) => void) | null>(null);
  const [preview, setPreview] = useState<string[] | null>(null);
  const printerName = db.settings.printerName;

  const devices = useMemo<Devices>(
    () => ({
      scanner: {
        scan: () => new Promise<string | null>((resolve) => setPendingScan(() => resolve)),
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
      {pendingScan && (
        <ScanSimulatorDialog
          products={db.products}
          onPick={(code) => {
            pendingScan(code);
            setPendingScan(null);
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
