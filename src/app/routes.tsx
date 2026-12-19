import type { RouteObject } from 'react-router'
import { MarketsPage } from '@/pages/MarketsPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RouteErrorPage } from '@/pages/RouteErrorPage'
import { StockDetailPage } from '@/pages/StockDetailPage'
import { AppLayout } from './AppLayout'

/** The route table, shared by the browser router and the in-memory router used in tests. */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <MarketsPage /> },
      { path: 'stocks/:symbol', element: <StockDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
