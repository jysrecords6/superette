import { render, screen, waitFor } from '@testing-library/react';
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

function TwoScans() {
  const { scanner } = useDevices();
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  return (
    <>
      <button onClick={() => void scanner.scan().then((r) => setFirst(String(r)))}>scan-a</button>
      <button onClick={() => void scanner.scan().then((r) => setSecond(String(r)))}>scan-b</button>
      <output aria-label="premier">{first}</output>
      <output aria-label="second">{second}</output>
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

test('un second scan annule le premier (renvoie null) et le second reçoit le code choisi', async () => {
  const db = makeTestDb();
  render(
    <StoreProvider store={createStore(db)}>
      <DevicesProvider>
        <TwoScans />
      </DevicesProvider>
    </StoreProvider>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'scan-a' }));
  await user.click(screen.getByRole('button', { name: 'scan-b' }));
  await waitFor(() => expect(screen.getByLabelText('premier')).toHaveTextContent('null'));
  await user.click(screen.getByRole('button', { name: /Coca-Cola 33 cl/ }));
  await waitFor(() => expect(screen.getByLabelText('second')).toHaveTextContent('111'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
