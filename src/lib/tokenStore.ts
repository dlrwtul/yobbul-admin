/**
 * Access token lives exclusively in memory — never in localStorage or sessionStorage.
 * The refresh token is stored in an httpOnly cookie by the server.
 */

let _accessToken: string | null = null
let _tokenExpiry: number | null = null  // Unix ms

export const tokenStore = {
  set(token: string, expiresIn: number) {
    _accessToken = token
    _tokenExpiry = Date.now() + expiresIn * 1_000
  },
  get(): string | null {
    return _accessToken
  },
  clear() {
    _accessToken = null
    _tokenExpiry = null
  },
  isExpired(): boolean {
    if (!_tokenExpiry) return true
    return Date.now() >= _tokenExpiry
  },
  /** Milliseconds until expiry, 0 if already expired */
  expiresInMs(): number {
    if (!_tokenExpiry) return 0
    return Math.max(0, _tokenExpiry - Date.now())
  },
  expiresInMinutes(): number {
    return Math.floor(this.expiresInMs() / 60_000)
  },
}
