import { createServer, type IncomingMessage, type ServerResponse } from 'http'
import { readFileSync, existsSync } from 'fs'
import { join, extname } from 'path'
import { URL } from 'url'
import {
  listNotes,
  getNote,
  createNote,
  updateNote,
  setNoteEnabled,
  archiveNote,
  unarchiveNote,
  deleteNote,
  markMonthComplete,
  clearMonthComplete,
  getSettings,
  updateSettings,
  ensureSampleNote,
  getDueNotesForReminders,
  countActiveInPerimeter,
  setLastReminded,
  initDb
} from '../main/db'
import { localDateString } from '../shared/perimeter'
import type { CreateNoteInput, NoteFilter, UpdateNoteInput, AppSettings } from '../shared/types'
import { checkAuth, resolveApiToken } from './auth'

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json'
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  const raw = Buffer.concat(chunks).toString('utf-8')
  if (!raw) return undefined
  return JSON.parse(raw)
}

function sendJson(res: ServerResponse, code: number, data: unknown): void {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

export async function createHttpServer(options: {
  dataDir: string
  staticDir?: string
  port: number
  host: string
}): Promise<{ port: number }> {
  const token = resolveApiToken(options.dataDir)

  await initDb()

  const server = createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host}`)
    const path = url.pathname

    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    const isApi = path.startsWith('/api/')
    if (isApi) {
      if (path !== '/api/health' && !checkAuth(req.headers.authorization, token)) {
        sendJson(res, 401, { error: 'Unauthorized' })
        return
      }
    }

    try {
      if (path === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, { ok: true })
        return
      }

      if (path === '/api/notes' && req.method === 'GET') {
        const filter = (url.searchParams.get('filter') || 'all') as NoteFilter
        sendJson(res, 200, listNotes(filter))
        return
      }

      if (path === '/api/notes' && req.method === 'POST') {
        const body = (await readBody(req)) as CreateNoteInput
        sendJson(res, 201, createNote(body))
        return
      }

      const noteMatch = /^\/api\/notes\/(\d+)$/.exec(path)
      if (noteMatch && req.method === 'GET') {
        sendJson(res, 200, getNote(Number(noteMatch[1])))
        return
      }
      if (noteMatch && req.method === 'PATCH') {
        const body = (await readBody(req)) as UpdateNoteInput
        sendJson(res, 200, updateNote(Number(noteMatch[1]), body))
        return
      }
      if (noteMatch && req.method === 'DELETE') {
        deleteNote(Number(noteMatch[1]))
        res.writeHead(204)
        res.end()
        return
      }

      const enabledMatch = /^\/api\/notes\/(\d+)\/enabled$/.exec(path)
      if (enabledMatch && req.method === 'PATCH') {
        const body = (await readBody(req)) as { enabled: boolean }
        sendJson(res, 200, setNoteEnabled(Number(enabledMatch[1]), body.enabled))
        return
      }

      const archiveMatch = /^\/api\/notes\/(\d+)\/archive$/.exec(path)
      if (archiveMatch && req.method === 'POST') {
        archiveNote(Number(archiveMatch[1]))
        res.writeHead(204)
        res.end()
        return
      }

      const unarchiveMatch = /^\/api\/notes\/(\d+)\/unarchive$/.exec(path)
      if (unarchiveMatch && req.method === 'POST') {
        unarchiveNote(Number(unarchiveMatch[1]))
        res.writeHead(204)
        res.end()
        return
      }

      const completeMatch = /^\/api\/notes\/(\d+)\/complete-month$/.exec(path)
      if (completeMatch && req.method === 'POST') {
        markMonthComplete(Number(completeMatch[1]))
        sendJson(res, 200, listNotes('all'))
        return
      }
      if (completeMatch && req.method === 'DELETE') {
        clearMonthComplete(Number(completeMatch[1]))
        sendJson(res, 200, listNotes('all'))
        return
      }

      if (path === '/api/settings' && req.method === 'GET') {
        sendJson(res, 200, getSettings())
        return
      }
      if (path === '/api/settings' && req.method === 'PATCH') {
        const body = (await readBody(req)) as Partial<AppSettings>
        sendJson(res, 200, updateSettings(body))
        return
      }

      if (path === '/api/first-run' && req.method === 'POST') {
        ensureSampleNote()
        sendJson(res, 200, { ok: true })
        return
      }

      if (path === '/api/reminders/due' && req.method === 'GET') {
        sendJson(res, 200, getDueNotesForReminders())
        return
      }

      if (path === '/api/reminders/active-count' && req.method === 'GET') {
        sendJson(res, 200, { count: countActiveInPerimeter() })
        return
      }

      if (path === '/api/reminders/mark-reminded' && req.method === 'POST') {
        const body = (await readBody(req)) as { noteIds: number[]; date: string }
        for (const id of body.noteIds) setLastReminded(id, body.date)
        res.writeHead(204)
        res.end()
        return
      }

      if (options.staticDir && !path.startsWith('/api/')) {
        serveStatic(path, options.staticDir, res)
        return
      }

      sendJson(res, 404, { error: 'Not found' })
    } catch (e) {
      sendJson(res, 500, { error: e instanceof Error ? e.message : 'Server error' })
    }
  })

  await new Promise<void>((resolve) => server.listen(options.port, options.host, () => resolve()))
  const addr = server.address()
  const port = typeof addr === 'object' && addr ? addr.port : options.port
  return { port }
}

function serveStatic(urlPath: string, root: string, res: ServerResponse): void {
  let file = urlPath === '/' ? '/index.html' : urlPath
  if (file === '/app' || file === '/app/') file = '/index.html'
  const safe = join(root, file.replace(/^\/app/, '').replace(/\.\./g, ''))
  if (!existsSync(safe)) {
    const spa = join(root, 'index.html')
    if (existsSync(spa)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(readFileSync(spa))
      return
    }
    res.writeHead(404)
    res.end()
    return
  }
  const ext = extname(safe)
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' })
  res.end(readFileSync(safe))
}