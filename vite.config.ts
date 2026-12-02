import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

import { cloudflare } from "@cloudflare/vite-plugin";

// maplibre-gl starts its web worker from `new URL('./maplibre-gl-worker.mjs',
// import.meta.url)`, so in a production build the worker must sit next to the
// bundled JS in assets/. Vite does not emit it (it is not imported), so without
// this the URL falls through to index.html and the worker fails to load.
function maplibreWorker(): Plugin {
  return {
    name: 'maplibre-worker',
    apply: 'build',
    generateBundle() {
      const source = readFileSync(
        resolve(__dirname, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'),
      )
      this.emitFile({ type: 'asset', fileName: 'assets/maplibre-gl-worker.mjs', source })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare(), maplibreWorker()],
  server: { open: true },
  // maplibre-gl loads its web worker from a file next to its own module
  // (dist/maplibre-gl-worker.mjs). Vite's dep pre-bundling inlines the main
  // module into node_modules/.vite/deps and drops that worker file, so the
  // worker 404s. Serving it unbundled keeps the worker beside it.
  optimizeDeps: { exclude: ['maplibre-gl'] },
})
