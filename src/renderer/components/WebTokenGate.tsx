import { useState } from 'react'
import { saveWebApiToken } from '../api/ensureApi'

/** Экран входа по API-токену для веб-клиента (телефон). */
export function WebTokenGate({ children }: { children: React.ReactNode }): JSX.Element {
  const hasElectron = Boolean(window.perimeterIsElectron)
  const [token, setToken] = useState(localStorage.getItem('perimeter_api_token') || '')
  const [unlocked, setUnlocked] = useState(
    hasElectron || Boolean(localStorage.getItem('perimeter_api_token'))
  )

  if (unlocked) return <>{children}</>

  return (
    <div className="app-shell web-login">
      <h1 className="page-title">Вход на сервер</h1>
      <p className="hint">
        Вставьте API-токен с домашнего ПК (файл <code>api-token.txt</code> в папке данных сервера или
        вывод в консоли при <code>npm run server</code>).
      </p>
      <label className="field">
        <span>API-токен</span>
        <input value={token} onChange={(e) => setToken(e.target.value)} type="password" autoComplete="off" />
      </label>
      <button
        type="button"
        className="btn btn--primary"
        onClick={() => {
          saveWebApiToken(token)
          setUnlocked(true)
        }}
      >
        Подключиться
      </button>
    </div>
  )
}