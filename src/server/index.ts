import { homedir } from 'os'
import { join } from 'path'
import { configureDbEnvironment } from '../main/db'
import { createHttpServer } from './httpServer'

const port = Number(process.env.PERIMETER_PORT || 3921)
const host = process.env.PERIMETER_HOST || '0.0.0.0'
const dataDir = process.env.PERIMETER_DATA_DIR || join(homedir(), '.perimeter-notes-server')
const staticDir = process.env.PERIMETER_STATIC_DIR || join(process.cwd(), 'out', 'renderer')

const wasmDir =
  process.env.PERIMETER_SQLJS_DIR || join(process.cwd(), 'node_modules', 'sql.js', 'dist')

configureDbEnvironment(
  () => dataDir,
  () => wasmDir
)

void (async () => {
  const { port: bound } = await createHttpServer({ dataDir, staticDir, port, host })
  console.log(`[server] Perimeter Notes API http://${host === '0.0.0.0' ? 'localhost' : host}:${bound}`)
  console.log(`[server] Data: ${dataDir}`)
  if (process.env.PERIMETER_STATIC_DIR !== 'false') {
    console.log(`[server] Web UI: http://<your-lan-ip>:${bound}/`)
  }
})()