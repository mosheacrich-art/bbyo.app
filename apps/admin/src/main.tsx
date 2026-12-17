import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { colors, variablesCss } from '@bbyo/theme';
import './estilos.css';
import { App } from '@/App';

// Colores y fuentes de @bbyo/theme como variables CSS (la hoja de estilos solo las nombra).
for (const [nombre, valor] of Object.entries(variablesCss())) document.documentElement.style.setProperty(nombre, valor);

// El icono de la pestaña sale también del tema.
const icono = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${colors.marca}"/><text x="32" y="44" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="34" fill="${colors.white}">B</text></svg>`;
const enlaceIcono = document.createElement('link');
enlaceIcono.rel = 'icon';
enlaceIcono.href = `data:image/svg+xml,${encodeURIComponent(icono)}`;
document.head.append(enlaceIcono);

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
