import { apiErrorSchema } from '@contract'
import type { z } from 'zod'

/** Any failed request: the server said no, the network failed, or the payload was malformed. */
export class ApiError extends Error {
  /** HTTP status, or 0 when no response arrived. */
  readonly status: number
  /** Machine-readable reason, e.g. `stock_not_found`. */
  readonly code: string

  constructor(status: number, code: string, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }

  get isNotFound(): boolean {
    return this.status === 404
  }
}

/** GETs JSON and validates it against `schema`, so callers only ever see contract-shaped data. */
export async function getJson<T>(
  path: string,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { signal, headers: { Accept: 'application/json' } })
  } catch (cause) {
    if (signal?.aborted) throw cause
    throw new ApiError(0, 'network_error', 'Could not reach the server', { cause })
  }

  const body: unknown = await response.json().catch(() => undefined)

  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(body)
    throw new ApiError(
      response.status,
      parsed.success ? parsed.data.error.code : 'http_error',
      parsed.success ? parsed.data.error.message : `Request failed with status ${response.status}`,
    )
  }

  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw new ApiError(response.status, 'invalid_response', 'The server sent unexpected data', {
      cause: parsed.error,
    })
  }
  return parsed.data
}
