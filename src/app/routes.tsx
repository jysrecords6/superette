import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';
import { PlusScreen } from './PlusScreen';
import { PosScreen } from '../features/pos/PosScreen';
import { RequirePermission } from './RequirePermission';
import { SalesScreen } from '../features/sales/SalesScreen';
import { SaleDetailScreen } from '../features/sales/SaleDetailScreen';
import { CloseSessionScreen } from '../features/cash-session/CloseSessionScreen';
import { SessionScreen } from '../features/cash-session/SessionScreen';
import { ProductsScreen } from '../features/products/ProductsScreen';
import { ProductFormScreen } from '../features/products/ProductFormScreen';
import { StockScreen } from '../features/stock/StockScreen';
import { InventoryScreen } from '../features/stock/InventoryScreen';
import { PurchasesScreen } from '../features/purchases/PurchasesScreen';
import { PurchaseFormScreen } from '../features/purchases/PurchaseFormScreen';
import { ReportsScreen } from '../features/reports/ReportsScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/caisse" replace />} />
        <Route path="plus" element={<PlusScreen />} />
        <Route path="caisse" element={<PosScreen />} />
        <Route path="caisse/session" element={<SessionScreen />} />
        <Route path="caisse/cloture" element={<CloseSessionScreen />} />
        <Route path="ventes" element={<RequirePermission action="sales.view"><SalesScreen /></RequirePermission>} />
        <Route path="ventes/:id" element={<RequirePermission action="sales.view"><SaleDetailScreen /></RequirePermission>} />
        <Route path="produits" element={<RequirePermission action="products.edit"><ProductsScreen /></RequirePermission>} />
        <Route path="produits/nouveau" element={<RequirePermission action="products.edit"><ProductFormScreen /></RequirePermission>} />
        <Route path="produits/:id" element={<RequirePermission action="products.edit"><ProductFormScreen /></RequirePermission>} />
        <Route path="stock" element={<RequirePermission action="stock.view"><StockScreen /></RequirePermission>} />
        <Route path="stock/inventaire" element={<RequirePermission action="stock.adjust"><InventoryScreen /></RequirePermission>} />
        <Route path="achats" element={<RequirePermission action="purchases"><PurchasesScreen /></RequirePermission>} />
        <Route path="achats/nouvelle" element={<RequirePermission action="purchases"><PurchaseFormScreen /></RequirePermission>} />
        <Route path="rapports" element={<RequirePermission action="reports"><ReportsScreen /></RequirePermission>} />
        <Route path="reglages" element={<RequirePermission action="settings"><SettingsScreen /></RequirePermission>} />
        {/* routes des écrans */}
        <Route path="*" element={<p className="empty">Page introuvable</p>} />
      </Route>
    </Routes>
  );
}
