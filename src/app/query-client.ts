import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/http'

const MAX_RETRIES = 2

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A 4xx will not get better by asking again; network and server errors might.
        retry: (failureCount, error) => {
          const isClientError =
            error instanceof ApiError && error.status >= 400 && error.status < 500
          return !isClientError && failureCount < MAX_RETRIES
        },
      },
    },
  })
}
