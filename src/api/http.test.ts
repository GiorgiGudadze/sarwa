import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { ApiError, getJson } from './http'

const schema = z.object({ id: z.number() })

function mockFetch(response: Response | Error) {
  const fetchMock = vi.fn(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('getJson', () => {
  it('returns the parsed body when it matches the schema', async () => {
    mockFetch(Response.json({ id: 1 }))
    await expect(getJson('/api/thing', schema)).resolves.toEqual({ id: 1 })
  })

  it("surfaces the server's error code and message", async () => {
    mockFetch(
      Response.json(
        { error: { code: 'stock_not_found', message: 'No such stock' } },
        { status: 404 },
      ),
    )
    const error = await getJson('/api/thing', schema).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: 'stock_not_found', message: 'No such stock' })
    expect((error as ApiError).isNotFound).toBe(true)
  })

  it('copes with an error response that is not in the error shape', async () => {
    mockFetch(new Response('Bad gateway', { status: 502 }))
    await expect(getJson('/api/thing', schema)).rejects.toMatchObject({
      status: 502,
      code: 'http_error',
    })
  })

  it('rejects a successful response in the wrong shape', async () => {
    mockFetch(Response.json({ id: 'one' }))
    await expect(getJson('/api/thing', schema)).rejects.toMatchObject({ code: 'invalid_response' })
  })

  it('reports a network failure as an ApiError', async () => {
    mockFetch(new TypeError('Failed to fetch'))
    await expect(getJson('/api/thing', schema)).rejects.toMatchObject({
      status: 0,
      code: 'network_error',
    })
  })
})
