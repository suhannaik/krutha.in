
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './src/services/syncManager';

// Fetch Interceptor to handle iframe sandbox restrictions where browsers block third-party cookies.
// This automatically injects the Krutha session ID from localStorage into outbound request headers.
const { fetch: originalFetch } = window;
window.fetch = async (...args) => {
  const sessionId = localStorage.getItem('krutha_session_id');
  if (!sessionId) {
    return originalFetch(...args);
  }

  const [resource, config] = args;

  if (typeof resource === 'string') {
    if (resource.startsWith('/') || resource.startsWith(window.location.origin)) {
      const updatedConfig = { ...(config || {}) };
      const headers = new Headers(updatedConfig.headers || {});
      if (!headers.has('x-session-id')) {
        headers.set('x-session-id', sessionId);
      }
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${sessionId}`);
      }
      updatedConfig.headers = headers;
      return originalFetch(resource, updatedConfig);
    }
  } else if (resource && typeof resource === 'object' && ('url' in resource || resource instanceof Request)) {
    const reqObj = resource as Request;
    const url = reqObj.url;
    if (url.startsWith('/') || url.startsWith(window.location.origin)) {
      const headers = new Headers(reqObj.headers);
      if (!headers.has('x-session-id')) {
        headers.set('x-session-id', sessionId);
      }
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${sessionId}`);
      }
      // Clone request with the new headers
      try {
        const updatedRequest = new Request(reqObj, { headers });
        return originalFetch(updatedRequest, config);
      } catch (e) {
        console.warn('[FETCH INTERCEPTOR] Failed to clone Request object, attempting fallback:', e);
      }
    }
  }
  return originalFetch(...args);
};

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register service worker with aggressive auto-update check and reload
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      console.log('SW registered:', reg);
      
      // Force update check on load to bypass aggressive browser caching of service worker asset
      reg.update().catch(err => console.log('SW update check failed:', err));

      reg.onupdatefound = () => {
        const installingWorker = reg.installing;
        if (installingWorker) {
          installingWorker.onstatechange = () => {
            if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('New content available; force reloading app to apply update...');
              window.location.reload();
            }
          };
        }
      };
    }).catch(err => {
      console.log('SW registration failed:', err);
    });
  });
}
