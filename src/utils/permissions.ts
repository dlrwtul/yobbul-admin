import type { AdminRole } from '@/store/auth.store'

/**
 * RBAC matrix — exact implementation of doc section 4.3.
 *
 * Permission syntax:
 *   'resource.operation'  → exact match
 *   'resource.*'          → all operations on resource
 *   '*'                   → unrestricted (super_admin only)
 */
export const PERMISSIONS: Record<AdminRole, string[]> = {
  super_admin:   ['*'],
  admin:         [
    'orders.*',
    'drivers.*',
    'clients.*',
    'tickets.*',
    'analytics.read',
    'notifications.*',
    'dashboard.*',
  ],
  support_agent: [
    'orders.read',
    'orders.refund',
    'clients.*',
    'tickets.*',
    'dashboard.read',
  ],
  finance:       [
    'finance.*',
    'analytics.read',
    'dashboard.read',
  ],
  dispatcher:    [
    'orders.read',
    'orders.reassign',
    'dashboard.*',
  ],
  kyc_agent:     [
    'kyc.*',
    'drivers.read',
    'dashboard.read',
  ],
  analyst:       [
    'analytics.*',
    'dashboard.read',
  ],
}

export function can(role: AdminRole | undefined, action: string): boolean {
  if (!role) return false
  const perms = PERMISSIONS[role] ?? []
  if (perms.includes('*')) return true
  if (perms.includes(action)) return true
  const [resource] = action.split('.')
  return perms.includes(`${resource}.*`)
}
