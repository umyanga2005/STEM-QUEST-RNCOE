/**
 * Full-stack production/shared server for STEM QUEST v2.0.0.
 * Serves the built Vite `dist/` bundle (with SPA fallback) alongside `/api/*`
 * backed by Supabase when reachable, or Hybrid Demo fallback otherwise.
 */

import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handle } from './src/features/game-session/api/dev-server.js'
import { createRuntimeApiManager } from './src/features/game-session/api/runtime-api.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST_DIR = path.join(__dirname, 'dist')

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
})

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase()
  res.writeHead(200, {
    'content-type': MIME_TYPES[ext] || 'application/octet-stream',
    'cache-control': filePath.includes(`${path.sep}assets${path.sep}`)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  })
  createReadStream(filePath).pipe(res)
}

const runtimeManager = createRuntimeApiManager({ cwd: __dirname, mode: process.env.NODE_ENV || 'production' })
await runtimeManager.resolve()
const port = Number(process.env.PORT) || 3000

createServer(async (req, res) => {
  const reqPath = (req.url || '/').split('?')[0]
  if (reqPath === '/api' || reqPath.startsWith('/api/')) {
    const { app } = await runtimeManager.resolve()
    return handle(app, req, res)
  }

  const safeRel = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '')
  const candidate = path.join(DIST_DIR, safeRel === '/' ? 'index.html' : safeRel)
  if (existsSync(candidate) && statSync(candidate).isFile()) {
    return sendFile(res, candidate)
  }

  const fallback = path.join(DIST_DIR, 'index.html')
  if (existsSync(fallback)) {
    return sendFile(res, fallback)
  }

  res.writeHead(404, { 'content-type': 'text/plain' })
  res.end('Build output not found. Run npm run build first.')
}).listen(port, '0.0.0.0', () => {
  console.log(`STEM QUEST full-stack server listening on http://0.0.0.0:${port}`)
})
