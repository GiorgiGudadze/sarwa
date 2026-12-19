import { WS_PATH } from '../../contract/index.ts'
import { buildApp } from './app.ts'
import { loadConfig } from './config.ts'

const config = loadConfig()
const app = await buildApp(config)

await app.fastify.listen({ port: config.port, host: config.host })
console.log(`Market server listening on http://localhost:${config.port} (socket at ${WS_PATH})`)

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().finally(() => process.exit(0))
  })
}
