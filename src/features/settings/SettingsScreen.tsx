import { Trash2 } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { useAuth } from '../../app/AuthContext';
import { replaceDb, updateSettings } from '../../data/actions';
import { newId } from '../../data/id';
import { roleLabel } from '../../data/labels';
import { useDb, useStore } from '../../data/StoreContext';
import { createDemoDb } from '../../demo/seed';
import type { Employee } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/Toast';
import '../products/products.css';
import '../reports/reports.css';
import { EmployeeDialog } from './EmployeeDialog';
import { PrinterSection } from './PrinterSection';

export function SettingsScreen() {
  const db = useDb();
  const store = useStore();
  const toast = useToast();
  const { lock } = useAuth();
  const s = db.settings;
  const [shop, setShop] = useState({
    shopName: s.shopName, address: s.address, phone: s.phone, receiptFooter: s.receiptFooter,
    currencySymbol: s.currencySymbol, deviceName: s.deviceName, ticketPrefix: s.ticketPrefix,
  });
  const [operatorName, setOperatorName] = useState('');
  const [operatorColor, setOperatorColor] = useState('#2563eb');
  const [editing, setEditing] = useState<Employee | 'new' | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const field = (key: keyof typeof shop) => ({
    className: 'input',
    value: shop[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setShop((x) => ({ ...x, [key]: e.target.value })),
  });

  return (
    <div className="page">
      <h1>Réglages</h1>

      <section className="report-card" aria-label="Boutique">
        <h2>Boutique et ticket</h2>
        <div className="grid-2">
          <Field label="Nom de la boutique"><input {...field('shopName')} /></Field>
          <Field label="Téléphone"><input {...field('phone')} /></Field>
          <Field label="Adresse"><input {...field('address')} /></Field>
          <Field label="Message en bas du ticket"><input {...field('receiptFooter')} /></Field>
          <Field label="Symbole de la monnaie" hint="Montants sans décimales"><input {...field('currencySymbol')} /></Field>
          <Field label="Nom de cet appareil"><input {...field('deviceName')} /></Field>
          <Field label="Préfixe des tickets" hint="Ex. C1 → C1-000123"><input {...field('ticketPrefix')} /></Field>
        </div>
        <div>
          <Button
            variant="primary"
            onClick={() => {
              if (!shop.shopName.trim() || !shop.ticketPrefix.trim() || !shop.currencySymbol.trim()) {
                toast.show('Nom, symbole et préfixe sont obligatoires');
                return;
              }
              updateSettings(store, {
                shopName: shop.shopName.trim(), address: shop.address.trim(), phone: shop.phone.trim(),
                receiptFooter: shop.receiptFooter.trim(), currencySymbol: shop.currencySymbol.trim(),
                deviceName: shop.deviceName.trim(), ticketPrefix: shop.ticketPrefix.trim(),
              });
              toast.show('Réglages enregistrés');
            }}
          >
            Enregistrer la boutique
          </Button>
        </div>
      </section>

      <section className="report-card" aria-label="Mobile Money">
        <h2>Mobile Money</h2>
        <div className="list">
          {s.operators.map((o) => (
            <div key={o.id} className="list-row" style={{ cursor: 'default' }}>
              <span className="color-dot" style={{ background: o.color }} aria-hidden="true" />
              <span className="list-row-main list-row-title">{o.name}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Retirer ${o.name}`}
                onClick={() => {
                  if (db.payments.some((p) => p.method === o.id)) {
                    toast.show('Opérateur utilisé dans des ventes : impossible de le retirer');
                    return;
                  }
                  updateSettings(store, { operators: s.operators.filter((x) => x.id !== o.id) });
                }}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
        <div className="toolbar">
          <input type="color" aria-label="Couleur de l’opérateur" value={operatorColor} onChange={(e) => setOperatorColor(e.target.value)} />
          <input className="input" style={{ flex: 1 }} aria-label="Nouvel opérateur" placeholder="Ex. Moov Money" value={operatorName} onChange={(e) => setOperatorName(e.target.value)} />
          <Button
            onClick={() => {
              if (!operatorName.trim()) return;
              updateSettings(store, { operators: [...s.operators, { id: newId(), name: operatorName.trim(), color: operatorColor }] });
              setOperatorName('');
            }}
          >
            Ajouter
          </Button>
        </div>
      </section>

      <PrinterSection />

      <section className="report-card" aria-label="Employés">
        <div className="page-header">
          <h2>Employés</h2>
          <Button onClick={() => setEditing('new')}>Ajouter un employé</Button>
        </div>
        <div className="list">
          {db.employees.map((e) => (
            <button key={e.id} type="button" className="list-row" onClick={() => setEditing(e)}>
              <span className="list-row-main">
                <span className="list-row-title">{e.name}</span>
                <span className="list-row-sub">
                  {roleLabel(e.role)}
                  {e.active ? '' : ' · inactif'}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="report-card" aria-label="Données de démonstration">
        <h2>Données de démonstration</h2>
        <p className="muted">Remet les 100 produits et les 60 jours de ventes d’exemple. Toutes les modifications faites sont effacées.</p>
        <div>
          <Button variant="danger" onClick={() => setConfirmReset(true)}>Réinitialiser les données</Button>
        </div>
      </section>

      {editing && <EmployeeDialog employee={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {confirmReset && (
        <Modal
          title="Réinitialiser les données ?"
          onClose={() => setConfirmReset(false)}
          footer={
            <>
              <Button size="lg" onClick={() => setConfirmReset(false)}>Annuler</Button>
              <Button
                variant="danger"
                size="lg"
                block
                onClick={() => {
                  replaceDb(store, createDemoDb());
                  lock();
                }}
              >
                Tout effacer et recommencer
              </Button>
            </>
          }
        >
          <p>Les ventes, produits, stocks et réglages actuels seront remplacés par les données de démonstration.</p>
        </Modal>
      )}
    </div>
  );
}
