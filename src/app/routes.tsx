import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PlusScreen } from './PlusScreen';
import { PosScreen } from '../features/pos/PosScreen';
import { CloseSessionScreen } from '../features/cash-session/CloseSessionScreen';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/caisse" replace />} />
        <Route path="plus" element={<PlusScreen />} />
        <Route path="caisse" element={<PosScreen />} />
        <Route path="caisse/cloture" element={<CloseSessionScreen />} />
        {/* routes des écrans */}
        <Route path="*" element={<p className="empty">Page introuvable</p>} />
      </Route>
    </Routes>
  );
}
