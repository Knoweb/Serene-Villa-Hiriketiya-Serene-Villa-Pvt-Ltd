import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Attach JWT Authorization header to all API fetch requests
const originalFetch = window.fetch.bind(window);
window.fetch = (input, init = {}) => {
  try {
    const rawUser = localStorage.getItem('pms_user') || localStorage.getItem('user');
    const parsed = rawUser ? JSON.parse(rawUser) : null;
    const token = parsed?.token || localStorage.getItem('pms_token');
    if (token) {
      const headers = new Headers(init.headers || {});
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      init = { ...init, headers };
    }
  } catch { /* ignore */ }
  return originalFetch(input, init);
};

// Disable mouse wheel / scroll behavior on number inputs globally to prevent accidental value changes
document.addEventListener('wheel', (e) => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'number') {
    document.activeElement.blur();
  }
  if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'number') {
    e.target.blur();
  }
}, { passive: true });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

