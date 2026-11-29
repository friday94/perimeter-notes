import { useCallback, useEffect, useState } from 'react'
import type { AppSettings } from '@shared/types'
import { Icon } from './Icon'

export function NotificationBanner(): JSX.Element | null {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setSettings(await window.electronApi.settings.get())
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (!settings || settings.notifications_enabled) {
    return null
  }

  const onEnable = async () => {
    setBusy(true)
    setHint(null)
    try {
      const result = await window.electronApi.app.enableNotifications()
      await refresh()
      if (!result.supported) {
        setHint('Система не поддерживает toast-уведомления. Откройте параметры Windows.')
      } else {
        setHint(
          'Проверьте центр уведомлений. Если пусто — в параметрах Windows включите Perimeter Notes.'
        )
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="welcome welcome--sticky" role="status">
      <p className="welcome__lead">
        <Icon name="alarm" size={20} className="icon--ui" alt="" />
        <span>
          Напоминания в приложении выключены. Включите их здесь — появится тестовое уведомление. В
          Windows при необходимости разрешите уведомления для <strong>Perimeter Notes</strong> в
          параметрах системы.
        </span>
      </p>
      <div className="welcome__actions">
        <button type="button" className="btn btn--primary" onClick={() => void onEnable()} disabled={busy}>
          {busy ? 'Включаем…' : 'Включить уведомления'}
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => void window.electronApi.app.openNotificationSettings()}
        >
          Параметры Windows
        </button>
      </div>
      {hint ? <p className="welcome__hint">{hint}</p> : null}
    </div>
  )
}