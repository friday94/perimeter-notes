import { useCallback, useEffect, useState } from 'react'
import type { CreateNoteInput, NoteFilter, NoteWithStatus, UpdateNoteInput } from '@shared/types'

export function useNotes(initialFilter: NoteFilter = 'all') {
  const [notes, setNotes] = useState<NoteWithStatus[]>([])
  const [filter, setFilter] = useState<NoteFilter>(initialFilter)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (f: NoteFilter = filter) => {
    setLoading(true)
    setError(null)
    try {
      const data = await window.electronApi.notes.list(f)
      setNotes(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    void refresh(filter)
  }, [filter, refresh])

  const create = async (input: CreateNoteInput) => {
    await window.electronApi.notes.create(input)
    await refresh(filter)
  }

  const update = async (id: number, input: UpdateNoteInput) => {
    await window.electronApi.notes.update(id, input)
    await refresh(filter)
  }

  const setEnabled = async (id: number, enabled: boolean) => {
    await window.electronApi.notes.setEnabled(id, enabled)
    await refresh(filter)
  }

  const archive = async (id: number) => {
    await window.electronApi.notes.archive(id)
    await refresh(filter)
  }

  const unarchive = async (id: number) => {
    await window.electronApi.notes.unarchive(id)
    await refresh(filter)
  }

  const markComplete = async (id: number) => {
    const data = await window.electronApi.notes.markMonthComplete(id)
    if (filter === 'all') setNotes(data)
    else await refresh(filter)
  }

  const clearComplete = async (id: number) => {
    await window.electronApi.notes.clearMonthComplete(id)
    await refresh(filter)
  }

  const remove = async (id: number) => {
    await window.electronApi.notes.delete(id)
    await refresh(filter)
  }

  return {
    notes,
    filter,
    setFilter,
    loading,
    error,
    refresh,
    create,
    update,
    setEnabled,
    archive,
    unarchive,
    markComplete,
    clearComplete,
    remove
  }
}