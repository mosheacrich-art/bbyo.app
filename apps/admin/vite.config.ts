import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// El panel se sirve en /panel desde la API (mismo origen). En desarrollo, Vite reenvía a la API local
// las llamadas, el login y el almacén de archivos.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  base: '/panel/',
  server: {
    port: 5174,
    strictPort: true,
    proxy: { '/api': 'http://localhost:4310', '/trpc': 'http://localhost:4310', '/almacen': 'http://localhost:4310' },
  },
});
