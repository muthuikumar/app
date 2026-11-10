import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import ClerkAuthProvider from './components/auth/ClerkAuthProvider';
import { AccountSync } from './components/auth/AccountSync';
import './index.css';

registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ClerkAuthProvider>
      <AccountSync />
      <App />
    </ClerkAuthProvider>
  </React.StrictMode>,
);
