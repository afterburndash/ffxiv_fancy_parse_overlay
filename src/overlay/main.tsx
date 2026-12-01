import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import OverlayApp from './OverlayApp';
import { ThemeProvider } from '../theme/ThemeProvider';
import '../overlay/overlay.css';
import '../theme/readout-overlay.css';
import '../theme/cockpit-overlay.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error(
    'Compact overlay root element #root was not found. Check overlay.html.',
  );
}

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider>
      <OverlayApp />
    </ThemeProvider>
  </StrictMode>,
);
