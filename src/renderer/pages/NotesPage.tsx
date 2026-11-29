import { useState } from 'react'
import type { NoteFilter, NoteWithStatus } from '@shared/types'
import { useNotes } from '../hooks/useNotes'
import { NoteCard } from '../components/NoteCard'
import { NoteEditor } from '../components/NoteEditor'
import { Icon } from '../components/Icon'
import { NotificationBanner } from '../components/NotificationBanner'

interface Props {
  onOpenSettings: () => void
}

type View = { kind: 'list' } | { kind: 'edit'; note: NoteWithStatus | null }

export function NotesPage({ onOpenSettings }: Props): JSX.Element {
  const {
    notes,
    filter,
    setFilter,
    loading,
    error,
    create,
    update,
    setEnabled,
    archive,
    unarchive,
    markComplete,
    clearComplete,
    remove
  } = useNotes('all')

  const [view, setView] = useState<View>({ kind: 'list' })

  if (view.kind === 'edit') {
    return (
      <NoteEditor
        note={view.note}
        onCancel={() => setView({ kind: 'list' })}
        onDelete={
          view.note
            ? async (id) => {
                await remove(id)
                setView({ kind: 'list' })
              }
            : undefined
        }
        onSave={async (data) => {
          try {
            if (view.note) {
              await update(view.note.id, data)
            } else {
              await create(data)
            }
            setView({ kind: 'list' })
          } catch (e) {
            throw e
          }
        }}
      />
    )
  }

  const filters: { id: NoteFilter; label: string }[] = [
    { id: 'active', label: 'Активны сейчас' },
    { id: 'all', label: 'Все' },
    { id: 'archived', label: 'Архив' }
  ]

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-header__brand">
          <Icon name="app" size={28} className="icon--brand" alt="" />
          <span>Perimeter Notes</span>
        </h1>
        <div className="app-header__actions">
          <button type="button" className="btn btn--ghost btn--icon" onClick={onOpenSettings}>
            <Icon name="settings" size={18} className="icon--ui" alt="" />
            <span>Настройки</span>
          </button>
          <button
            type="button"
            className="btn btn--primary btn--icon"
            onClick={() => setView({ kind: 'edit', note: null })}
          >
            <Icon name="plus" size={18} className="icon--on-primary" alt="" />
            <span>Заметка</span>
          </button>
        </div>
      </header>

      <NotificationBanner />

      <nav className="filters">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`filter ${filter === f.id ? 'filter--active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </nav>

      {loading ? <p className="muted center">Загрузка…</p> : null}
      {error ? <p className="error center">{error}</p> : null}

      <ul className="note-list">
        {notes.map((note) => (
          <li key={note.id}>
            <NoteCard
              note={note}
              onEdit={(n) => setView({ kind: 'edit', note: n })}
              onToggleEnabled={(id, en) => void setEnabled(id, en)}
              onMarkComplete={(id) => void markComplete(id)}
              onClearComplete={(id) => void clearComplete(id)}
              onArchive={(id) => void archive(id)}
              onUnarchive={(id) => void unarchive(id)}
              onDelete={(id) => void remove(id)}
            />
          </li>
        ))}
      </ul>

      {!loading && notes.length === 0 ? (
        <p className="muted center empty">Нет заметок в этом разделе</p>
      ) : null}
    </div>
  )
}