import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The NestJS API. Requests go through this dev server so the browser sees one origin:
// the guest-cart cookie is first-party and no CORS setup is needed.
const API_TARGET = process.env.API_TARGET ?? 'http://localhost:4001'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // Keep the Host header so the API's same-origin check for cart writes passes.
      '/api': {
        target: API_TARGET,
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/uploads': { target: API_TARGET, changeOrigin: false },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/uploads': { target: API_TARGET, changeOrigin: false },
    },
  },
})
