/**
 * The wire contract between the web app and the server.
 * Both sides import these schemas, so a breaking change fails typecheck on
 * both ends and malformed payloads are rejected at runtime.
 */
export * from './realtime.ts'
export * from './stocks.ts'
