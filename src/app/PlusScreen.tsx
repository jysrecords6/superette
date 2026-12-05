import { Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { roleLabel } from '../data/labels';
import { useAuth } from './AuthContext';
import { NAV_ITEMS, StatusPills } from './NavRail';

export function PlusScreen() {
  const { can, lock, employee } = useAuth();
  const items = NAV_ITEMS.filter((i) => !i.phone && can(i.action));
  return (
    <div className="page">
      <h1>Plus</h1>
      {items.length > 0 && (
        <div className="list">
          {items.map((i) => (
            <Link key={i.to} to={i.to} className="list-row">
              <i.icon size={20} aria-hidden="true" />
              <span className="list-row-main list-row-title">{i.label}</span>
            </Link>
          ))}
        </div>
      )}
      <div className="toolbar">
        <StatusPills />
      </div>
      <div className="list">
        <button type="button" className="list-row" onClick={lock} aria-label={`Verrouiller (${employee?.name ?? ''})`}>
          <Lock size={20} aria-hidden="true" />
          <span className="list-row-main">
            <span className="list-row-title">Changer d’utilisateur</span>
            <span className="list-row-sub">
              {employee?.name} · {employee ? roleLabel(employee.role) : ''}
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
