import { getClientConnection } from './clientConnection'
import type {
  AppSettings,
  CreateNoteInput,
  Note,
  NoteFilter,
  NoteWithStatus,
  UpdateNoteInput
} from '../shared/types'

function baseUrl(): string {
  const { server_url } = getClientConnection()
  return server_url.replace(/\/$/, '')
}

function headers(): HeadersInit {
  const { api_token } = getClientConnection()
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  if (api_token) h.Authorization = `Bearer ${api_token}`
  return h
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: headers(),
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || `HTTP ${res.status}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export async function remotePing(): Promise<{ ok: boolean }> {
  return request('GET', '/api/health')
}

export const remoteApi = {
  listNotes: (filter: NoteFilter) => request<NoteWithStatus[]>('GET', `/api/notes?filter=${filter}`),
  getNote: (id: number) => request<Note | null>('GET', `/api/notes/${id}`),
  createNote: (input: CreateNoteInput) => request<Note>('POST', '/api/notes', input),
  updateNote: (id: number, input: UpdateNoteInput) => request<Note>('PATCH', `/api/notes/${id}`, input),
  setNoteEnabled: (id: number, enabled: boolean) =>
    request<Note>('PATCH', `/api/notes/${id}/enabled`, { enabled }),
  archiveNote: (id: number) => request<void>('POST', `/api/notes/${id}/archive`),
  unarchiveNote: (id: number) => request<void>('POST', `/api/notes/${id}/unarchive`),
  deleteNote: (id: number) => request<void>('DELETE', `/api/notes/${id}`),
  markMonthComplete: (id: number) => request<NoteWithStatus[]>('POST', `/api/notes/${id}/complete-month`),
  clearMonthComplete: (id: number) => request<NoteWithStatus[]>('DELETE', `/api/notes/${id}/complete-month`),
  getSettings: () => request<AppSettings>('GET', '/api/settings'),
  updateSettings: (partial: Partial<AppSettings>) => request<AppSettings>('PATCH', '/api/settings', partial),
  ensureFirstRun: () => request<{ ok: boolean }>('POST', '/api/first-run'),
  getDueNotes: () => request<{ id: number; title: string }[]>('GET', '/api/reminders/due'),
  countActive: () => request<{ count: number }>('GET', '/api/reminders/active-count'),
  markReminded: (noteIds: number[], date: string) =>
    request<void>('POST', '/api/reminders/mark-reminded', { noteIds, date })
}