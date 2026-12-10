import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      // In development the app calls /api on its own origin and Vite forwards
      // it to the backend, so cookies stay first-party and no URL is hardcoded.
      proxy: {
        '/api': { target: env.VITE_DEV_API_TARGET || 'http://localhost:5000', changeOrigin: true },
        '/socket.io': { target: env.VITE_DEV_API_TARGET || 'http://localhost:5000', changeOrigin: true, ws: true },
      },
    },
  }
})
