import { ipcMain, app } from 'electron'
import { dataBridge } from './dataBridge'
import { setClientConnection } from './clientConnection'
import { remotePing } from './remoteApi'
import { restartScheduler } from './scheduler'
import { quitApp } from './appLifecycle'
import {
  enableNotificationsInApp,
  openWindowsNotificationSettings,
  showTestReminderPreview
} from './notifications'
import type { CreateNoteInput, NoteFilter, UpdateNoteInput, AppSettings } from '../shared/types'
import type { ClientConnectionConfig } from '../shared/connection'

export function registerIpcHandlers(): void {
  ipcMain.handle('notes:list', (_e, filter: NoteFilter) => dataBridge.listNotes(filter))
  ipcMain.handle('notes:get', (_e, id: number) => dataBridge.getNote(id))
  ipcMain.handle('notes:create', (_e, input: CreateNoteInput) => dataBridge.createNote(input))
  ipcMain.handle('notes:update', (_e, id: number, input: UpdateNoteInput) =>
    dataBridge.updateNote(id, input)
  )
  ipcMain.handle('notes:setEnabled', (_e, id: number, enabled: boolean) =>
    dataBridge.setNoteEnabled(id, enabled)
  )
  ipcMain.handle('notes:archive', (_e, id: number) => dataBridge.archiveNote(id))
  ipcMain.handle('notes:unarchive', (_e, id: number) => dataBridge.unarchiveNote(id))
  ipcMain.handle('notes:delete', (_e, id: number) => dataBridge.deleteNote(id))
  ipcMain.handle('notes:markMonthComplete', (_e, id: number) => dataBridge.markMonthComplete(id))
  ipcMain.handle('notes:clearMonthComplete', (_e, id: number) => dataBridge.clearMonthComplete(id))

  ipcMain.handle('settings:get', () => dataBridge.getSettings())
  ipcMain.handle('settings:update', async (_e, partial: Partial<AppSettings>) => {
    const next = await dataBridge.updateSettings(partial)
    if (
      partial.check_interval_minutes !== undefined ||
      partial.idle_threshold_seconds !== undefined ||
      partial.notifications_enabled !== undefined ||
      partial.quiet_hours_start !== undefined ||
      partial.quiet_hours_end !== undefined
    ) {
      restartScheduler()
    }
    if (partial.launch_at_login !== undefined && dataBridge.getConnection().mode === 'local') {
      app.setLoginItemSettings({
        openAtLogin: partial.launch_at_login,
        openAsHidden: true
      })
    }
    return next
  })

  ipcMain.handle('app:ensureFirstRun', async () => {
    await dataBridge.ensureFirstRun()
    return true
  })

  ipcMain.handle('app:quit', () => {
    quitApp()
  })

  ipcMain.handle('app:enableNotifications', () => enableNotificationsInApp())
  ipcMain.handle('app:testNotification', () => showTestReminderPreview())
  ipcMain.handle('app:openNotificationSettings', () => {
    openWindowsNotificationSettings()
  })

  ipcMain.handle('connection:get', () => dataBridge.getConnection())
  ipcMain.handle('connection:set', (_e, patch: Partial<ClientConnectionConfig>) => {
    const next = setClientConnection(patch)
    restartScheduler()
    return next
  })
  ipcMain.handle('connection:test', async (_e, override?: Partial<ClientConnectionConfig>) => {
    const current = dataBridge.getConnection()
    const trial = { ...current, ...override }
    if (trial.mode !== 'remote') {
      return { ok: true, local: true as const }
    }
    const url = trial.server_url.replace(/\/$/, '')
    const headers: Record<string, string> = {}
    if (trial.api_token) headers.Authorization = `Bearer ${trial.api_token}`
    const res = await fetch(`${url}/api/health`, { headers })
    return { ok: res.ok, local: false as const }
  })
}