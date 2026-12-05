import { useState } from 'react';
import { ClosuresReport } from './ClosuresReport';
import { DrawerReport } from './DrawerReport';
import './reports.css';
import { SalesReport } from './SalesReport';

const SECTIONS = [
  { id: 'sales', label: 'Ventes' },
  { id: 'drawer', label: 'Tiroir-caisse' },
  { id: 'closures', label: 'Clôtures' },
] as const;
type Section = (typeof SECTIONS)[number]['id'];

export function ReportsScreen() {
  const [section, setSection] = useState<Section>('sales');
  return (
    <div className="reports">
      <nav className="reports-menu" aria-label="Rapports">
        <h1>Rapports</h1>
        {SECTIONS.map((s) => (
          <button key={s.id} type="button" aria-current={section === s.id} onClick={() => setSection(s.id)}>
            {s.label}
          </button>
        ))}
      </nav>
      {section === 'sales' && <SalesReport />}
      {section === 'drawer' && <DrawerReport />}
      {section === 'closures' && <ClosuresReport />}
    </div>
  );
}
