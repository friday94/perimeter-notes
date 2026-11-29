export type PerimeterMode = 'range' | 'days'
export type ScheduleKind = 'recurring' | 'once' | 'range_months'

export interface Note {
  id: number
  title: string
  body: string
  start_day: number
  end_day: number
  perimeter_mode: PerimeterMode
  perimeter_days: number[]
  schedule_kind: ScheduleKind
  month_start_year: number | null
  month_start_month: number | null
  month_end_year: number | null
  month_end_month: number | null
  enabled: boolean
  archived_at: string | null
  created_at: string
  updated_at: string
}

export interface NoteWithStatus extends Note {
  completedThisMonth: boolean
  inPerimeterNow: boolean
}

export interface MonthlyCompletion {
  note_id: number
  year: number
  month: number
  completed_at: string
}

export interface AppSettings {
  idle_threshold_seconds: number
  check_interval_minutes: number
  notifications_enabled: boolean
  launch_at_login: boolean
  quiet_hours_start: string | null
  quiet_hours_end: string | null
}

export const DEFAULT_SETTINGS: AppSettings = {
  idle_threshold_seconds: 120,
  check_interval_minutes: 15,
  notifications_enabled: false,
  launch_at_login: false,
  quiet_hours_start: null,
  quiet_hours_end: null
}

export interface CreateNoteInput {
  title: string
  body?: string
  start_day: number
  end_day: number
  perimeter_mode?: PerimeterMode
  perimeter_days?: number[]
  schedule_kind?: ScheduleKind
  month_start_year?: number | null
  month_start_month?: number | null
  month_end_year?: number | null
  month_end_month?: number | null
  enabled?: boolean
}

export interface UpdateNoteInput {
  title?: string
  body?: string
  start_day?: number
  end_day?: number
  perimeter_mode?: PerimeterMode
  perimeter_days?: number[]
  schedule_kind?: ScheduleKind
  month_start_year?: number | null
  month_start_month?: number | null
  month_end_year?: number | null
  month_end_month?: number | null
  enabled?: boolean
}

export type NoteFilter = 'active' | 'all' | 'archived'