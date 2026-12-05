import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AmountDialog } from './AmountDialog';

test('saisie d’un montant puis validation', async () => {
  const onConfirm = vi.fn();
  render(<AmountDialog title="Montant reçu" symbol="F" onConfirm={onConfirm} onClose={() => {}} />);
  const user = userEvent.setup();
  const confirm = screen.getByRole('button', { name: 'Valider' });
  expect(confirm).toBeDisabled();
  for (const k of ['1', '2', '5', '00']) await user.click(screen.getByRole('button', { name: k }));
  expect(screen.getByLabelText('Montant saisi')).toHaveTextContent('12 500 F');
  await user.click(confirm);
  expect(onConfirm).toHaveBeenCalledWith(12500);
});

test('zéro refusé sauf si autorisé', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<AmountDialog title="A" symbol="F" onConfirm={() => {}} onClose={() => {}} />);
  await user.click(screen.getByRole('button', { name: '0' }));
  expect(screen.getByRole('button', { name: 'Valider' })).toBeDisabled();
  unmount();
  const onConfirm = vi.fn();
  render(<AmountDialog title="B" symbol="F" allowZero onConfirm={onConfirm} onClose={() => {}} />);
  await user.click(screen.getByRole('button', { name: '0' }));
  await user.click(screen.getByRole('button', { name: 'Valider' }));
  expect(onConfirm).toHaveBeenCalledWith(0);
});
