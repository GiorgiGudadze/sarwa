import { Link } from 'react-router'
import { statusActionClass, StatusMessage } from '@/components/ui/StatusMessage'

/** Shown for an address that no route matches. */
export function NotFoundPage() {
  return (
    <StatusMessage
      title="Page not found"
      className="pt-24"
      action={
        <Link to="/" className={statusActionClass}>
          Back to markets
        </Link>
      }
    >
      There is nothing at this address.
    </StatusMessage>
  )
}
