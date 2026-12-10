import { Navigate, useLocation } from 'react-router'
import { useAuth } from './useAuth'
import PageLoader from '../../app/layout/PageLoader'

export default function RequireAuth({ children }) {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <PageLoader />
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}
