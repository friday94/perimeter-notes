import type { ElectronApi } from '../../preload/index'
import type {
  AppSettings,
  CreateNoteInput,
  Note,
  NoteFilter,
  NoteWithStatus,
  UpdateNoteInput
} from '@shared/types'

export function createBrowserApi(baseUrl: string, apiToken: string): ElectronApi {
  const root = baseUrl.replace(/\/$/, '')

  const headers = (): HeadersInit => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' }
    if (apiToken) h.Authorization = `Bearer ${apiToken}`
    return h
  }

  async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${root}${path}`, {
      method,
      headers: headers(),
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    if (!res.ok) throw new Error(await res.text())
    if (res.status === 204) return undefined as T
    return (await res.json()) as T
  }

  return {
    notes: {
      list: (filter: NoteFilter) => req('GET', `/api/notes?filter=${filter}`),
      get: (id: number) => req('GET', `/api/notes/${id}`),
      create: (input: CreateNoteInput) => req('POST', '/api/notes', input),
      update: (id: number, input: UpdateNoteInput) => req('PATCH', `/api/notes/${id}`, input),
      setEnabled: (id: number, enabled: boolean) =>
        req('PATCH', `/api/notes/${id}/enabled`, { enabled }),
      archive: (id: number) => req('POST', `/api/notes/${id}/archive`),
      unarchive: (id: number) => req('POST', `/api/notes/${id}/unarchive`),
      delete: (id: number) => req('DELETE', `/api/notes/${id}`),
      markMonthComplete: (id: number) => req('POST', `/api/notes/${id}/complete-month`),
      clearMonthComplete: (id: number) => req('DELETE', `/api/notes/${id}/complete-month`)
    },
    settings: {
      get: () => req<AppSettings>('GET', '/api/settings'),
      update: (partial: Partial<AppSettings>) => req('PATCH', '/api/settings', partial)
    },
    app: {
      ensureFirstRun: async () => {
        await req('POST', '/api/first-run')
        return true
      },
      enableNotifications: async () => {
        if ('Notification' in window && Notification.permission === 'default') {
          await Notification.requestPermission()
        }
        await req('PATCH', '/api/settings', { notifications_enabled: true })
        if (Notification.permission === 'granted') {
          new Notification('Perimeter Notes', { body: 'Уведомления в браузере включены' })
        }
        return { ok: true, supported: true }
      },
      testNotification: async () => {
        if (!('Notification' in window)) return { ok: false, supported: false }
        if (Notification.permission !== 'granted') {
          await Notification.requestPermission()
        }
        if (Notification.permission !== 'granted') return { ok: false, supported: true }
        new Notification('Пример: оплата в периметре', {
          body: 'Напоминание: задача в активном периметре'
        })
        return { ok: true, supported: true }
      },
      openNotificationSettings: async () => undefined,
      quit: async () => undefined
    },
    connection: {
      get: async () => ({ mode: 'remote' as const, server_url: root, api_token: apiToken }),
      set: async () => {
        throw new Error('Настройка подключения только в десктоп-приложении')
      },
      test: async () => req<{ ok: boolean }>('GET', '/api/health')
    }
  }
}