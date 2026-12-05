import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createStore } from '../data/store';
import { StoreProvider } from '../data/StoreContext';
import { makeTestDb } from '../data/testDb';
import { DevicesProvider, useDevices } from './DevicesProvider';

function Probe() {
  const { scanner, printer } = useDevices();
  const [result, setResult] = useState('');
  return (
    <>
      <button onClick={async () => setResult(String(await scanner.scan()))}>scan</button>
      <button onClick={() => printer.print(['Ligne A']).then(() => setResult('imprimé'), (e: Error) => setResult(e.message))}>
        print
      </button>
      <output aria-label="résultat">{result}</output>
    </>
  );
}

function setup(printerName: string | null) {
  const db = makeTestDb();
  db.settings.printerName = printerName;
  render(
    <StoreProvider store={createStore(db)}>
      <DevicesProvider>
        <Probe />
      </DevicesProvider>
    </StoreProvider>,
  );
  return userEvent.setup();
}

test('le scan simulé renvoie le code du produit choisi', async () => {
  const user = setup(null);
  await user.click(screen.getByRole('button', { name: 'scan' }));
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  expect(screen.getByLabelText('résultat')).toHaveTextContent('111');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('fermer le scanner renvoie null', async () => {
  const user = setup(null);
  await user.click(screen.getByRole('button', { name: 'scan' }));
  await user.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(screen.getByLabelText('résultat')).toHaveTextContent('null');
});

test('impression sans imprimante : erreur', async () => {
  const user = setup(null);
  await user.click(screen.getByRole('button', { name: 'print' }));
  expect(await screen.findByText('Aucune imprimante')).toBeInTheDocument();
});

test('impression avec imprimante : aperçu du ticket', async () => {
  const user = setup('Imprimante démo 58 mm');
  await user.click(screen.getByRole('button', { name: 'print' }));
  expect(screen.getByRole('dialog', { name: 'Ticket imprimé (aperçu)' })).toHaveTextContent('Ligne A');
  expect(screen.getByLabelText('résultat')).toHaveTextContent('imprimé');
});
