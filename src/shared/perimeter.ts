import type { Note, PerimeterMode, ScheduleKind } from './types'

const MONTH_NAMES_RU = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек'
]

export interface PerimeterFields {
  start_day: number
  end_day: number
  perimeter_mode: PerimeterMode
  perimeter_days: number[]
}

export interface ScheduleFields {
  schedule_kind: ScheduleKind
  month_start_year: number | null
  month_start_month: number | null
  month_end_year: number | null
  month_end_month: number | null
}

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function effectiveDayRange(
  year: number,
  month: number,
  startDay: number,
  endDay: number
): { effectiveStart: number; effectiveEnd: number } {
  const lastDay = lastDayOfMonth(year, month)
  return {
    effectiveStart: Math.min(startDay, lastDay),
    effectiveEnd: Math.min(endDay, lastDay)
  }
}

export function normalizePerimeterDays(days: number[], year: number, month: number): number[] {
  const last = lastDayOfMonth(year, month)
  const uniq = [...new Set(days.map((d) => Math.min(Math.max(1, d), 31)))].filter((d) => d <= last)
  return uniq.sort((a, b) => a - b)
}

export function parsePerimeterDaysJson(raw: string | null | undefined): number[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.map((n) => Number(n)).filter((n) => n >= 1 && n <= 31)
  } catch {
    return []
  }
}

export function isInDayPerimeter(today: Date, fields: PerimeterFields): boolean {
  const year = today.getFullYear()
  const month = today.getMonth() + 1
  const d = today.getDate()

  if (fields.perimeter_mode === 'days') {
    const days = normalizePerimeterDays(fields.perimeter_days, year, month)
    if (days.length === 0) return false
    return days.includes(d)
  }

  const { effectiveStart, effectiveEnd } = effectiveDayRange(year, month, fields.start_day, fields.end_day)
  return d >= effectiveStart && d <= effectiveEnd
}

export function yearMonthToIndex(year: number, month: number): number {
  return year * 12 + (month - 1)
}

export function isScheduleActiveOnDate(schedule: ScheduleFields, ref: Date = new Date()): boolean {
  const y = ref.getFullYear()
  const m = ref.getMonth() + 1
  const cur = yearMonthToIndex(y, m)

  switch (schedule.schedule_kind) {
    case 'recurring':
      return true
    case 'once': {
      if (schedule.month_start_year == null || schedule.month_start_month == null) return false
      return y === schedule.month_start_year && m === schedule.month_start_month
    }
    case 'range_months': {
      if (
        schedule.month_start_year == null ||
        schedule.month_start_month == null ||
        schedule.month_end_year == null ||
        schedule.month_end_month == null
      ) {
        return false
      }
      const start = yearMonthToIndex(schedule.month_start_year, schedule.month_start_month)
      const end = yearMonthToIndex(schedule.month_end_year, schedule.month_end_month)
      return cur >= start && cur <= end
    }
    default:
      return true
  }
}

export function isNoteActiveNow(note: Note, ref: Date = new Date()): boolean {
  if (note.archived_at || !note.enabled) return false
  if (!isScheduleActiveOnDate(note, ref)) return false
  return isInDayPerimeter(ref, note)
}

/** @deprecated use isInDayPerimeter */
export function isInMonthlyWindow(today: Date, startDay: number, endDay: number): boolean {
  return isInDayPerimeter(today, {
    start_day: startDay,
    end_day: endDay,
    perimeter_mode: 'range',
    perimeter_days: []
  })
}

export function localDateString(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatWindowPreview(fields: PerimeterFields, ref: Date = new Date()): string {
  const year = ref.getFullYear()
  const month = ref.getMonth() + 1
  const monthLabel = MONTH_NAMES_RU[ref.getMonth()]

  if (fields.perimeter_mode === 'days') {
    const days = normalizePerimeterDays(fields.perimeter_days, year, month)
    if (days.length === 0) return 'дни не заданы'
    if (days.length === 1) return `${days[0]} ${monthLabel}`
    return `${days.join(', ')} ${monthLabel}`
  }

  const { effectiveStart, effectiveEnd } = effectiveDayRange(
    year,
    month,
    fields.start_day,
    fields.end_day
  )
  if (effectiveStart === effectiveEnd) return `${effectiveStart} ${monthLabel}`
  return `${effectiveStart} ${monthLabel} – ${effectiveEnd} ${monthLabel}`
}

export function formatScheduleLabel(note: Note): string {
  switch (note.schedule_kind) {
    case 'recurring':
      return 'Каждый месяц'
    case 'once':
      if (note.month_start_year && note.month_start_month) {
        return `Разово: ${String(note.month_start_month).padStart(2, '0')}.${note.month_start_year}`
      }
      return 'Разово'
    case 'range_months':
      if (
        note.month_start_year &&
        note.month_start_month &&
        note.month_end_year &&
        note.month_end_month
      ) {
        const a = `${String(note.month_start_month).padStart(2, '0')}.${note.month_start_year}`
        const b = `${String(note.month_end_month).padStart(2, '0')}.${note.month_end_year}`
        return `Период: ${a} – ${b}`
      }
      return 'Период месяцев'
    default:
      return ''
  }
}

export function formatMonthLabel(date: Date = new Date()): string {
  const months = [
    'январе',
    'феврале',
    'марте',
    'апреле',
    'мае',
    'июне',
    'июле',
    'августе',
    'сентябре',
    'октябре',
    'ноябре',
    'декабре'
  ]
  return `${months[date.getMonth()]} ${date.getFullYear()}`
}

export function isQuietHours(now: Date, start: string | null, end: string | null): boolean {
  if (!start || !end) return false
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const mins = now.getHours() * 60 + now.getMinutes()
  const startMins = sh * 60 + sm
  const endMins = eh * 60 + em
  if (startMins <= endMins) {
    return mins >= startMins && mins < endMins
  }
  return mins >= startMins || mins < endMins
}

export function monthInputValue(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function parseMonthInput(value: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(value)
  if (!m) return null
  const year = Number(m[1])
  const month = Number(m[2])
  if (month < 1 || month > 12) return null
  return { year, month }
}