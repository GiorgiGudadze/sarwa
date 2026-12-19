import { type QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type createBrowserRouter, RouterProvider } from 'react-router'
import type { Realtime } from '@/api/realtime/create-realtime'
import { RealtimeContext } from '@/hooks/useRealtime'

interface AppProps {
  router: ReturnType<typeof createBrowserRouter>
  queryClient: QueryClient
  realtime: Realtime
}

/** The provider stack. Dependencies are passed in, so tests can supply their own. */
export function App({ router, queryClient, realtime }: AppProps) {
  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeContext value={realtime}>
        <RouterProvider router={router} />
      </RealtimeContext>
    </QueryClientProvider>
  )
}
