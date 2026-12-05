import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface ToastAction {
  label: string;
  onAction(): void;
}
interface ToastItem {
  id: number;
  message: string;
  action?: ToastAction;
}
interface ToastApi {
  show(message: string, action?: ToastAction): void;
}

const ToastContext = createContext<ToastApi | null>(null);
let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (message: string, action?: ToastAction) => {
      const id = nextToastId++;
      setItems((xs) => [...xs, { id, message, action }]);
      setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );
  const api = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onAction();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('ToastProvider manquant');
  return api;
}
