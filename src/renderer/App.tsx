import { useEffect, useState } from 'react'
import { NotesPage } from './pages/NotesPage'
import { SettingsPage } from './pages/SettingsPage'
import { WebTokenGate } from './components/WebTokenGate'

type Screen = 'notes' | 'settings'

export default function App(): JSX.Element {
  const [screen, setScreen] = useState<Screen>('notes')

  useEffect(() => {
    void window.electronApi.app.ensureFirstRun()
  }, [])

  return (
    <WebTokenGate>
      {screen === 'settings' ? (
        <SettingsPage onBack={() => setScreen('notes')} />
      ) : (
        <NotesPage onOpenSettings={() => setScreen('settings')} />
      )}
    </WebTokenGate>
  )
}