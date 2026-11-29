import { isRemoteMode, getClientConnection } from './clientConnection'
import { remoteApi } from './remoteApi'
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
  countPendingRemindersToday,
  setLastReminded
} from './db'
import type {
  AppSettings,
  CreateNoteInput,
  Note,
  NoteFilter,
  NoteWithStatus,
  UpdateNoteInput
} from '../shared/types'
import { localDateString } from '../shared/perimeter'

export function connectionUsesServer(): boolean {
  return isRemoteMode()
}

export const dataBridge = {
  listNotes(filter: NoteFilter): Promise<NoteWithStatus[]> {
    return connectionUsesServer() ? remoteApi.listNotes(filter) : Promise.resolve(listNotes(filter))
  },
  getNote(id: number): Promise<Note | null> {
    return connectionUsesServer() ? remoteApi.getNote(id) : Promise.resolve(getNote(id))
  },
  createNote(input: CreateNoteInput): Promise<Note> {
    return connectionUsesServer() ? remoteApi.createNote(input) : Promise.resolve(createNote(input))
  },
  updateNote(id: number, input: UpdateNoteInput): Promise<Note> {
    return connectionUsesServer() ? remoteApi.updateNote(id, input) : Promise.resolve(updateNote(id, input))
  },
  setNoteEnabled(id: number, enabled: boolean): Promise<Note> {
    return connectionUsesServer()
      ? remoteApi.setNoteEnabled(id, enabled)
      : Promise.resolve(setNoteEnabled(id, enabled))
  },
  archiveNote(id: number): Promise<void> {
    return connectionUsesServer() ? remoteApi.archiveNote(id) : Promise.resolve(archiveNote(id))
  },
  unarchiveNote(id: number): Promise<void> {
    return connectionUsesServer() ? remoteApi.unarchiveNote(id) : Promise.resolve(unarchiveNote(id))
  },
  deleteNote(id: number): Promise<void> {
    return connectionUsesServer() ? remoteApi.deleteNote(id) : Promise.resolve(deleteNote(id))
  },
  markMonthComplete(id: number): Promise<NoteWithStatus[]> {
    return connectionUsesServer()
      ? remoteApi.markMonthComplete(id)
      : (markMonthComplete(id), Promise.resolve(listNotes('all')))
  },
  clearMonthComplete(id: number): Promise<NoteWithStatus[]> {
    return connectionUsesServer()
      ? remoteApi.clearMonthComplete(id)
      : (clearMonthComplete(id), Promise.resolve(listNotes('all')))
  },
  getSettings(): Promise<AppSettings> {
    return connectionUsesServer() ? remoteApi.getSettings() : Promise.resolve(getSettings())
  },
  updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    return connectionUsesServer()
      ? remoteApi.updateSettings(partial)
      : Promise.resolve(updateSettings(partial))
  },
  ensureFirstRun(): Promise<void> {
    return connectionUsesServer()
      ? remoteApi.ensureFirstRun().then(() => undefined)
      : (ensureSampleNote(), Promise.resolve())
  },
  async getDueNotesForReminders(ref: Date = new Date()): Promise<{ id: number; title: string }[]> {
    if (connectionUsesServer()) return remoteApi.getDueNotes()
    return getDueNotesForReminders(ref)
  },
  async countActiveInPerimeter(): Promise<number> {
    if (connectionUsesServer()) {
      const r = await remoteApi.countActive()
      return r.count
    }
    return countActiveInPerimeter()
  },
  async countPendingRemindersToday(): Promise<number> {
    if (connectionUsesServer()) {
      const due = await remoteApi.getDueNotes()
      return due.length
    }
    return countPendingRemindersToday()
  },
  async markReminded(noteIds: number[]): Promise<void> {
    const today = localDateString()
    if (connectionUsesServer()) {
      await remoteApi.markReminded(noteIds, today)
      return
    }
    for (const id of noteIds) setLastReminded(id, today)
  },
  getConnection() {
    return getClientConnection()
  }
}