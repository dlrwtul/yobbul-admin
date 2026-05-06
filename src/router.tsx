import { createBrowserRouter, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { LoginPage } from '@/pages/auth/LoginPage'
import { TwoFactorSetupPage } from '@/pages/auth/TwoFactorSetupPage'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { SetPasswordPage } from '@/pages/auth/SetPasswordPage'
import { DashboardPage } from '@/pages/dashboard/DashboardPage'
import { OrdersPage } from '@/pages/orders/OrdersPage'
import { DriversPage } from '@/pages/drivers/DriversPage'
import { DriverProfilePage } from '@/pages/drivers/DriverProfilePage'
import { KYCQueuePage } from '@/pages/kyc/KYCQueuePage'
import { ClientsPage } from '@/pages/clients/ClientsPage'
import { SupportPage } from '@/pages/support/SupportPage'
import { TicketDetailPage } from '@/pages/support/TicketDetailPage'
import { FinancePage } from '@/pages/finance/FinancePage'
import { AnalyticsPage } from '@/pages/analytics/AnalyticsPage'
import { NotificationsPage } from '@/pages/notifications/NotificationsPage'
import { SettingsPage } from '@/pages/settings/SettingsPage'
import { useAdminStore } from '@/store/auth.store'

// Zustand v5 persist hydrates asynchronously even with synchronous storage.
// Wait for hydration before checking auth state to avoid premature redirects.
function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, needsTotpSetup } = useAdminStore()
  const [hydrated, setHydrated] = useState(() => useAdminStore.persist.hasHydrated())

  useEffect(() => {
    if (hydrated) return
    return useAdminStore.persist.onFinishHydration(() => setHydrated(true))
  }, [hydrated])

  if (!hydrated) return null
  if (!isAuthenticated) return <Navigate to="/auth/login" replace />
  if (needsTotpSetup)   return <Navigate to="/auth/setup" replace />
  return <>{children}</>
}

export const router = createBrowserRouter([
  // ── Auth ──────────────────────────────────────────────────────────────────
  { path: '/auth/login',           element: <LoginPage /> },
  { path: '/auth/setup',           element: <TwoFactorSetupPage /> },
  { path: '/auth/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/auth/set-password',    element: <SetPasswordPage mode="set" /> },
  { path: '/auth/reset-password',  element: <SetPasswordPage mode="reset" /> },

  // ── Protected app ─────────────────────────────────────────────────────────
  {
    path: '/',
    element: <RequireAuth><Layout /></RequireAuth>,
    children: [
      { index: true,              element: <DashboardPage /> },
      { path: 'orders',           element: <OrdersPage /> },
      { path: 'orders/:id',       element: <OrdersPage /> },
      { path: 'drivers',           element: <DriversPage /> },
      { path: 'drivers/kyc',      element: <KYCQueuePage /> },
      { path: 'drivers/:id',      element: <DriverProfilePage /> },
      { path: 'clients',          element: <ClientsPage /> },
      { path: 'clients/:id',      element: <ClientsPage /> },
      { path: 'support',           element: <SupportPage /> },
      { path: 'support/:id',      element: <TicketDetailPage /> },
      { path: 'finance',          element: <FinancePage /> },
      { path: 'analytics',        element: <AnalyticsPage /> },
      { path: 'notifications',    element: <NotificationsPage /> },
      { path: 'settings',         element: <SettingsPage /> },
    ],
  },

  // ── Fallback ──────────────────────────────────────────────────────────────
  { path: '*', element: <Navigate to="/" replace /> },
])
