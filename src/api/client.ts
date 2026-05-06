import axios from 'axios'
import { tokenStore } from '@/lib/tokenStore'
import { useAdminStore } from '@/store/auth.store'

const BASE_URL =
  import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/v1'

export const adminClient = axios.create({
  baseURL: BASE_URL,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
  // Sends the httpOnly refresh-token cookie automatically
  withCredentials: true,
})

// ── Request: attach in-memory access token ────────────────────────────────
adminClient.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// ── Response: silent refresh on 401 ──────────────────────────────────────
let _refreshing = false
let _queue: Array<(token: string) => void> = []

adminClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config

    if (error.response?.status === 401 && !original._retry) {
      original._retry = true

      // If already refreshing, queue this request
      if (_refreshing) {
        return new Promise<unknown>((resolve) => {
          _queue.push((newToken) => {
            original.headers.Authorization = `Bearer ${newToken}`
            resolve(adminClient(original))
          })
        })
      }

      _refreshing = true
      try {
        // Refresh token is in the httpOnly cookie — no manual handling needed
        const { data } = await adminClient.post<{ token: string; expiresIn: number }>(
          '/admin/auth/refresh'
        )
        tokenStore.set(data.token, data.expiresIn)
        _queue.forEach((cb) => cb(data.token))
        _queue = []
        original.headers.Authorization = `Bearer ${data.token}`
        return adminClient(original)
      } catch {
        _queue = []
        tokenStore.clear()
        useAdminStore.getState().logout()
        window.location.href = '/auth/login?reason=session_expired'
        return Promise.reject(error)
      } finally {
        _refreshing = false
      }
    }

    return Promise.reject(error)
  }
)
