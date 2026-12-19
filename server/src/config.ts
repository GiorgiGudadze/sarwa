import { fileURLToPath } from 'node:url'

export interface ServerConfig {
  port: number
  host: string
  /** How often the feed emits price changes. */
  tickIntervalMs: number
  /** How often each socket gets a heartbeat and a liveness check. */
  heartbeatIntervalMs: number
  /** Artificial delay on REST responses, for exercising loading states. */
  latencyMs: number
  /** Directory of the built web app to serve, if any. */
  staticDir: string | undefined
  logLevel: 'info' | 'warn' | 'silent'
}

function intFromEnv(name: string, fallback: number): number {
  const raw = process.env[name]
  if (raw === undefined || raw === '') return fallback
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer, got "${raw}"`)
  }
  return value
}

/**
 * Reads the configuration from the environment. `--production` on the command
 * line does what `NODE_ENV=production` does: `npm run start` passes it, because
 * setting a variable inline in a script does not work in a Windows shell.
 */
export function loadConfig(args: readonly string[] = process.argv.slice(2)): ServerConfig {
  const production = process.env.NODE_ENV === 'production' || args.includes('--production')
  return {
    port: intFromEnv('PORT', 3001),
    host: process.env.HOST ?? '0.0.0.0',
    tickIntervalMs: intFromEnv('TICK_INTERVAL_MS', 250),
    heartbeatIntervalMs: intFromEnv('HEARTBEAT_INTERVAL_MS', 5000),
    latencyMs: intFromEnv('SIM_LATENCY_MS', 0),
    staticDir: production ? fileURLToPath(new URL('../../dist/', import.meta.url)) : undefined,
    logLevel: production ? 'info' : 'warn',
  }
}
