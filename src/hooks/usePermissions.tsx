import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAdminStore } from '@/store/auth.store'
import { can, PERMISSIONS } from '@/utils/permissions'

// ── Core hook ─────────────────────────────────────────────────────────────

export function usePermissions() {
  const role = useAdminStore((s) => s.user?.role)
  return {
    can: (action: string) => can(role, action),
    role,
    permissions: role ? PERMISSIONS[role] : [],
  }
}

// ── HOC: ProtectedRoute ───────────────────────────────────────────────────
// Redirects to /unauthorized if the current user lacks `action` permission.

interface ProtectedRouteProps {
  action: string
  children: ReactNode
  /** Override redirect target (default: /unauthorized) */
  redirectTo?: string
}

export function ProtectedRoute({ action, children, redirectTo = '/unauthorized' }: ProtectedRouteProps) {
  const { can: check } = usePermissions()
  if (!check(action)) return <Navigate to={redirectTo} replace />
  return <>{children}</>
}

// ── Component: CanAccess ──────────────────────────────────────────────────
// Renders children only when the current user has `action` permission.
// Renders `fallback` (default: null) otherwise.

interface CanAccessProps {
  action: string
  children: ReactNode
  fallback?: ReactNode
}

export function CanAccess({ action, children, fallback = null }: CanAccessProps) {
  const { can: check } = usePermissions()
  return <>{check(action) ? children : fallback}</>
}
