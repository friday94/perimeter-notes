import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { DEFAULT_CLIENT_CONNECTION, type ClientConnectionConfig } from '../shared/connection'
import { getDataDirectory } from './db'

function filePath(): string {
  const dir = getDataDirectory()
  mkdirSync(dir, { recursive: true })
  return join(dir, 'connection.json')
}

export function getClientConnection(): ClientConnectionConfig {
  const path = filePath()
  if (!existsSync(path)) return { ...DEFAULT_CLIENT_CONNECTION }
  try {
    return { ...DEFAULT_CLIENT_CONNECTION, ...JSON.parse(readFileSync(path, 'utf-8')) }
  } catch {
    return { ...DEFAULT_CLIENT_CONNECTION }
  }
}

export function setClientConnection(patch: Partial<ClientConnectionConfig>): ClientConnectionConfig {
  const next = { ...getClientConnection(), ...patch }
  writeFileSync(filePath(), JSON.stringify(next, null, 2), 'utf-8')
  return next
}

export function isRemoteMode(): boolean {
  return getClientConnection().mode === 'remote'
}