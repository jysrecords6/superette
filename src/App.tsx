import { BrowserRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './app/AuthContext';
import { PinLock } from './app/PinLock';
import { PosCartProvider } from './app/PosCartContext';
import { AppRoutes } from './app/routes';
import './app/shell.css';
import type { Store } from './data/store';
import { StoreProvider } from './data/StoreContext';
import { DevicesProvider } from './devices/DevicesProvider';
import { ToastProvider } from './ui/Toast';

function Gate() {
  const { employee } = useAuth();
  return employee ? <AppRoutes /> : <PinLock />;
}

export function App({ store }: { store: Store }) {
  return (
    <StoreProvider store={store}>
      <ToastProvider>
        <DevicesProvider>
          <AuthProvider>
            <PosCartProvider>
              <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
                <Gate />
              </BrowserRouter>
            </PosCartProvider>
          </AuthProvider>
        </DevicesProvider>
      </ToastProvider>
    </StoreProvider>
  );
}
