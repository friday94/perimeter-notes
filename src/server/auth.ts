import { createHash, randomBytes } from 'crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import { join } from 'path'

export function resolveApiToken(dataDir: string): string {
  const fromEnv = process.env.PERIMETER_API_TOKEN?.trim()
  if (fromEnv) return fromEnv
  const path = join(dataDir, 'api-token.txt')
  if (existsSync(path)) return readFileSync(path, 'utf-8').trim()
  mkdirSync(dataDir, { recursive: true })
  const token = randomBytes(24).toString('hex')
  writeFileSync(path, token, 'utf-8')
  console.log(`[server] API token saved to ${path}`)
  console.log(`[server] Use header: Authorization: Bearer ${token}`)
  return token
}

export function checkAuth(header: string | undefined, expected: string): boolean {
  if (!expected) return true
  if (!header?.startsWith('Bearer ')) return false
  const got = header.slice(7).trim()
  return timingSafeEqual(got, expected)
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  let ok = 0
  for (let i = 0; i < ha.length; i++) ok |= ha[i] ^ hb[i]
  return ok === 0
}