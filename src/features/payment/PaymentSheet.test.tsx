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

test('paiement partagé : espèces puis Wave avec référence', async () => {
  const { onDone, user } = setup();
  await user.click(screen.getByRole('checkbox', { name: 'Partager le paiement' }));
  await user.click(screen.getByRole('button', { name: 'Saisir le montant' }));
  let dialog = screen.getByRole('dialog', { name: 'Espèces reçues' });
  for (const k of ['5', '00', '0']) await user.click(within(dialog).getByRole('button', { name: k }));
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  expect(screen.getByText('Reste à payer')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Wave/ }));
  dialog = screen.getByRole('dialog', { name: 'Wave' });
  expect(within(dialog).getByLabelText('Montant saisi')).toHaveTextContent('7 500 F');
  await user.type(within(dialog).getByRole('textbox', { name: /Référence/ }), 'TX42');
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  await user.click(screen.getByRole('button', { name: 'Terminer la vente' }));
  expect(onDone).toHaveBeenCalledWith([
    { method: 'cash', amount: 5000, received: 5000, reference: null },
    { method: 'wave', amount: 7500, received: null, reference: 'TX42' },
  ]);
});

test('Mobile Money : montant supérieur au reste refusé', async () => {
  const { user } = setup(1000);
  await user.click(screen.getByRole('button', { name: /Orange Money/ }));
  const dialog = screen.getByRole('dialog', { name: 'Orange Money' });
  await user.click(within(dialog).getByRole('button', { name: '0' }));
  await user.click(within(dialog).getByRole('button', { name: 'Ajouter' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Maximum 1 000 F');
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
