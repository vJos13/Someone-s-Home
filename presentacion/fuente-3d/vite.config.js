import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 5173, open: true },
  // three.js por sí solo pesa ~600 kB minificado; se sirve en un solo archivo a propósito.
  build: { chunkSizeWarningLimit: 900 },
});
