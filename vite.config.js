import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, /api and /uploads are proxied to the Studio backend (cd backend && npm run dev).
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:4322', '/uploads': 'http://localhost:4322' } },
  preview: { proxy: { '/api': 'http://localhost:4322', '/uploads': 'http://localhost:4322' } },
});
