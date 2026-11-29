import { createBrowserApi } from './browserApi'

/** В браузере (телефон / серверный UI) подставляем HTTP API вместо Electron preload. */
export function ensureRendererApi(): void {
  if (typeof window === 'undefined' || window.perimeterIsElectron || window.electronApi) return

  const token = localStorage.getItem('perimeter_api_token') || ''
  if (!token) return
  window.electronApi = createBrowserApi(window.location.origin, token)
}

export function saveWebApiToken(token: string): void {
  localStorage.setItem('perimeter_api_token', token.trim())
  ensureRendererApi()
  window.electronApi = createBrowserApi(window.location.origin, token.trim())
}