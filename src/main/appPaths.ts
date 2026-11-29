import { app } from 'electron'
import { join } from 'path'

export function resourcesIconsDir(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'icons')
  }
  return join(app.getAppPath(), 'resources', 'icons')
}

export function iconFilePath(fileName: string): string {
  return join(resourcesIconsDir(), fileName)
}