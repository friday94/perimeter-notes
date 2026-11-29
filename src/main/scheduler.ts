import { powerMonitor } from 'electron'
import { dataBridge } from './dataBridge'
import { showReminderNotification } from './notifications'
import { isQuietHours, localDateString } from '../shared/perimeter'

let intervalHandle: ReturnType<typeof setInterval> | null = null
let onPendingCountChange: (() => void) | null = null

export function setPendingCountCallback(cb: () => void): void {
  onPendingCountChange = cb
}

function notifyPendingCount(): void {
  onPendingCountChange?.()
}

async function tick(): Promise<void> {
  const settings = await dataBridge.getSettings()
  if (!settings.notifications_enabled) {
    notifyPendingCount()
    return
  }

  const now = new Date()
  if (isQuietHours(now, settings.quiet_hours_start, settings.quiet_hours_end)) {
    notifyPendingCount()
    return
  }

  const idleSeconds = powerMonitor.getSystemIdleTime()
  if (idleSeconds > settings.idle_threshold_seconds) {
    notifyPendingCount()
    return
  }

  const due = await dataBridge.getDueNotesForReminders()
  if (due.length === 0) {
    notifyPendingCount()
    return
  }

  showReminderNotification({
    noteIds: due.map((d) => d.id),
    titles: due.map((d) => d.title)
  })
  await dataBridge.markReminded(due.map((d) => d.id))
  notifyPendingCount()
}

export function startScheduler(): void {
  stopScheduler()
  void (async () => {
    const settings = await dataBridge.getSettings()
    const ms = Math.max(1, settings.check_interval_minutes) * 60 * 1000
    await tick()
    intervalHandle = setInterval(() => void tick(), ms)
  })()
}

export function stopScheduler(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle)
    intervalHandle = null
  }
}

export function restartScheduler(): void {
  startScheduler()
}