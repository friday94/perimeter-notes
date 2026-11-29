import { app, BrowserWindow, shell, Tray, Menu } from 'electron'
import { join } from 'path'
import { configureDbEnvironment, initDb } from './db'
import { registerIpcHandlers } from './ipc'
import {
  setMainWindowForNotifications,
  requestNotificationPermission,
  focusMainWindow
} from './notifications'
import { startScheduler, setPendingCountCallback, restartScheduler } from './scheduler'
import { dataBridge } from './dataBridge'
import { createAppIcon, createTrayIcon } from './trayIcon'
import { getIsQuitting, quitApp, setQuitHook, shutdownAppServices } from './appLifecycle'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null

const isDev = !app.isPackaged

if (process.platform === 'win32') {
  app.setAppUserModelId('com.perimeter.notes')
}

configureDbEnvironment(
  () => app.getPath('userData'),
  () =>
    app.isPackaged
      ? join(process.resourcesPath, 'sql-wasm')
      : join(process.cwd(), 'node_modules', 'sql.js', 'dist')
)

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 640,
    minWidth: 360,
    minHeight: 480,
    show: false,
    autoHideMenuBar: true,
    title: 'Perimeter Notes',
    icon: createAppIcon(256),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  mainWindow.on('close', (e) => {
    if (!getIsQuitting() && process.platform !== 'darwin') {
      e.preventDefault()
      mainWindow?.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
    setMainWindowForNotifications(null)
  })

  setMainWindowForNotifications(mainWindow)

  if (isDev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function buildTrayMenu(active: number, remindToday: number): Menu {
  let pendingLabel: string
  if (active > 0) {
    pendingLabel =
      remindToday > 0
        ? `Активны сейчас: ${active} (${remindToday} ждут напоминания сегодня)`
        : `Активны сейчас: ${active}`
  } else {
    pendingLabel = 'Нет задач в периметре'
  }

  return Menu.buildFromTemplate([
    { label: pendingLabel, enabled: false },
    { type: 'separator' },
    {
      label: 'Открыть',
      click: () => focusMainWindow()
    },
    { type: 'separator' },
    {
      label: 'Выход',
      click: () => quitApp()
    }
  ])
}

async function updateTrayCounts(): Promise<void> {
  if (!tray) return
  const active = await dataBridge.countActiveInPerimeter()
  const remindToday = await dataBridge.countPendingRemindersToday()
  tray.setToolTip(
    active > 0 ? `Perimeter Notes — ${active} активных задач` : 'Perimeter Notes'
  )
  tray.setContextMenu(buildTrayMenu(active, remindToday))
}

function destroyTray(): void {
  if (tray) {
    tray.destroy()
    tray = null
  }
}

function createTray(): void {
  setQuitHook(destroyTray)
  tray = new Tray(createTrayIcon())
  tray.setToolTip('Perimeter Notes')
  void updateTrayCounts()

  tray.on('click', () => {
    focusMainWindow()
  })

  setPendingCountCallback(() => {
    void updateTrayCounts()
  })
}

app.whenReady().then(async () => {
  await initDb()
  registerIpcHandlers()
  requestNotificationPermission()

  const settings = await dataBridge.getSettings()
  app.setLoginItemSettings({
    openAtLogin: settings.launch_at_login,
    openAsHidden: true
  })

  createWindow()
  createTray()
  startScheduler()

  if (isDev && process.env.VERIFY_QUIT === '1') {
    setTimeout(() => quitApp(), 2500)
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('before-quit', () => {
  shutdownAppServices()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Keep running in tray on Windows
  }
})

export function relaunchSchedulerFromMain(): void {
  restartScheduler()
}