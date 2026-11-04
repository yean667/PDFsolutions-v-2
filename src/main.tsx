// Polyfills for ESNext methods needed by PDF.js v6.5+ (Promise.try, Uint8Array.prototype.toHex)
if (typeof Promise !== 'undefined' && !(Promise as any).try) {
  (Promise as any).try = function <T>(fn: (...args: any[]) => T, ...args: any[]): Promise<T> {
    return new Promise((resolve) => resolve(fn(...args)));
  };
}

if (typeof Uint8Array !== 'undefined' && !(Uint8Array.prototype as any).toHex) {
  (Uint8Array.prototype as any).toHex = function (): string {
    return Array.from(this as Uint8Array)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  };
}

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Prevent unhandled promise rejection noise in proxied preview environments if a dev HMR WebSocket closes before handshake completes
if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const message = reason instanceof Error ? reason.message : String(reason ?? '');
    if (message.includes('WebSocket closed without opened')) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
