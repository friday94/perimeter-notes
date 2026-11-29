import type { NoteWithStatus } from '@shared/types'
import { formatScheduleLabel, formatWindowPreview } from '@shared/perimeter'
import { MonthCheckpoint } from './MonthCheckpoint'
import { Icon } from './Icon'

interface Props {
  note: NoteWithStatus
  onEdit: (note: NoteWithStatus) => void
  onToggleEnabled: (id: number, enabled: boolean) => void
  onMarkComplete: (id: number) => void
  onClearComplete: (id: number) => void
  onArchive: (id: number) => void
  onUnarchive?: (id: number) => void
  onDelete: (id: number) => void
}

export function NoteCard({
  note,
  onEdit,
  onToggleEnabled,
  onMarkComplete,
  onClearComplete,
  onArchive,
  onUnarchive,
  onDelete
}: Props): JSX.Element {
  const isArchived = Boolean(note.archived_at)
  const windowLabel = formatWindowPreview(note)
  const scheduleLabel = formatScheduleLabel(note)

  return (
    <article className={`card ${note.inPerimeterNow ? 'card--active' : ''}`}>
      <header className="card__header">
        <h2 className="card__title" onClick={() => onEdit(note)}>
          {note.title}
        </h2>
        <label className="toggle" title={note.enabled ? 'Включено' : 'Пауза'}>
          <input
            type="checkbox"
            checked={note.enabled}
            onChange={(e) => onToggleEnabled(note.id, e.target.checked)}
          />
          <span className="toggle__slider" />
        </label>
      </header>

      {note.body ? <p className="card__body">{note.body}</p> : null}

      <p className="card__meta">
        <Icon name="mark" size={18} className="icon--inline" alt="" />
        Периметр: <strong>{windowLabel}</strong>
        <span className="card__preview"> · {scheduleLabel}</span>
      </p>

      <div className="card__status">
        {note.inPerimeterNow && !note.completedThisMonth ? (
          <span className="badge badge--warn">
            <Icon name="alarm" size={14} className="icon--badge" alt="" />
            В периметре
          </span>
        ) : null}
        {note.completedThisMonth ? (
          <span className="badge badge--ok">
            <Icon name="check" size={14} className="icon--badge icon--ui" alt="" />
            Месяц закрыт
          </span>
        ) : null}
      </div>

      <MonthCheckpoint
        completed={note.completedThisMonth}
        onToggle={() => {
          if (note.completedThisMonth) void onClearComplete(note.id)
          else void onMarkComplete(note.id)
        }}
      />

      <footer className="card__actions">
        <button type="button" className="btn btn--ghost" onClick={() => onEdit(note)}>
          Изменить
        </button>
        {isArchived ? (
          <button type="button" className="btn btn--ghost" onClick={() => onUnarchive?.(note.id)}>
            Восстановить
          </button>
        ) : (
          <button type="button" className="btn btn--ghost btn--danger btn--icon" onClick={() => onArchive(note.id)}>
            <Icon name="archive" size={16} className="icon--ui" alt="" />
            В архив
          </button>
        )}
        <button
          type="button"
          className="btn btn--ghost btn--danger"
          onClick={() => {
            if (window.confirm(`Удалить заметку «${note.title}» без возможности восстановления?`)) {
              void onDelete(note.id)
            }
          }}
        >
          Удалить
        </button>
      </footer>
    </article>
  )
}