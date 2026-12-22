import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function apiDevServerPlugin() {
  const managers = new Map()
  const attachMiddleware = (server, mode) => {
    const resolvedMode = mode || 'development'
    if (!managers.has(resolvedMode)) {
      managers.set(resolvedMode, null)
    }
    server.middlewares.use(async (req, res, next) => {
      if (req.url && req.url.startsWith('/api') && !process.env.VITE_API_PORT) {
        try {
          const env = loadEnv(resolvedMode, process.cwd(), '')
          for (const [k, v] of Object.entries(env)) {
            if (v !== '' && (process.env[k] === undefined || process.env[k] === '')) {
              process.env[k] = v
            }
          }
          if (!managers.get(resolvedMode)) {
            const { createRuntimeApiManager } = await import('./src/features/game-session/api/runtime-api.js')
            managers.set(resolvedMode, createRuntimeApiManager({ cwd: process.cwd(), mode: resolvedMode }))
          }
          const manager = managers.get(resolvedMode)
          const { app } = await manager.resolve()
          const { handle } = await import('./src/features/game-session/api/dev-server.js')
          return handle(app, req, res)
        } catch (err) {
          console.error('API dev middleware error:', err)
        }
      }
      next()
    })
  }
  return {
    name: 'stem-quest-api-dev-server',
    configureServer(server) {
      attachMiddleware(server, server.config.mode || 'development')
    },
    configurePreviewServer(server) {
      attachMiddleware(server, 'production')
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), apiDevServerPlugin()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: `http://localhost:${process.env.VITE_API_PORT || '4100'}`,
        changeOrigin: true,
      },
    },
  },
})
