/**
 * ADM-01  Connexion valide credentials + TOTP → redirection dashboard
 * ADM-02  Connexion avec credentials invalides → message d'erreur fr
 * ADM-03  Premier démarrage : configuration TOTP 2FA (QR → code1 → code2 → récupération)
 */

import { test, expect } from '@playwright/test'
import { mockAuthApis, mockRoute, FIXTURES } from './helpers/api-mock'

// ── ADM-01 ────────────────────────────────────────────────────────────────────

test.describe('ADM-01 — Connexion valide + TOTP', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthApis(page)
    // Dashboard data mocks so the redirect resolves
    await mockRoute(page, 'GET', '/dashboard/kpis', {
      activeOrders: 14, onlineDrivers: 8, pendingKyc: 3,
      openTickets: 5, dailyRevenue: 245000, deliveredToday: 42,
    })
  })

  test('saisie des identifiants puis TOTP → arrivée sur le tableau de bord', async ({ page }) => {
    await page.goto('/auth/login')

    // Step 1: credentials
    await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
    await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
    await page.getByRole('button', { name: /se connecter/i }).click()

    // Should advance to TOTP step
    await expect(page.getByText(/vérification 2fa/i)).toBeVisible()

    // Step 2: TOTP
    await page.getByPlaceholder('000000').fill('123456')
    await page.getByRole('button', { name: /valider/i }).click()

    // Wait for redirect
    await page.waitForURL('/')
    await expect(page.getByText(/tableau de bord/i).first()).toBeVisible()
  })

  test('le token n\'est pas écrit dans localStorage', async ({ page }) => {
    await page.goto('/auth/login')
    await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
    await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
    await page.getByRole('button', { name: /se connecter/i }).click()
    await page.getByPlaceholder('000000').fill('123456')
    await page.getByRole('button', { name: /valider/i }).click()
    await page.waitForURL('/')

    const token = await page.evaluate(() => {
      // Scan all localStorage keys for anything that looks like a JWT
      return Object.values(localStorage).some((v) => v.includes('eyJ'))
    })
    expect(token).toBe(false)
  })

  test('utilisateur non authentifié redirigé vers /auth/login', async ({ page }) => {
    await page.goto('/')
    await page.waitForURL('**/auth/login')
    await expect(page).toHaveURL(/auth\/login/)
  })
})

// ── ADM-02 ────────────────────────────────────────────────────────────────────

test.describe('ADM-02 — Identifiants invalides', () => {
  test('erreur 401 → message "Identifiants invalides" en français', async ({ page }) => {
    await mockRoute(page, 'POST', '/auth/login', { message: 'Invalid credentials' }, 401)
    await page.goto('/auth/login')

    await page.getByPlaceholder('admin@yobbul.sn').fill('inconnu@yobbul.sn')
    await page.getByPlaceholder('••••••••').fill('mauvais')
    await page.getByRole('button', { name: /se connecter/i }).click()

    await expect(page.getByText(/une erreur est survenue|email ou mot de passe/i)).toBeVisible()
    // Must stay on login page
    await expect(page).toHaveURL(/auth\/login/)
  })

  test('erreur 429 → message sur le dépassement de tentatives', async ({ page }) => {
    await mockRoute(page, 'POST', '/auth/login', { message: 'Too many attempts' }, 429)
    await page.goto('/auth/login')

    await page.getByPlaceholder('admin@yobbul.sn').fill('inconnu@yobbul.sn')
    await page.getByPlaceholder('••••••••').fill('mauvais')
    await page.getByRole('button', { name: /se connecter/i }).click()

    await expect(page.getByText(/tentatives|veuillez réessayer/i)).toBeVisible()
  })

  test('TOTP invalide → message d\'erreur sans redirection', async ({ page }) => {
    await mockRoute(page, 'POST', '/auth/login', {
      accessToken: FIXTURES.accessToken,
      user: FIXTURES.adminUser,
      needsTotpSetup: false,
    })
    await mockRoute(page, 'POST', '/auth/totp/verify', { message: 'Invalid TOTP code' }, 401)

    await page.goto('/auth/login')
    await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
    await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
    await page.getByRole('button', { name: /se connecter/i }).click()

    await page.getByPlaceholder('000000').fill('000000')
    await expect(page.getByText(/une erreur est survenue|code invalide/i)).toBeVisible()
    await expect(page).toHaveURL(/auth\/login/)
  })
})

// ── ADM-03 ────────────────────────────────────────────────────────────────────

test.describe('ADM-03 — Configuration 2FA (première connexion)', () => {
  test('flux complet : QR → confirmation deux codes → téléchargement codes de récupération', async ({ page }) => {
    // Login returns needsTotpSetup: true
    await mockRoute(page, 'POST', '/auth/login', {
      accessToken: FIXTURES.accessToken,
      user: { ...FIXTURES.adminUser, twoFactorEnabled: false },
      needsTotpSetup: true,
    })
    await mockRoute(page, 'GET', '/auth/totp/setup', {
      secret: 'JBSWY3DPEHPK3PXP',
      otpauthUrl: 'otpauth://totp/Yobbul:amadou@yobbul.sn?secret=JBSWY3DPEHPK3PXP',
      qrDataUrl: 'data:image/png;base64,iVBOR',
    })
    await mockRoute(page, 'POST', '/auth/totp/confirm', {
      recoveryCodes: ['AAAA-BBBB', 'CCCC-DDDD', 'EEEE-FFFF', 'GGGG-HHHH',
                      'IIII-JJJJ', 'KKKK-LLLL', 'MMMM-NNNN', 'OOOO-PPPP'],
    })

    await page.goto('/auth/login')
    await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
    await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
    await page.getByRole('button', { name: /se connecter/i }).click()

    // Redirect to setup page
    await page.waitForURL('**/auth/setup')
    await expect(page.getByText(/scannez le qr code/i)).toBeVisible()

    // QR code should be rendered
    await expect(page.locator('img[src^="data:image"]')).toBeVisible()

    // Step: advance from QR to code1
    await page.getByRole('button', { name: /j'ai scanné le code/i }).click()
    // First code input auto-advances to code2 on 6 chars
    await page.getByPlaceholder('000000').nth(0).fill('123456')

    // Step: second code auto-submits on 6 chars
    await page.getByPlaceholder('000000').nth(0).fill('234567')

    // Recovery codes screen
    await expect(page.getByText(/2fa activée avec succès/i)).toBeVisible()
    await expect(page.getByText('AAAA-BBBB')).toBeVisible()

    // Download button must be present
    await expect(page.getByRole('button', { name: /télécharger les codes/i })).toBeVisible()
  })
})
