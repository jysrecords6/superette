import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeTestDb } from '../../data/testDb';
import { PaymentSheet } from './PaymentSheet';

const settings = makeTestDb().settings;

function setup(total = 12500) {
  const onDone = vi.fn();
  render(<PaymentSheet total={total} settings={settings} onCancel={() => {}} onDone={onDone} />);
  return { onDone, user: userEvent.setup() };
}

test('espèces : montant rapide et monnaie à rendre', async () => {
  const { onDone, user } = setup();
  expect(screen.getByRole('button', { name: '13 000 F' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: '15 000 F' }));
  expect(screen.getByRole('status', { name: 'Monnaie à rendre' })).toHaveTextContent('2 500 F');
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(onDone).toHaveBeenCalledWith([{ method: 'cash', amount: 12500, received: 15000, reference: null }]);
});

test('Mobile Money : toucher le bloc termine la vente pour tout le montant', async () => {
  const { onDone, user } = setup();
  const block = screen.getByRole('button', { name: 'Payer 12 500 F avec Orange Money' });
  expect(within(block).getByRole('img', { name: 'Orange Money' })).toBeInTheDocument();
  await user.click(block);
  expect(onDone).toHaveBeenCalledWith([{ method: 'orange', amount: 12500, received: null, reference: null }]);
});

test('paiement partagé : une partie en espèces, le reste avec Wave', async () => {
  const { onDone, user } = setup();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Payer une partie en espèces' }));
  const dialog = screen.getByRole('dialog', { name: 'Partie payée en espèces' });
  for (const k of ['5', '00', '0']) await user.click(within(dialog).getByRole('button', { name: k }));
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  expect(screen.getByText('Reste à payer')).toBeInTheDocument();
  expect(onDone).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Payer 7 500 F avec Wave' }));
  expect(onDone).toHaveBeenCalledWith([
    { method: 'cash', amount: 5000, received: 5000, reference: null },
    { method: 'wave', amount: 7500, received: null, reference: null },
  ]);
});

test('opérateur sans logo : bloc avec son nom', () => {
  const custom = { ...settings, operators: [...settings.operators, { id: 'free', name: 'Free Money', color: '#CC0000' }] };
  render(<PaymentSheet total={1000} settings={custom} onCancel={() => {}} onDone={() => {}} />);
  expect(screen.getByRole('button', { name: 'Payer 1 000 F avec Free Money' })).toHaveTextContent('Free Money');
});

test('double appui sur un bloc Mobile Money : une seule vente', async () => {
  const { onDone, user } = setup(1000);
  await user.dblClick(screen.getByRole('button', { name: 'Payer 1 000 F avec Wave' }));
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('double appui sur « Terminer la vente » : une seule vente', async () => {
  const { onDone, user } = setup(1000);
  await user.click(screen.getByRole('button', { name: '1 000 F' }));
  await user.dblClick(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('échec de l’enregistrement : un nouvel appui relance onDone', async () => {
  const onDone = vi.fn().mockReturnValue(false);
  render(<PaymentSheet total={1000} settings={settings} onCancel={() => {}} onDone={onDone} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '1 000 F' }));
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(onDone).toHaveBeenCalledTimes(2);
});
