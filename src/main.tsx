import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import {
  applyAccent,
  applyAmbientEffects,
  applyTheme,
  readStoredAccentSync,
  readStoredAmbientSync,
  readStoredThemeSync,
} from './db/storage';

// Ensure theme, accent color, and ambient effects are synced before React mounts
applyTheme(readStoredThemeSync());
applyAccent(readStoredAccentSync());
applyAmbientEffects(readStoredAmbientSync());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
