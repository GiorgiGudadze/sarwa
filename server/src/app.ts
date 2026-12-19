import { existsSync } from 'node:fs'
import fastifyStatic from '@fastify/static'
import Fastify, { type FastifyInstance } from 'fastify'
import { API_PREFIX, type ApiErrorBody, WS_PATH } from '../../contract/index.ts'
import type { ServerConfig } from './config.ts'
import { registerStockRoutes } from './http/stocks.routes.ts'
import { CATALOG } from './market/catalog.ts'
import { MarketFeed } from './market/feed.ts'
import { attachGateway, type Gateway } from './ws/gateway.ts'

export interface App {
  fastify: FastifyInstance
  feed: MarketFeed
  gateway: Gateway
  close(): Promise<void>
}

export type AppOptions = Partial<ServerConfig> & {
  /** Clock and randomness are injectable so tests can make the feed deterministic. */
  now?: () => number
  random?: () => number
}

/**
 * Builds the whole server without binding a port, so tests can drive it with
 * `fastify.inject()` or listen on an ephemeral port.
 */
export async function buildApp(options: AppOptions = {}): Promise<App> {
  const now = options.now ?? Date.now
  const logLevel = options.logLevel ?? 'silent'
  const latencyMs = options.latencyMs ?? 0

  const fastify = Fastify({ logger: logLevel === 'silent' ? false : { level: logLevel } })

  if (latencyMs > 0) {
    fastify.addHook('onRequest', async (request) => {
      if (request.url.startsWith(API_PREFIX)) {
        await new Promise((resolve) => setTimeout(resolve, latencyMs))
      }
    })
  }

  registerStockRoutes(fastify, { now })

  const staticDir = options.staticDir
  const serveWebApp = staticDir !== undefined && existsSync(staticDir)
  if (serveWebApp) {
    await fastify.register(fastifyStatic, { root: staticDir })
  }

  fastify.setNotFoundHandler((request, reply) => {
    const isApiCall = request.url.startsWith(API_PREFIX) || request.url.startsWith(WS_PATH)
    if (serveWebApp && request.method === 'GET' && !isApiCall) {
      // Client-side routes: let the web app's router handle the path.
      return reply.sendFile('index.html')
    }
    const body: ApiErrorBody = {
      error: { code: 'not_found', message: `Route ${request.method} ${request.url} not found` },
    }
    return reply.status(404).send(body)
  })

  fastify.setErrorHandler((error, request, reply) => {
    request.log.error(error)
    const body: ApiErrorBody = {
      error: { code: 'internal_error', message: 'Something went wrong on the server' },
    }
    return reply.status(500).send(body)
  })

  const feed = new MarketFeed({
    stocks: CATALOG,
    intervalMs: options.tickIntervalMs,
    now,
    random: options.random,
  })
  const gateway = attachGateway({
    server: fastify.server,
    feed,
    heartbeatIntervalMs: options.heartbeatIntervalMs ?? 5000,
    now,
  })
  feed.start()

  return {
    fastify,
    feed,
    gateway,
    async close() {
      feed.stop()
      await gateway.close()
      await fastify.close()
    },
  }
}
