import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function syncDistToBackendStatic() {
  return {
    name: 'sync-dist-to-backend-static',
    closeBundle() {
      const distDir = path.resolve(import.meta.dirname, 'dist')
      const backendStaticDir = path.resolve(import.meta.dirname, '../lms_backend/static')
      if (!fs.existsSync(distDir)) return

      fs.mkdirSync(backendStaticDir, { recursive: true })
      const assetsDir = path.join(backendStaticDir, 'assets')
      if (fs.existsSync(assetsDir)) {
        fs.rmSync(assetsDir, { recursive: true, force: true })
      }
      fs.cpSync(distDir, backendStaticDir, { recursive: true, force: true })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Django serves the production build from the same origin on port 8000.
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    syncDistToBackendStatic(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('react-dom') || id.includes('node_modules/react/') || id.includes('node_modules\\react\\') || id.includes('scheduler')) {
            return 'vendor-react';
          }
          if (id.includes('react-router')) {
            return 'vendor-router';
          }
          if (id.includes('axios')) {
            return 'vendor-http';
          }
          if (id.includes('lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('clsx') || id.includes('tailwind-merge')) {
            return 'vendor-ui';
          }
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
      },
      '/accounts': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
      },
      '/auth': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
      },
      '/media': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
