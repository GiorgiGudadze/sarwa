import { isRouteErrorResponse, useRouteError } from 'react-router'
import { statusActionClass, StatusMessage } from '@/components/ui/StatusMessage'
import { NotFoundPage } from './NotFoundPage'

/** Last line of defence: shown when a route throws while rendering. */
export function RouteErrorPage() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />
  console.error(error)

  return (
    <div className="flex h-dvh items-center justify-center">
      <StatusMessage
        tone="error"
        title="Something went wrong"
        action={
          <a href="/" className={statusActionClass}>
            Reload the app
          </a>
        }
      >
        The app hit an unexpected error. Reloading usually fixes it.
      </StatusMessage>
    </div>
  )
}
