/**
 * PNG для трея, панели задач и electron-builder (из SVG Repo).
 */
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const svgPath = join(root, 'resources', 'icons', 'app-calendar-reminder.svg')
const outDir = join(root, 'resources', 'icons')

if (!existsSync(svgPath)) {
  console.error('SVG not found:', svgPath)
  process.exit(1)
}

const svg = readFileSync(svgPath)

/** Electron / electron-builder: лучше 256×256 или 512×512 PNG */
const targets = [
  { name: 'tray-16.png', size: 16 },
  { name: 'tray-32.png', size: 32 },
  { name: 'app-48.png', size: 48 },
  { name: 'app-128.png', size: 128 },
  { name: 'app-256.png', size: 256 },
  { name: 'app-512.png', size: 512 }
]

for (const { name, size } of targets) {
  const buf = await sharp(svg).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer()
  writeFileSync(join(outDir, name), buf)
}

console.log('Icons written to', outDir)