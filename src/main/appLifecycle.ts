import { app } from 'electron'
import { stopScheduler } from './scheduler'

let isQuitting = false
let onBeforeQuitExtra: (() => void) | null = null

export function getIsQuitting(): boolean {
  return isQuitting
}

export function setQuitHook(extra: () => void): void {
  onBeforeQuitExtra = extra
}

export function markQuitting(): void {
  isQuitting = true
}

/** Idempotent cleanup before process exit (tray menu, before-quit, etc.). */
export function shutdownAppServices(): void {
  markQuitting()
  stopScheduler()
  onBeforeQuitExtra?.()
}

export function quitApp(): void {
  shutdownAppServices()
  app.quit()
}