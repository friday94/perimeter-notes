import { nativeImage } from 'electron'
import { existsSync } from 'fs'
import { iconFilePath } from './appPaths'

/** Windows: трей и панель задач надёжно работают с PNG, не с SVG. */
function loadIcon(...candidates: string[]) {
  for (const file of candidates) {
    const path = iconFilePath(file)
    if (!existsSync(path)) continue
    const image = nativeImage.createFromPath(path)
    if (!image.isEmpty()) return image
  }
  return nativeImage.createEmpty()
}

export function createTrayIcon() {
  const image = loadIcon('tray-32.png', 'tray-16.png', 'app-48.png')
  if (image.isEmpty()) return image
  return image.resize({ width: 16, height: 16, quality: 'best' })
}

export function createTaskbarIcon() {
  return loadIcon('app-256.png', 'app-128.png', 'app-48.png')
}

export function createAppIcon(size = 256) {
  const image = createTaskbarIcon()
  if (image.isEmpty()) return undefined
  if (size === 256) return image
  return image.resize({ width: size, height: size, quality: 'best' })
}