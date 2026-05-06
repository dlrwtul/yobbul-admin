import { useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { adminClient } from '@/api/client'
import { tokenStore } from '@/lib/tokenStore'
import { useAdminStore } from '@/store/auth.store'
import type { AdminUser } from '@/store/auth.store'

const INACTIVITY_MS  = 30 * 60 * 1_000   // 30 min
const REFRESH_AT_MS  = 15 * 60 * 1_000   // refresh when < 15 min remaining
const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'touchstart', 'scroll', 'pointermove'] as const

// ── Auth API responses ────────────────────────────────────────────────────

interface LoginResponse {
  user: AdminUser
  token: string
  expiresIn: number          // seconds
  needsTotpSetup: boolean    // true on first login
}

interface TotpVerifyResponse {
  token: string
  expiresIn: number
}

interface TotpSetupResponse {
  secret: string
  otpauthUri: string
}

interface TotpConfirmResponse {
  recoveryCodes: string[]
}

// ── Hook ──────────────────────────────────────────────────────────────────

export function useAdminAuth() {
  const { user, isAuthenticated, setUser, setAuthenticated, setNeedsTotpSetup, logout } =
    useAdminStore()
  const navigate = useNavigate()
  const inactivityRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Inactivity timer ───────────────────────────────────────────────────
  const resetInactivity = useCallback(() => {
    if (inactivityRef.current) clearTimeout(inactivityRef.current)
    inactivityRef.current = setTimeout(() => {
      logout()
      navigate('/auth/login?reason=inactivity')
    }, INACTIVITY_MS)
  }, [logout, navigate])

  useEffect(() => {
    if (!isAuthenticated) return
    resetInactivity()
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, resetInactivity, { passive: true }))
    return () => {
      if (inactivityRef.current) clearTimeout(inactivityRef.current)
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, resetInactivity))
    }
  }, [isAuthenticated, resetInactivity])

  // ── Proactive token refresh ────────────────────────────────────────────
  const maybeRefresh = useCallback(async () => {
    if (!isAuthenticated) return
    if (tokenStore.isExpired() || tokenStore.expiresInMs() < REFRESH_AT_MS) {
      try {
        const { data } = await adminClient.post<{ token: string; expiresIn: number }>(
          '/admin/auth/refresh'
        )
        tokenStore.set(data.token, data.expiresIn)
      } catch {
        logout()
        navigate('/auth/login?reason=session_expired')
      }
    }
  }, [isAuthenticated, logout, navigate])

  // ── Auth API actions ───────────────────────────────────────────────────

  /** Step 1: email + password */
  async function login(email: string, password: string): Promise<LoginResponse> {
    const { data } = await adminClient.post<LoginResponse>('/admin/auth/login', { email, password })
    // Store user info but NOT the token yet (still need TOTP)
    setUser(data.user)
    setNeedsTotpSetup(data.needsTotpSetup)
    // Temporarily hold the pre-totp token for the verify step
    tokenStore.set(data.token, data.expiresIn)
    return data
  }

  /** Step 2: verify TOTP code after credentials */
  async function verifyTotp(code: string): Promise<void> {
    const { data } = await adminClient.post<TotpVerifyResponse>('/admin/auth/2fa/verify', { code })
    tokenStore.set(data.token, data.expiresIn)
    setAuthenticated(true)
  }

  /** First-time setup: fetch secret + QR URI from server */
  async function getTotpSetupData(): Promise<TotpSetupResponse> {
    const { data } = await adminClient.get<TotpSetupResponse>('/admin/auth/2fa/setup')
    return data
  }

  /** Confirm 2FA setup with two consecutive valid codes */
  async function confirmTotpSetup(code1: string, code2: string): Promise<TotpConfirmResponse> {
    const { data } = await adminClient.post<TotpConfirmResponse>('/admin/auth/2fa/setup/confirm', {
      code1,
      code2,
    })
    setNeedsTotpSetup(false)
    setAuthenticated(true)
    return data
  }

  /** Send reset-password email (no-op if email unknown, for security) */
  async function forgotPassword(email: string): Promise<void> {
    await adminClient.post('/admin/auth/forgot-password', { email })
  }

  /** Invalidate server-side refresh token and clear local state */
  async function logoutRemote(): Promise<void> {
    try {
      await adminClient.post('/admin/auth/logout')
    } finally {
      logout()
      navigate('/auth/login')
    }
  }

  /** Try to restore session from httpOnly refresh cookie on page load */
  async function initSession(): Promise<boolean> {
    if (tokenStore.get() && !tokenStore.isExpired()) return true
    try {
      const { data } = await adminClient.post<{ token: string; expiresIn: number }>(
        '/admin/auth/refresh'
      )
      tokenStore.set(data.token, data.expiresIn)
      setAuthenticated(true)
      return true
    } catch {
      logout()
      return false
    }
  }

  return {
    user,
    isAuthenticated,
    login,
    verifyTotp,
    getTotpSetupData,
    confirmTotpSetup,
    forgotPassword,
    logoutRemote,
    initSession,
    maybeRefresh,
    logout,
  }
}
