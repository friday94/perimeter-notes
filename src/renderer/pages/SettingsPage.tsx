import { useEffect, useState, type ReactNode } from 'react'
import type { AppSettings } from '@shared/types'
import type { ClientConnectionConfig } from '@shared/connection'
import { Icon } from '../components/Icon'

interface Props {
  onBack: () => void
}

export function SettingsPage({ onBack }: Props): JSX.Element {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [connection, setConnection] = useState<ClientConnectionConfig | null>(null)
  const [saving, setSaving] = useState(false)
  const [connMsg, setConnMsg] = useState<string | null>(null)
  const [notifTestMsg, setNotifTestMsg] = useState<string | null>(null)

  const isElectron = Boolean(window.perimeterIsElectron)

  useEffect(() => {
    void window.electronApi.settings.get().then(setSettings)
    if (isElectron && window.electronApi.connection) {
      void window.electronApi.connection.get().then(setConnection)
    }
  }, [isElectron])

  const saveConnection = async (patch: Partial<ClientConnectionConfig>) => {
    if (!window.electronApi.connection) return
    setSaving(true)
    setConnMsg(null)
    try {
      const next = await window.electronApi.connection.set(patch)
      setConnection(next)
      setConnMsg(patch.mode === 'local' ? 'Режим: локальная база на этом компьютере.' : 'Сохранено.')
    } finally {
      setSaving(false)
    }
  }

  const testConnection = async () => {
    if (!window.electronApi.connection || !connection) return
    setConnMsg(null)
    const result = await window.electronApi.connection.test(connection)
    setConnMsg(result.ok ? 'Сервер доступен.' : 'Не удалось подключиться — проверьте URL и токен.')
  }

  const patch = async (partial: Partial<AppSettings>) => {
    if (!settings) return
    setSaving(true)
    try {
      const next = await window.electronApi.settings.update(partial)
      setSettings(next)
    } finally {
      setSaving(false)
    }
  }

  if (!settings) {
    return (
      <ClientPanel onBack={onBack}>
        <p>Загрузка…</p>
      </ClientPanel>
    )
  }

  return (
    <ClientPanel onBack={onBack}>
      <h2 className="page-title page-title--icon">
        <Icon name="settings" size={24} className="icon--ui" alt="" />
        Настройки
      </h2>

      {isElectron && connection && window.electronApi.connection ? (
        <section className="settings-block">
          <h3 className="settings-subtitle">Подключение к данным</h3>
          <label className="field field--check">
            <input
              type="radio"
              name="conn-mode"
              checked={connection.mode === 'local'}
              onChange={() => void saveConnection({ mode: 'local' })}
              disabled={saving}
            />
            <span>Локально (без сервера, файл на этом ПК)</span>
          </label>
          <label className="field field--check">
            <input
              type="radio"
              name="conn-mode"
              checked={connection.mode === 'remote'}
              onChange={() => void saveConnection({ mode: 'remote' })}
              disabled={saving}
            />
            <span>Удалённый сервер (общая база, например домашний ПК)</span>
          </label>
          {connection.mode === 'remote' ? (
            <>
              <label className="field">
                <span>URL сервера</span>
                <input
                  value={connection.server_url}
                  onChange={(e) => setConnection({ ...connection, server_url: e.target.value })}
                  onBlur={() => void saveConnection({ server_url: connection.server_url })}
                  placeholder="http://192.168.0.10:3921"
                  disabled={saving}
                />
              </label>
              <label className="field">
                <span>API-токен</span>
                <input
                  type="password"
                  value={connection.api_token}
                  onChange={(e) => setConnection({ ...connection, api_token: e.target.value })}
                  onBlur={() => void saveConnection({ api_token: connection.api_token })}
                  disabled={saving}
                />
              </label>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={saving}
                onClick={() => void testConnection()}
              >
                Проверить соединение
              </button>
            </>
          ) : null}
          {connMsg ? <p className="hint">{connMsg}</p> : null}
        </section>
      ) : null}

      <label className="field field--check">
        <input
          type="checkbox"
          checked={settings.notifications_enabled}
          onChange={(e) => {
            const on = e.target.checked
            void (async () => {
              if (on) {
                await window.electronApi.app.enableNotifications()
                setSettings(await window.electronApi.settings.get())
              } else {
                await patch({ notifications_enabled: false })
              }
            })()
          }}
          disabled={saving}
        />
        <span>Включить уведомления</span>
      </label>
      <p className="hint">
        Если toast не приходят, нажмите «Параметры Windows» на главном экране или{' '}
        <button
          type="button"
          className="link-btn"
          onClick={() => void window.electronApi.app.openNotificationSettings()}
        >
          откройте уведомления системы
        </button>
        .
      </p>
      <div className="field-row field-row--actions">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={saving}
          onClick={() => {
            void (async () => {
              setNotifTestMsg(null)
              const result = await window.electronApi.app.testNotification()
              if (!result.supported) {
                setNotifTestMsg('Toast не поддерживаются на этом устройстве.')
              } else if (!result.ok) {
                setNotifTestMsg('Не удалось показать уведомление — проверьте разрешения в Windows.')
              } else {
                setNotifTestMsg('Отправлено. Проверьте центр уведомлений Windows.')
              }
            })()
          }}
        >
          Показать тестовое уведомление
        </button>
      </div>
      {notifTestMsg ? <p className="hint">{notifTestMsg}</p> : null}

      <label className="field field--check">
        <input
          type="checkbox"
          checked={settings.launch_at_login}
          onChange={(e) => void patch({ launch_at_login: e.target.checked })}
          disabled={saving}
        />
        <span>Запускать с Windows</span>
      </label>

      <label className="field">
        <span>Порог простоя (сек.) — напоминать только если простой меньше</span>
        <input
          type="number"
          min={30}
          max={3600}
          value={settings.idle_threshold_seconds}
          onChange={(e) =>
            void patch({ idle_threshold_seconds: Math.max(30, Number(e.target.value)) })
          }
          disabled={saving}
        />
      </label>

      <label className="field">
        <span>Интервал проверки (мин.)</span>
        <input
          type="number"
          min={1}
          max={120}
          value={settings.check_interval_minutes}
          onChange={(e) =>
            void patch({ check_interval_minutes: Math.max(1, Number(e.target.value)) })
          }
          disabled={saving}
        />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Тихие часы с (ЧЧ:ММ)</span>
          <input
            type="time"
            value={settings.quiet_hours_start ?? ''}
            onChange={(e) =>
              void patch({ quiet_hours_start: e.target.value || null })
            }
            disabled={saving}
          />
        </label>
        <label className="field">
          <span>до</span>
          <input
            type="time"
            value={settings.quiet_hours_end ?? ''}
            onChange={(e) => void patch({ quiet_hours_end: e.target.value || null })}
            disabled={saving}
          />
        </label>
      </div>

      <p className="hint">
        Уведомления — не чаще одного раза в день на заметку, только в периметре и когда вы
        активны за компьютером.
      </p>
    </ClientPanel>
  )
}

function ClientPanel({
  children,
  onBack
}: {
  children: ReactNode
  onBack: () => void
}): JSX.Element {
  return (
    <section className="page">
      <button type="button" className="btn btn--ghost back" onClick={onBack}>
        ← Назад
      </button>
      {children}
    </section>
  )
}