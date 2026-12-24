import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { ICONS } from './src/constants/icons.js';

/** Asks Google Fonts for only the icons in use: about 20 kB instead of over a megabyte. */
const iconSubset = () => ({
  name: 'icon-subset',
  transformIndexHtml: (html) => html.replace('%ICON_NAMES%', ICONS.join(',')),
});

export default defineConfig({
  plugins: [react(), iconSubset()],
  build: {
    rollupOptions: {
      output: {
        // Changes only when a library is upgraded, so browsers keep it across releases.
        manualChunks: { vendor: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'] },
      },
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
