import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PlusScreen } from './PlusScreen';
import { PosScreen } from '../features/pos/PosScreen';
import { RequirePermission } from './RequirePermission';
import { SalesScreen } from '../features/sales/SalesScreen';
import { SaleDetailScreen } from '../features/sales/SaleDetailScreen';
import { CloseSessionScreen } from '../features/cash-session/CloseSessionScreen';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/caisse" replace />} />
        <Route path="plus" element={<PlusScreen />} />
        <Route path="caisse" element={<PosScreen />} />
        <Route path="caisse/cloture" element={<CloseSessionScreen />} />
        <Route path="ventes" element={<RequirePermission action="sales.view"><SalesScreen /></RequirePermission>} />
        <Route path="ventes/:id" element={<RequirePermission action="sales.view"><SaleDetailScreen /></RequirePermission>} />
        {/* routes des écrans */}
        <Route path="*" element={<p className="empty">Page introuvable</p>} />
      </Route>
    </Routes>
  );
}
