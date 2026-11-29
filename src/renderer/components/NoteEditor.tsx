import { useEffect, useMemo, useState } from 'react'
import type { NoteWithStatus, PerimeterMode, ScheduleKind } from '@shared/types'
import type { CreateNoteInput } from '@shared/types'
import {
  formatWindowPreview,
  monthInputValue,
  parseMonthInput,
  yearMonthToIndex
} from '@shared/perimeter'
import {
  defaultMonthFields,
  formatDaysList,
  parseDaysList
} from '@shared/noteValidation'
import { Icon } from './Icon'

interface Props {
  note?: NoteWithStatus | null
  onSave: (data: CreateNoteInput) => Promise<void>
  onCancel: () => void
  onDelete?: (id: number) => Promise<void>
}

export function NoteEditor({ note, onSave, onCancel, onDelete }: Props): JSX.Element {
  const nowFields = defaultMonthFields()
  const [title, setTitle] = useState(note?.title ?? '')
  const [body, setBody] = useState(note?.body ?? '')
  const [perimeterMode, setPerimeterMode] = useState<PerimeterMode>(note?.perimeter_mode ?? 'range')
  const [startDay, setStartDay] = useState(note?.start_day ?? 15)
  const [endDay, setEndDay] = useState(note?.end_day ?? 25)
  const [daysText, setDaysText] = useState(formatDaysList(note?.perimeter_days ?? []))
  const [scheduleKind, setScheduleKind] = useState<ScheduleKind>(note?.schedule_kind ?? 'recurring')
  const [monthOnce, setMonthOnce] = useState(
    monthInputValue(
      note?.month_start_year ?? nowFields.month_start_year,
      note?.month_start_month ?? nowFields.month_start_month
    )
  )
  const [monthFrom, setMonthFrom] = useState(
    monthInputValue(
      note?.month_start_year ?? nowFields.month_start_year,
      note?.month_start_month ?? nowFields.month_start_month
    )
  )
  const [monthTo, setMonthTo] = useState(
    monthInputValue(
      note?.month_end_year ?? nowFields.month_end_year,
      note?.month_end_month ?? nowFields.month_end_month
    )
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!note) return
    setTitle(note.title)
    setBody(note.body)
    setPerimeterMode(note.perimeter_mode)
    setStartDay(note.start_day)
    setEndDay(note.end_day)
    setDaysText(formatDaysList(note.perimeter_days))
    setScheduleKind(note.schedule_kind)
    if (note.month_start_year && note.month_start_month) {
      setMonthOnce(monthInputValue(note.month_start_year, note.month_start_month))
      setMonthFrom(monthInputValue(note.month_start_year, note.month_start_month))
    }
    if (note.month_end_year && note.month_end_month) {
      setMonthTo(monthInputValue(note.month_end_year, note.month_end_month))
    }
  }, [note])

  const preview = useMemo(() => {
    const days = parseDaysList(daysText)
    return formatWindowPreview({
      start_day: startDay,
      end_day: endDay,
      perimeter_mode: perimeterMode,
      perimeter_days: days
    })
  }, [perimeterMode, startDay, endDay, daysText])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!title.trim()) {
      setError('Укажите название')
      return
    }

    let month_start_year: number | null = null
    let month_start_month: number | null = null
    let month_end_year: number | null = null
    let month_end_month: number | null = null

    if (scheduleKind === 'once') {
      const p = parseMonthInput(monthOnce)
      if (!p) {
        setError('Укажите месяц для разовой заметки')
        return
      }
      month_start_year = p.year
      month_start_month = p.month
      month_end_year = p.year
      month_end_month = p.month
    } else if (scheduleKind === 'range_months') {
      const a = parseMonthInput(monthFrom)
      const b = parseMonthInput(monthTo)
      if (!a || !b) {
        setError('Укажите период месяцев')
        return
      }
      if (yearMonthToIndex(a.year, a.month) > yearMonthToIndex(b.year, b.month)) {
        setError('Конец периода не может быть раньше начала')
        return
      }
      month_start_year = a.year
      month_start_month = a.month
      month_end_year = b.year
      month_end_month = b.month
    }

    const payload: CreateNoteInput = {
      title: title.trim(),
      body: body.trim(),
      start_day: perimeterMode === 'range' ? startDay : 1,
      end_day: perimeterMode === 'range' ? endDay : 31,
      perimeter_mode: perimeterMode,
      perimeter_days: perimeterMode === 'days' ? parseDaysList(daysText) : [],
      schedule_kind: scheduleKind,
      month_start_year,
      month_start_month,
      month_end_year,
      month_end_month
    }

    if (perimeterMode === 'range' && startDay > endDay) {
      setError('В диапазоне день «с» не может быть позже «по»')
      return
    }

    setSaving(true)
    try {
      await onSave(payload)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="editor" onSubmit={(e) => void submit(e)}>
      <h2 className="editor__title editor__title--icon">
        <Icon name={note ? 'note' : 'plus'} size={24} className="icon--inline" alt="" />
        {note ? 'Редактирование' : 'Новая заметка'}
      </h2>

      <label className="field">
        <span>Название</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Оплатить коммуналку"
          autoFocus
        />
      </label>

      <label className="field">
        <span>Описание (необязательно)</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="Детали задачи"
        />
      </label>

      <fieldset className="fieldset">
        <legend>Повторение</legend>
        <label className="field field--check">
          <input
            type="radio"
            name="schedule"
            checked={scheduleKind === 'recurring'}
            onChange={() => setScheduleKind('recurring')}
          />
          <span>Возобновляемая — каждый месяц, пока не удалите</span>
        </label>
        <label className="field field--check">
          <input
            type="radio"
            name="schedule"
            checked={scheduleKind === 'once'}
            onChange={() => setScheduleKind('once')}
          />
          <span>Разовая — только один выбранный месяц</span>
        </label>
        <label className="field field--check">
          <input
            type="radio"
            name="schedule"
            checked={scheduleKind === 'range_months'}
            onChange={() => setScheduleKind('range_months')}
          />
          <span>На период — несколько месяцев подряд</span>
        </label>
        {scheduleKind === 'once' ? (
          <label className="field">
            <span>Месяц</span>
            <input type="month" value={monthOnce} onChange={(e) => setMonthOnce(e.target.value)} />
          </label>
        ) : null}
        {scheduleKind === 'range_months' ? (
          <div className="field-row">
            <label className="field">
              <span>С месяца</span>
              <input type="month" value={monthFrom} onChange={(e) => setMonthFrom(e.target.value)} />
            </label>
            <label className="field">
              <span>По месяц</span>
              <input type="month" value={monthTo} onChange={(e) => setMonthTo(e.target.value)} />
            </label>
          </div>
        ) : null}
      </fieldset>

      <fieldset className="fieldset">
        <legend>Дни внутри месяца</legend>
        <label className="field field--check">
          <input
            type="radio"
            name="perimeter"
            checked={perimeterMode === 'range'}
            onChange={() => setPerimeterMode('range')}
          />
          <span>Диапазон (включая один день: с = по)</span>
        </label>
        {perimeterMode === 'range' ? (
          <div className="field-row">
            <label className="field">
              <span>С дня</span>
              <input
                type="number"
                min={1}
                max={31}
                value={startDay}
                onChange={(e) => setStartDay(Number(e.target.value))}
              />
            </label>
            <label className="field">
              <span>По день</span>
              <input
                type="number"
                min={1}
                max={31}
                value={endDay}
                onChange={(e) => setEndDay(Number(e.target.value))}
              />
            </label>
          </div>
        ) : null}
        <label className="field field--check">
          <input
            type="radio"
            name="perimeter"
            checked={perimeterMode === 'days'}
            onChange={() => setPerimeterMode('days')}
          />
          <span>Несколько отдельных дней</span>
        </label>
        {perimeterMode === 'days' ? (
          <label className="field">
            <span>Дни (через запятую, 1–31)</span>
            <input
              value={daysText}
              onChange={(e) => setDaysText(e.target.value)}
              placeholder="15, 20, 25"
            />
          </label>
        ) : null}
      </fieldset>

      <p className="editor__preview">
        <Icon name="mark" size={18} className="icon--inline" alt="" />
        В этом месяце: {preview}
      </p>

      {error ? <p className="error">{error}</p> : null}

      <div className="editor__actions editor__actions--spread">
        {note && onDelete ? (
          <button
            type="button"
            className="btn btn--ghost btn--danger"
            disabled={saving}
            onClick={() => {
              if (window.confirm(`Удалить заметку «${note.title}» без возможности восстановления?`)) {
                void onDelete(note.id)
              }
            }}
          >
            Удалить
          </button>
        ) : (
          <span />
        )}
        <div className="editor__actions__right">
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={saving}>
            Отмена
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Сохранение…' : 'Сохранить'}
          </button>
        </div>
      </div>
    </form>
  )
}