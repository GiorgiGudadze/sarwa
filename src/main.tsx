import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { createRealtime, defaultSocketUrl } from '@/api/realtime/create-realtime'
import { App } from '@/app/App'
import { createQueryClient } from '@/app/query-client'
import { routes } from '@/app/routes'

const realtime = createRealtime({ url: defaultSocketUrl() })
// The socket lives as long as the page, independent of React's render cycles.
realtime.client.start()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App
      router={createBrowserRouter(routes)}
      queryClient={createQueryClient()}
      realtime={realtime}
    />
  </StrictMode>,
)
