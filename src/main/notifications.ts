import { Notification, app, shell } from 'electron'
import { dataBridge } from './dataBridge'
import type { BrowserWindow } from 'electron'
import { createAppIcon } from './trayIcon'
import { restartScheduler } from './scheduler'

let mainWindow: BrowserWindow | null = null

export function setMainWindowForNotifications(win: BrowserWindow | null): void {
  mainWindow = win
}

export function focusMainWindow(): void {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  }
}

export interface ReminderBatch {
  noteIds: number[]
  titles: string[]
}

export function showReminderNotification(batch: ReminderBatch): void {
  if (!Notification.isSupported()) return

  const count = batch.titles.length

  let title: string
  let body: string

  if (count === 1) {
    title = batch.titles[0]
    body = 'Напоминание: задача в активном периметре'
  } else {
    title = `${count} задач в периметре`
    body = batch.titles.slice(0, 5).join(', ') + (count > 5 ? '…' : '')
  }

  const notification = new Notification({
    title,
    body,
    icon: createAppIcon(64),
    silent: false
  })

  notification.on('click', () => {
    focusMainWindow()
  })

  notification.show()
  void dataBridge.markReminded(batch.noteIds)
}

export function showTestNotification(): void {
  const n = new Notification({
    title: 'Perimeter Notes',
    body: 'Тест: напоминания включены. Если это окно не видели — откройте параметры Windows ниже.',
    icon: createAppIcon(64)
  })
  n.on('click', () => focusMainWindow())
  n.show()
}

/** Как реальное напоминание по одной задаче — для кнопки «Проверить» в настройках. */
export function showTestReminderPreview(): EnableNotificationsResult {
  const supported = Notification.isSupported()
  if (!supported) return { ok: false, supported: false }
  const n = new Notification({
    title: 'Пример: оплата в периметре',
    body: 'Напоминание: задача в активном периметре',
    icon: createAppIcon(64),
    silent: false
  })
  n.on('click', () => focusMainWindow())
  n.show()
  return { ok: true, supported: true }
}

export function openWindowsNotificationSettings(): void {
  if (process.platform === 'win32') {
    void shell.openExternal('ms-settings:notifications')
  }
}

export interface EnableNotificationsResult {
  ok: boolean
  supported: boolean
}

export function enableNotificationsInApp(): EnableNotificationsResult {
  const supported = Notification.isSupported()
  void dataBridge.updateSettings({ notifications_enabled: true })
  restartScheduler()
  if (supported) {
    showTestNotification()
  }
  return { ok: true, supported }
}

export function markCompleteFromNotification(noteId: number): void {
  void dataBridge.markMonthComplete(noteId)
  void dataBridge.markReminded([noteId])
}

export function snoozeNoteUntilTomorrow(noteId: number): void {
  void dataBridge.markReminded([noteId])
}

export function requestNotificationPermission(): void {
  // Windows: разрешения в «Параметры → Система → Уведомления»; тестовый toast — в enableNotificationsInApp.
}