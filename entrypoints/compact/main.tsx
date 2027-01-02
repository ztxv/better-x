import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '../../src/sidepanel/App';
import { ConsentGate } from '../../src/sidepanel/ConsentGate';
import '../../src/sidepanel/styles.css';
import '#edition/panel-styles';

// The same application as the side panel, laid out for the toolbar popup.
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConsentGate>
      <App mode="popup" />
    </ConsentGate>
  </React.StrictMode>,
);
