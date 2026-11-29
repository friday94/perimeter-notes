import type { CreateNoteInput, PerimeterMode, ScheduleKind } from './types'
import { yearMonthToIndex } from './perimeter'

export function validateNoteInput(input: {
  start_day: number
  end_day: number
  perimeter_mode: PerimeterMode
  perimeter_days: number[]
  schedule_kind: ScheduleKind
  month_start_year: number | null
  month_start_month: number | null
  month_end_year: number | null
  month_end_month: number | null
}): void {
  if (input.perimeter_mode === 'range') {
    if (input.start_day > input.end_day) {
      throw new Error('В диапазоне день «с» не может быть позже дня «по»')
    }
  } else {
    const days = [...new Set(input.perimeter_days)].filter((d) => d >= 1 && d <= 31)
    if (days.length === 0) {
      throw new Error('Укажите хотя бы один день месяца')
    }
  }

  if (input.schedule_kind === 'once') {
    if (input.month_start_year == null || input.month_start_month == null) {
      throw new Error('Для разовой заметки укажите месяц')
    }
  }

  if (input.schedule_kind === 'range_months') {
    if (
      input.month_start_year == null ||
      input.month_start_month == null ||
      input.month_end_year == null ||
      input.month_end_month == null
    ) {
      throw new Error('Укажите начало и конец периода месяцев')
    }
    const start = yearMonthToIndex(input.month_start_year, input.month_start_month)
    const end = yearMonthToIndex(input.month_end_year, input.month_end_month)
    if (start > end) throw new Error('Конец периода не может быть раньше начала')
  }
}

export function normalizeCreateInput(input: CreateNoteInput): CreateNoteInput & {
  perimeter_mode: PerimeterMode
  perimeter_days: number[]
  schedule_kind: ScheduleKind
} {
  const schedule_kind = input.schedule_kind ?? 'recurring'
  const perimeter_mode = input.perimeter_mode ?? 'range'
  const perimeter_days = [...new Set(input.perimeter_days ?? [])].sort((a, b) => a - b)

  let month_start_year = input.month_start_year ?? null
  let month_start_month = input.month_start_month ?? null
  let month_end_year = input.month_end_year ?? null
  let month_end_month = input.month_end_month ?? null

  if (schedule_kind === 'recurring') {
    month_start_year = null
    month_start_month = null
    month_end_year = null
    month_end_month = null
  } else if (schedule_kind === 'once') {
    month_end_year = month_start_year
    month_end_month = month_start_month
  }

  const normalized = {
    ...input,
    perimeter_mode,
    perimeter_days,
    schedule_kind,
    month_start_year,
    month_start_month,
    month_end_year,
    month_end_month
  }

  validateNoteInput(normalized)
  return normalized
}

export function parseDaysList(text: string): number[] {
  return [
    ...new Set(
      text
        .split(/[,;\s]+/)
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n) && n >= 1 && n <= 31)
    )
  ].sort((a, b) => a - b)
}

export function formatDaysList(days: number[]): string {
  return days.join(', ')
}

export function defaultMonthFields(ref: Date = new Date()) {
  return {
    month_start_year: ref.getFullYear(),
    month_start_month: ref.getMonth() + 1,
    month_end_year: ref.getFullYear(),
    month_end_month: ref.getMonth() + 1
  }
}