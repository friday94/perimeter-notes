import initSqlJs, { type Database as SqlDatabase } from 'sql.js'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import type {
  AppSettings,
  CreateNoteInput,
  Note,
  NoteWithStatus,
  UpdateNoteInput
} from '../shared/types'
import { DEFAULT_SETTINGS as defaultSettings } from '../shared/types'
import {
  isInDayPerimeter,
  isScheduleActiveOnDate,
  parsePerimeterDaysJson,
  localDateString
} from '../shared/perimeter'
import { normalizeCreateInput } from '../shared/noteValidation'
import type { PerimeterMode, ScheduleKind } from '../shared/types'

let db: SqlDatabase | null = null
let dbPath = ''
let dataDirFn: (() => string) | null = null
let wasmDirFn: (() => string) | null = null

export function configureDbEnvironment(getDataDir: () => string, getWasmDir: () => string): void {
  dataDirFn = getDataDir
  wasmDirFn = getWasmDir
}

export function getDataDirectory(): string {
  if (!dataDirFn) throw new Error('DB not configured: call configureDbEnvironment')
  return dataDirFn()
}

export function getDbPath(): string {
  return join(getDataDirectory(), 'notes.db')
}

function persist(): void {
  if (!db) return
  const data = db.export()
  mkdirSync(dirname(dbPath), { recursive: true })
  writeFileSync(dbPath, Buffer.from(data))
}

function runExec(sql: string): void {
  db!.run(sql)
}

function queryAll<T extends Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
  const stmt = db!.prepare(sql)
  stmt.bind(params)
  const rows: T[] = []
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T)
  }
  stmt.free()
  return rows
}

function queryOne<T extends Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): T | undefined {
  const rows = queryAll<T>(sql, params)
  return rows[0]
}

export async function initDb(): Promise<SqlDatabase> {
  if (db) return db
  if (!wasmDirFn) throw new Error('DB not configured: call configureDbEnvironment')
  dbPath = getDbPath()
  const wasmDir = wasmDirFn()
  const SQL = await initSqlJs({
    locateFile: (file) => join(wasmDir, file)
  })
  if (existsSync(dbPath)) {
    db = new SQL.Database(readFileSync(dbPath))
  } else {
    db = new SQL.Database()
  }
  runMigrations()
  persist()
  return db
}

function runMigrations(): void {
  runExec(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      start_day INTEGER NOT NULL,
      end_day INTEGER NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      archived_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS monthly_completions (
      note_id INTEGER NOT NULL,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (note_id, year, month)
    );

    CREATE TABLE IF NOT EXISTS reminder_state (
      note_id INTEGER PRIMARY KEY,
      last_reminded_local_date TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  const count = queryOne<{ c: number }>('SELECT COUNT(*) as c FROM settings')
  if (count && count.c === 0) {
    seedSettings(defaultSettings)
  }

  migrateNotesColumns()
}

function hasColumn(table: string, column: string): boolean {
  const rows = queryAll<{ name: string }>(`PRAGMA table_info(${table})`)
  return rows.some((r) => r.name === column)
}

function addColumn(sql: string): void {
  try {
    runExec(sql)
  } catch {
    /* column may exist */
  }
}

function migrateNotesColumns(): void {
  if (!hasColumn('notes', 'perimeter_mode')) {
    addColumn("ALTER TABLE notes ADD COLUMN perimeter_mode TEXT NOT NULL DEFAULT 'range'")
  }
  if (!hasColumn('notes', 'perimeter_days')) {
    addColumn("ALTER TABLE notes ADD COLUMN perimeter_days TEXT NOT NULL DEFAULT '[]'")
  }
  if (!hasColumn('notes', 'schedule_kind')) {
    addColumn("ALTER TABLE notes ADD COLUMN schedule_kind TEXT NOT NULL DEFAULT 'recurring'")
  }
  if (!hasColumn('notes', 'month_start_year')) {
    addColumn('ALTER TABLE notes ADD COLUMN month_start_year INTEGER')
  }
  if (!hasColumn('notes', 'month_start_month')) {
    addColumn('ALTER TABLE notes ADD COLUMN month_start_month INTEGER')
  }
  if (!hasColumn('notes', 'month_end_year')) {
    addColumn('ALTER TABLE notes ADD COLUMN month_end_year INTEGER')
  }
  if (!hasColumn('notes', 'month_end_month')) {
    addColumn('ALTER TABLE notes ADD COLUMN month_end_month INTEGER')
  }
}

function seedSettings(settings: AppSettings): void {
  for (const [key, value] of Object.entries(settings)) {
    db!.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, JSON.stringify(value)])
  }
  persist()
}

