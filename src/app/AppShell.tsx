import { Outlet } from 'react-router-dom';
import { LOGO_BANNER } from './brand/logos';
import { NavRail, StatusPills } from './NavRail';

export function AppShell() {
  return (
    <div className="shell">
      <NavRail />
      <div className="statusbar phone-only">
        <img className="statusbar-logo" src={LOGO_BANNER} alt="" />
        <StatusPills />
      </div>
      <main className="shell-main">
        <Outlet />
      </main>
    </div>
  );
}
