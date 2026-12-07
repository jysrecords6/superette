import {
  BarChart3, Boxes, KeyRound, Cloud, Lock, Menu, Package, Printer, Receipt, Settings, ShoppingCart, Truck, type LucideIcon,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { Action } from '../domain/permissions';
import { useDevices } from '../devices/DevicesProvider';
import { useAuth } from './AuthContext';
import { LOGO_MARK } from './brand/logos';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  action: Action;
  phone: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/caisse', label: 'Caisse', icon: ShoppingCart, action: 'pos', phone: true },
  { to: '/caisse/session', label: 'Ouverture\u00a0/ Fermeture', icon: KeyRound, action: 'pos', phone: false },
  { to: '/ventes', label: 'Ventes', icon: Receipt, action: 'sales.view', phone: true },
  { to: '/produits', label: 'Produits', icon: Package, action: 'products.edit', phone: false },
  { to: '/stock', label: 'Stock', icon: Boxes, action: 'stock.view', phone: true },
  { to: '/achats', label: 'Achats', icon: Truck, action: 'purchases', phone: false },
  { to: '/rapports', label: 'Rapports', icon: BarChart3, action: 'reports', phone: true },
  { to: '/reglages', label: 'Réglages', icon: Settings, action: 'settings', phone: false },
];

export function StatusPills() {
  const { printer } = useDevices();
  return (
    <>
      <span className="status-pill" title={printer.name ?? 'Aucune imprimante'}>
        <Printer size={16} aria-hidden="true" /> {printer.name ? 'Imprimante ✓' : 'Pas d’imprimante'}
      </span>
      <span className="status-pill" title="Phase 1 : données locales de démonstration">
        <Cloud size={16} aria-hidden="true" /> Mode démo
      </span>
    </>
  );
}

const linkClass = (extra: string) => ({ isActive }: { isActive: boolean }) =>
  ['nav-item', extra, isActive ? 'active' : ''].filter(Boolean).join(' ');

export function NavRail() {
  const { can, lock, employee } = useAuth();
  const items = NAV_ITEMS.filter((i) => can(i.action));
  return (
    <nav className="nav" aria-label="Navigation principale">
      <div className="nav-items">
        <img className="nav-logo tablet-only" src={LOGO_MARK} alt="" />
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.to === '/caisse'} className={linkClass(i.phone ? '' : 'tablet-only')}>
            <i.icon size={22} aria-hidden="true" />
            <span>{i.label}</span>
          </NavLink>
        ))}
        <NavLink to="/plus" className={linkClass('phone-only')}>
          <Menu size={22} aria-hidden="true" />
          <span>Plus</span>
        </NavLink>
      </div>
      <div className="nav-status tablet-only">
        <StatusPills />
        <button type="button" className="nav-item" onClick={lock} aria-label={`Verrouiller (${employee?.name ?? ''})`}>
          <Lock size={22} aria-hidden="true" />
          <span>{employee?.name}</span>
        </button>
      </div>
    </nav>
  );
}
