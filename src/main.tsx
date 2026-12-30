import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FamilyProvider } from './contexts/FamilyContext.tsx';
import { TablePrefsProvider } from './contexts/TablePrefsContext.tsx';
import { initGlobalUi3DTilt } from './utils/ui3dTilt.ts';
import './index.css';
import './visual-refresh.css';

initGlobalUi3DTilt();

if (import.meta.env.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((registration) => {
        void registration.unregister();
      });
    })
    .catch(() => {
      // Ignore cleanup errors
    });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <FamilyProvider>
      <TablePrefsProvider>
        <App />
      </TablePrefsProvider>
    </FamilyProvider>
  </ErrorBoundary>
);
