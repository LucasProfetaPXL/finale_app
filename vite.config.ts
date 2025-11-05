import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    hmr: {
      overlay: false  
    }
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
    include: ['react', 'react-dom']  // Pre-bundle these
  },
  build: {
    rollupOptions: {
      input: {
        main: './index.html',
        bordbeheer: './bordbeheer.html'
      }
    }
  }
});