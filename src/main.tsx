import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register auto-updating service worker so published updates apply automatically on phones
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
