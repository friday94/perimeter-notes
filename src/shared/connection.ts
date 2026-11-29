export type ConnectionMode = 'local' | 'remote'

export interface ClientConnectionConfig {
  mode: ConnectionMode
  /** Например http://192.168.0.10:3921 */
  server_url: string
  api_token: string
}

export const DEFAULT_CLIENT_CONNECTION: ClientConnectionConfig = {
  mode: 'local',
  server_url: 'http://127.0.0.1:3921',
  api_token: ''
}