import { Outlet } from 'react-router-dom';
import { NavRail, StatusPills } from './NavRail';

export function AppShell() {
  return (
    <div className="shell">
      <NavRail />
      <div className="statusbar phone-only">
        <StatusPills />
      </div>
      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  );
}
