
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',

  plugins: [react()],

  server: {
    host: 'localhost',
    port: 5173,

    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },

      '/uploads': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },

      '/covers': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },

      '/socket.io': {
        target: 'http://localhost:4000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
