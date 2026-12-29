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
  plugins: [
    react(),
    tailwindcss(),
    syncDistToBackendStatic(),
  ],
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
