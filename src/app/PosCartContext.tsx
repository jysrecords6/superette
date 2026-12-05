import { createContext, useContext, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { emptyCart } from '../domain/cart';
import type { Cart } from '../domain/types';

interface PosCartApi {
  cart: Cart;
  setCart: Dispatch<SetStateAction<Cart>>;
}

const PosCartContext = createContext<PosCartApi | null>(null);

export function PosCartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(emptyCart);
  const api = useMemo(() => ({ cart, setCart }), [cart]);
  return <PosCartContext.Provider value={api}>{children}</PosCartContext.Provider>;
}

export function usePosCart(): PosCartApi {
  const api = useContext(PosCartContext);
  if (!api) throw new Error('PosCartProvider manquant');
  return api;
}
