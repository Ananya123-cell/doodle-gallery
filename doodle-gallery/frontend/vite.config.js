import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Proxies /api and /uploads to the Express backend during local dev,
// so the frontend can call fetch('/api/doodles') without CORS headaches.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
      '/uploads': 'http://localhost:4000'
    }
  }
});
