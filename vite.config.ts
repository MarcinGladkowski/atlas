import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { open: true },
  // maplibre-gl loads its web worker from a file next to its own module
  // (dist/maplibre-gl-worker.mjs). Vite's dep pre-bundling inlines the main
  // module into node_modules/.vite/deps and drops that worker file, so the
  // worker 404s. Serving it unbundled keeps the worker beside it.
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
