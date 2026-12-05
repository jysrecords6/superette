import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Numpad, pressKey } from './Numpad';

test('pressKey : zéros de tête, effacement, longueur maximale', () => {
  expect(pressKey('', '00')).toBe('0');
  expect(pressKey('0', '5')).toBe('5');
  expect(pressKey('12', '00')).toBe('1200');
  expect(pressKey('123', 'del')).toBe('12');
  expect(pressKey('', 'del')).toBe('');
  expect(pressKey('1234', '5', 4)).toBe('1234');
  expect(pressKey('0', '0', 4, true)).toBe('00');
});

test('mode décimal : virgule unique, 3 décimales max, « , » seul devient « 0, »', () => {
  expect(pressKey('', ',', 9, false, true)).toBe('0,');
  expect(pressKey('0,', ',', 9, false, true)).toBe('0,');
  expect(pressKey('0,75', '0', 9, false, true)).toBe('0,750');
  expect(pressKey('0,750', '1', 9, false, true)).toBe('0,750');
  expect(pressKey('0', '7', 9, false, true)).toBe('7');
});

test('le pavé met à jour la valeur', async () => {
  function Harness() {
    const [v, setV] = useState('');
    return (
      <>
        <output aria-label="valeur">{v}</output>
        <Numpad value={v} onChange={setV} />
      </>
    );
  }
  render(<Harness />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: '1' }));
  await user.click(screen.getByRole('button', { name: '2' }));
  await user.click(screen.getByRole('button', { name: '00' }));
  await user.click(screen.getByRole('button', { name: 'Effacer' }));
  expect(screen.getByLabelText('valeur')).toHaveTextContent('120');
});
