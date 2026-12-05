import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createStore, loadPersisted, STORAGE_KEY } from './data/store';
import { createDemoDb } from './demo/seed';
import './ui/theme.css';
import './ui/ui.css';

const store = createStore(loadPersisted(STORAGE_KEY) ?? createDemoDb(), STORAGE_KEY);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
