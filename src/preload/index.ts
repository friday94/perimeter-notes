import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppSettings,
  CreateNoteInput,
  Note,
  NoteFilter,
  NoteWithStatus,
  UpdateNoteInput
} from '../shared/types'
import type { ClientConnectionConfig } from '../shared/connection'

const api = {
  notes: {
    list: (filter: NoteFilter): Promise<NoteWithStatus[]> => ipcRenderer.invoke('notes:list', filter),
    get: (id: number): Promise<Note | null> => ipcRenderer.invoke('notes:get', id),
    create: (input: CreateNoteInput): Promise<Note> => ipcRenderer.invoke('notes:create', input),
    update: (id: number, input: UpdateNoteInput): Promise<Note> =>
      ipcRenderer.invoke('notes:update', id, input),
    setEnabled: (id: number, enabled: boolean): Promise<Note> =>
      ipcRenderer.invoke('notes:setEnabled', id, enabled),
    archive: (id: number): Promise<void> => ipcRenderer.invoke('notes:archive', id),
    unarchive: (id: number): Promise<void> => ipcRenderer.invoke('notes:unarchive', id),
    delete: (id: number): Promise<void> => ipcRenderer.invoke('notes:delete', id),
    markMonthComplete: (id: number): Promise<NoteWithStatus[]> =>
      ipcRenderer.invoke('notes:markMonthComplete', id),
    clearMonthComplete: (id: number): Promise<NoteWithStatus[]> =>
      ipcRenderer.invoke('notes:clearMonthComplete', id)
  },
  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
    update: (partial: Partial<AppSettings>): Promise<AppSettings> =>
      ipcRenderer.invoke('settings:update', partial)
  },
  app: {
    ensureFirstRun: (): Promise<boolean> => ipcRenderer.invoke('app:ensureFirstRun'),
    enableNotifications: (): Promise<{ ok: boolean; supported: boolean }> =>
      ipcRenderer.invoke('app:enableNotifications'),
    testNotification: (): Promise<{ ok: boolean; supported: boolean }> =>
      ipcRenderer.invoke('app:testNotification'),
    openNotificationSettings: (): Promise<void> => ipcRenderer.invoke('app:openNotificationSettings'),
    quit: (): Promise<void> => ipcRenderer.invoke('app:quit')
  },
  connection: {
    get: (): Promise<ClientConnectionConfig> => ipcRenderer.invoke('connection:get'),
    set: (patch: Partial<ClientConnectionConfig>): Promise<ClientConnectionConfig> =>
      ipcRenderer.invoke('connection:set', patch),
    test: (
      override?: Partial<ClientConnectionConfig>
    ): Promise<{ ok: boolean; local?: boolean }> => ipcRenderer.invoke('connection:test', override)
  }
}

export type ElectronApi = typeof api

contextBridge.exposeInMainWorld('perimeterIsElectron', true)
contextBridge.exposeInMainWorld('electronApi', api)