function rowToNote(row: Record<string, unknown>): Note {
  const mode = (row.perimeter_mode as PerimeterMode) || 'range'
  return {
    id: Number(row.id),
    title: String(row.title),
    body: String(row.body ?? ''),
    start_day: Number(row.start_day),
    end_day: Number(row.end_day),
    perimeter_mode: mode === 'days' ? 'days' : 'range',
    perimeter_days: parsePerimeterDaysJson(row.perimeter_days as string),
    schedule_kind: ((row.schedule_kind as ScheduleKind) || 'recurring') as ScheduleKind,
    month_start_year: row.month_start_year != null ? Number(row.month_start_year) : null,
    month_start_month: row.month_start_month != null ? Number(row.month_start_month) : null,
    month_end_year: row.month_end_year != null ? Number(row.month_end_year) : null,
    month_end_month: row.month_end_month != null ? Number(row.month_end_month) : null,
    enabled: Boolean(Number(row.enabled)),
    archived_at: row.archived_at ? String(row.archived_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  }
}

function noteInPerimeterToday(note: Note, ref: Date): boolean {
  if (!isScheduleActiveOnDate(note, ref)) return false
  return isInDayPerimeter(ref, note)
}

function isActiveNote(note: Note, ref: Date): boolean {
  if (note.archived_at || !note.enabled) return false
  if (!noteInPerimeterToday(note, ref)) return false
  if (isMonthComplete(note.id, ref)) return false
  return true
}

export function listNotes(filter: 'active' | 'all' | 'archived' = 'all'): NoteWithStatus[] {
  if (!db) throw new Error('Database not initialized')

  const today = new Date()
  const year = today.getFullYear()
  const month = today.getMonth() + 1

  let sql = 'SELECT * FROM notes'
  if (filter === 'archived') {
    sql += ' WHERE archived_at IS NOT NULL'
  } else if (filter === 'active') {
    sql += ' WHERE archived_at IS NULL AND enabled = 1'
  } else {
    sql += ' WHERE archived_at IS NULL'
  }
  sql += ' ORDER BY updated_at DESC'

  const rows = queryAll<Record<string, unknown>>(sql)
  const result: NoteWithStatus[] = []

  for (const row of rows) {
    const note = rowToNote(row)
    const inPerimeterNow = noteInPerimeterToday(note, today)
    const completedThisMonth = Boolean(
      queryOne('SELECT 1 FROM monthly_completions WHERE note_id = ? AND year = ? AND month = ?', [
        note.id,
        year,
        month
      ])
    )
    if (filter === 'active' && !isActiveNote(note, today)) {
      continue
    }
    result.push({ ...note, completedThisMonth, inPerimeterNow })
  }
  return result
}

export function getNote(id: number): Note | null {
  const row = queryOne<Record<string, unknown>>('SELECT * FROM notes WHERE id = ?', [id])
  return row ? rowToNote(row) : null
}

export function createNote(input: CreateNoteInput): Note {
  const n = normalizeCreateInput(input)
  const now = new Date().toISOString()
  db!.run(
    `INSERT INTO notes (
      title, body, start_day, end_day, perimeter_mode, perimeter_days, schedule_kind,
      month_start_year, month_start_month, month_end_year, month_end_month,
      enabled, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      n.title.trim(),
      n.body?.trim() ?? '',
      n.start_day,
      n.end_day,
      n.perimeter_mode,
      JSON.stringify(n.perimeter_days),
      n.schedule_kind,
      n.month_start_year,
      n.month_start_month,
      n.month_end_year,
      n.month_end_month,
      n.enabled !== false ? 1 : 0,
      now,
      now
    ]
  )
  const idRow = queryOne<{ id: number }>('SELECT last_insert_rowid() as id')
  persist()
  return getNote(Number(idRow!.id))!
}

export function updateNote(id: number, input: UpdateNoteInput): Note {
  const existing = getNote(id)
  if (!existing) throw new Error('Заметка не найдена')

  const merged: CreateNoteInput = {
    title: input.title ?? existing.title,
    body: input.body ?? existing.body,
    start_day: input.start_day ?? existing.start_day,
    end_day: input.end_day ?? existing.end_day,
    perimeter_mode: input.perimeter_mode ?? existing.perimeter_mode,
    perimeter_days: input.perimeter_days ?? existing.perimeter_days,
    schedule_kind: input.schedule_kind ?? existing.schedule_kind,
    month_start_year: input.month_start_year !== undefined ? input.month_start_year : existing.month_start_year,
    month_start_month:
      input.month_start_month !== undefined ? input.month_start_month : existing.month_start_month,
    month_end_year: input.month_end_year !== undefined ? input.month_end_year : existing.month_end_year,
    month_end_month: input.month_end_month !== undefined ? input.month_end_month : existing.month_end_month,
    enabled: input.enabled ?? existing.enabled
  }
  const n = normalizeCreateInput(merged)

  const now = new Date().toISOString()
  db!.run(
    `UPDATE notes SET
      title = ?, body = ?, start_day = ?, end_day = ?,
      perimeter_mode = ?, perimeter_days = ?, schedule_kind = ?,
      month_start_year = ?, month_start_month = ?, month_end_year = ?, month_end_month = ?,
      enabled = ?, updated_at = ?
     WHERE id = ?`,
    [
      n.title.trim(),
      n.body?.trim() ?? '',
      n.start_day,
      n.end_day,
      n.perimeter_mode,
      JSON.stringify(n.perimeter_days),
      n.schedule_kind,
      n.month_start_year,
      n.month_start_month,
      n.month_end_year,
      n.month_end_month,
      n.enabled !== false ? 1 : 0,
      now,
      id
    ]
  )
  persist()
  return getNote(id)!
}

export function setNoteEnabled(id: number, enabled: boolean): Note {
  return updateNote(id, { enabled })
}

export function archiveNote(id: number): void {
  const now = new Date().toISOString()
  db!.run('UPDATE notes SET archived_at = ?, updated_at = ? WHERE id = ?', [now, now, id])
  persist()
}

export function unarchiveNote(id: number): void {
  const now = new Date().toISOString()
  db!.run('UPDATE notes SET archived_at = NULL, updated_at = ? WHERE id = ?', [now, id])
  persist()
}

export function deleteNote(id: number): void {
  db!.run('DELETE FROM notes WHERE id = ?', [id])
  persist()
}

export function markMonthComplete(noteId: number, ref: Date = new Date()): void {
  const year = ref.getFullYear()
  const month = ref.getMonth() + 1
  db!.run(
    `INSERT OR REPLACE INTO monthly_completions (note_id, year, month, completed_at)
     VALUES (?, ?, ?, ?)`,
    [noteId, year, month, new Date().toISOString()]
  )
  persist()
}

export function clearMonthComplete(noteId: number, ref: Date = new Date()): void {
  const year = ref.getFullYear()
  const month = ref.getMonth() + 1
  db!.run('DELETE FROM monthly_completions WHERE note_id = ? AND year = ? AND month = ?', [
    noteId,
    year,
    month
  ])
  persist()
}

export function isMonthComplete(noteId: number, ref: Date = new Date()): boolean {
  const year = ref.getFullYear()
  const month = ref.getMonth() + 1
  return Boolean(
    queryOne('SELECT 1 FROM monthly_completions WHERE note_id = ? AND year = ? AND month = ?', [
      noteId,
      year,
      month
    ])
  )
}

export function setLastReminded(noteId: number, dateStr: string): void {
  db!.run(
    `INSERT OR REPLACE INTO reminder_state (note_id, last_reminded_local_date)
     VALUES (?, ?)`,
    [noteId, dateStr]
  )
  persist()
}

export function getLastReminded(noteId: number): string | null {
  const row = queryOne<{ last_reminded_local_date: string }>(
    'SELECT last_reminded_local_date FROM reminder_state WHERE note_id = ?',
    [noteId]
  )
  return row?.last_reminded_local_date ?? null
}

export interface DueNote {
  id: number
  title: string
}

export function getDueNotesForReminders(ref: Date = new Date()): DueNote[] {
  const todayStr = localDateString(ref)
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM notes WHERE archived_at IS NULL AND enabled = 1'
  )
  const due: DueNote[] = []
  for (const row of rows) {
    const note = rowToNote(row)
    if (!isActiveNote(note, ref)) continue
    const last = getLastReminded(note.id)
    if (last === todayStr) continue
    due.push({ id: note.id, title: note.title })
  }
  return due
}

/** Совпадает с фильтром «Активны сейчас» (без учёта «уже напомнили сегодня»). */
export function countActiveInPerimeter(ref: Date = new Date()): number {
  const rows = queryAll<Record<string, unknown>>(
    'SELECT * FROM notes WHERE archived_at IS NULL AND enabled = 1'
  )
  let count = 0
  for (const row of rows) {
    const note = rowToNote(row)
    if (isActiveNote(note, ref)) count++
  }
  return count
}

/** Сколько из активных ещё не получили напоминание сегодня. */
export function countPendingRemindersToday(ref: Date = new Date()): number {
  return getDueNotesForReminders(ref).length
}

/** @deprecated use countActiveInPerimeter for tray */
export function countPendingInPerimeter(ref: Date = new Date()): number {
  return countActiveInPerimeter(ref)
}

export function getSettings(): AppSettings {
  const rows = queryAll<{ key: string; value: string }>('SELECT key, value FROM settings')
  const settings = { ...defaultSettings }
  for (const row of rows) {
    const key = row.key as keyof AppSettings
    if (key in settings) {
      ;(settings as Record<string, unknown>)[key] = JSON.parse(row.value)
    }
  }
  return settings
}

export function updateSettings(partial: Partial<AppSettings>): AppSettings {
  const current = getSettings()
  const next = { ...current, ...partial }
  for (const [key, value] of Object.entries(next)) {
    db!.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, JSON.stringify(value)])
  }
  persist()
  return next
}

export function ensureSampleNote(): void {
  const count = queryOne<{ c: number }>('SELECT COUNT(*) as c FROM notes')
  if (count && count.c === 0) {
    createNote({
      title: 'Оплатить коммуналку',
      body: 'Оплата в период с 15 по 25 число каждого месяца',
      start_day: 15,
      end_day: 25,
      schedule_kind: 'recurring',
      perimeter_mode: 'range'
    })
  }
}