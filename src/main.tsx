import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme/ThemeProvider';
import './index.css';
import './theme/graphic-realism.css';
import './theme/readout.css';
import './theme/cockpit.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error(
    'Application root element #root was not found. Check index.html.',
  );
}

createRoot(rootElement).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
