import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Opens the connection to the backend while the page's own files are still downloading.
// Two tags, because the browser keeps separate connections for data and for pictures.
const preconnectBackend = (): Plugin => {
  let api = ''
  return {
    name: 'preconnect-backend',
    configResolved: (config) => {
      api = loadEnv(config.mode, config.envDir || config.root, 'VITE_').VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1'
    },
    transformIndexHtml: () => {
      // A relative address means the backend shares this site's connection.
      if (!/^https?:\/\//.test(api)) return []
      const href = new URL(api).origin
      return [
        { tag: 'link', attrs: { rel: 'preconnect', href, crossorigin: true }, injectTo: 'head-prepend' },
        { tag: 'link', attrs: { rel: 'preconnect', href }, injectTo: 'head-prepend' },
      ]
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), preconnectBackend()],
  server: {
    // The browser suite addresses :5173 by name. Without strictPort a busy port would
    // silently move the dev server and the run would measure nothing (or the wrong app).
    strictPort: true,
  },
  preview: {
    // The Core Web Vitals and Lighthouse runs address :4173 by name, for the same reason
    // as above: measuring a port nobody built is worse than failing loudly.
    port: 4173,
    strictPort: true,
  },
})
