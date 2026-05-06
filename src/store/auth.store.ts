import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { tokenStore } from '@/lib/tokenStore'

export type AdminRole =
  | 'super_admin'
  | 'admin'
  | 'support_agent'
  | 'finance'
  | 'dispatcher'
  | 'kyc_agent'
  | 'analyst'

export interface AdminUser {
  id: string
  name: string
  email: string
  role: AdminRole
  avatar?: string
  twoFactorEnabled: boolean
}

interface AuthState {
  // User info persisted across reloads (token is NOT persisted — lives in tokenStore)
  user: AdminUser | null
  isAuthenticated: boolean
  // Set to true when first-time 2FA setup is required
  needsTotpSetup: boolean

  setUser: (user: AdminUser) => void
  setAuthenticated: (value: boolean) => void
  setNeedsTotpSetup: (value: boolean) => void
  logout: () => void
}

export const useAdminStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      needsTotpSetup: false,

      setUser: (user) => set({ user }),
      setAuthenticated: (value) => set({ isAuthenticated: value }),
      setNeedsTotpSetup: (value) => set({ needsTotpSetup: value }),
      logout: () => {
        tokenStore.clear()
        set({ user: null, isAuthenticated: false, needsTotpSetup: false })
      },
    }),
    {
      name: 'yobbul-admin-session',
      // Only persist user metadata — never the token
      partialize: (s) => ({
        user: s.user,
        isAuthenticated: s.isAuthenticated,
        needsTotpSetup: s.needsTotpSetup,
      }),
    }
  )
)
