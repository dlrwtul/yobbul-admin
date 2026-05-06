# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> ADM-02 — Identifiants invalides >> erreur 401 → message "Identifiants invalides" en français
- Location: e2e/auth.spec.ts:68:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/une erreur est survenue|email ou mot de passe/i)
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for getByText(/une erreur est survenue|email ou mot de passe/i)

```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e7]: "Y"
      - heading "Yobbul Admin" [level=1] [ref=e8]
      - paragraph [ref=e9]: Espace de contrôle opérationnel
    - generic [ref=e10]:
      - heading "Connexion" [level=2] [ref=e11]
      - generic [ref=e12]:
        - generic [ref=e13]:
          - generic [ref=e14]: Email
          - textbox "admin@yobbul.sn" [ref=e15]: inconnu@yobbul.sn
        - generic [ref=e16]:
          - generic [ref=e17]: Mot de passe
          - textbox "••••••••" [active] [ref=e18]: mauvais
          - paragraph [ref=e19]: Mot de passe requis
        - button "Se connecter" [ref=e20] [cursor=pointer]
  - region "Notifications alt+T"
```

# Test source

```ts
  1   | /**
  2   |  * ADM-01  Connexion valide credentials + TOTP → redirection dashboard
  3   |  * ADM-02  Connexion avec credentials invalides → message d'erreur fr
  4   |  * ADM-03  Premier démarrage : configuration TOTP 2FA (QR → code1 → code2 → récupération)
  5   |  */
  6   | 
  7   | import { test, expect } from '@playwright/test'
  8   | import { mockAuthApis, mockRoute, FIXTURES } from './helpers/api-mock'
  9   | 
  10  | // ── ADM-01 ────────────────────────────────────────────────────────────────────
  11  | 
  12  | test.describe('ADM-01 — Connexion valide + TOTP', () => {
  13  |   test.beforeEach(async ({ page }) => {
  14  |     await mockAuthApis(page)
  15  |     // Dashboard data mocks so the redirect resolves
  16  |     await mockRoute(page, 'GET', '/dashboard/kpis', {
  17  |       activeOrders: 14, onlineDrivers: 8, pendingKyc: 3,
  18  |       openTickets: 5, dailyRevenue: 245000, deliveredToday: 42,
  19  |     })
  20  |   })
  21  | 
  22  |   test('saisie des identifiants puis TOTP → arrivée sur le tableau de bord', async ({ page }) => {
  23  |     await page.goto('/auth/login')
  24  | 
  25  |     // Step 1: credentials
  26  |     await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
  27  |     await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
  28  |     await page.getByRole('button', { name: /se connecter/i }).click()
  29  | 
  30  |     // Should advance to TOTP step
  31  |     await expect(page.getByText(/vérification 2fa/i)).toBeVisible()
  32  | 
  33  |     // Step 2: TOTP
  34  |     await page.getByPlaceholder('000000').fill('123456')
  35  |     await page.getByRole('button', { name: /valider/i }).click()
  36  | 
  37  |     // Wait for redirect
  38  |     await page.waitForURL('/')
  39  |     await expect(page.getByText(/tableau de bord/i).first()).toBeVisible()
  40  |   })
  41  | 
  42  |   test('le token n\'est pas écrit dans localStorage', async ({ page }) => {
  43  |     await page.goto('/auth/login')
  44  |     await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
  45  |     await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
  46  |     await page.getByRole('button', { name: /se connecter/i }).click()
  47  |     await page.getByPlaceholder('000000').fill('123456')
  48  |     await page.getByRole('button', { name: /valider/i }).click()
  49  |     await page.waitForURL('/')
  50  | 
  51  |     const token = await page.evaluate(() => {
  52  |       // Scan all localStorage keys for anything that looks like a JWT
  53  |       return Object.values(localStorage).some((v) => v.includes('eyJ'))
  54  |     })
  55  |     expect(token).toBe(false)
  56  |   })
  57  | 
  58  |   test('utilisateur non authentifié redirigé vers /auth/login', async ({ page }) => {
  59  |     await page.goto('/')
  60  |     await page.waitForURL('**/auth/login')
  61  |     await expect(page).toHaveURL(/auth\/login/)
  62  |   })
  63  | })
  64  | 
  65  | // ── ADM-02 ────────────────────────────────────────────────────────────────────
  66  | 
  67  | test.describe('ADM-02 — Identifiants invalides', () => {
  68  |   test('erreur 401 → message "Identifiants invalides" en français', async ({ page }) => {
  69  |     await mockRoute(page, 'POST', '/auth/login', { message: 'Invalid credentials' }, 401)
  70  |     await page.goto('/auth/login')
  71  | 
  72  |     await page.getByPlaceholder('admin@yobbul.sn').fill('inconnu@yobbul.sn')
  73  |     await page.getByPlaceholder('••••••••').fill('mauvais')
  74  |     await page.getByRole('button', { name: /se connecter/i }).click()
  75  | 
> 76  |     await expect(page.getByText(/une erreur est survenue|email ou mot de passe/i)).toBeVisible()
      |                                                                                    ^ Error: expect(locator).toBeVisible() failed
  77  |     // Must stay on login page
  78  |     await expect(page).toHaveURL(/auth\/login/)
  79  |   })
  80  | 
  81  |   test('erreur 429 → message sur le dépassement de tentatives', async ({ page }) => {
  82  |     await mockRoute(page, 'POST', '/auth/login', { message: 'Too many attempts' }, 429)
  83  |     await page.goto('/auth/login')
  84  | 
  85  |     await page.getByPlaceholder('admin@yobbul.sn').fill('inconnu@yobbul.sn')
  86  |     await page.getByPlaceholder('••••••••').fill('mauvais')
  87  |     await page.getByRole('button', { name: /se connecter/i }).click()
  88  | 
  89  |     await expect(page.getByText(/tentatives|veuillez réessayer/i)).toBeVisible()
  90  |   })
  91  | 
  92  |   test('TOTP invalide → message d\'erreur sans redirection', async ({ page }) => {
  93  |     await mockRoute(page, 'POST', '/auth/login', {
  94  |       accessToken: FIXTURES.accessToken,
  95  |       user: FIXTURES.adminUser,
  96  |       needsTotpSetup: false,
  97  |     })
  98  |     await mockRoute(page, 'POST', '/auth/totp/verify', { message: 'Invalid TOTP code' }, 401)
  99  | 
  100 |     await page.goto('/auth/login')
  101 |     await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
  102 |     await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
  103 |     await page.getByRole('button', { name: /se connecter/i }).click()
  104 | 
  105 |     await page.getByPlaceholder('000000').fill('000000')
  106 |     await expect(page.getByText(/une erreur est survenue|code invalide/i)).toBeVisible()
  107 |     await expect(page).toHaveURL(/auth\/login/)
  108 |   })
  109 | })
  110 | 
  111 | // ── ADM-03 ────────────────────────────────────────────────────────────────────
  112 | 
  113 | test.describe('ADM-03 — Configuration 2FA (première connexion)', () => {
  114 |   test('flux complet : QR → confirmation deux codes → téléchargement codes de récupération', async ({ page }) => {
  115 |     // Login returns needsTotpSetup: true
  116 |     await mockRoute(page, 'POST', '/auth/login', {
  117 |       accessToken: FIXTURES.accessToken,
  118 |       user: { ...FIXTURES.adminUser, twoFactorEnabled: false },
  119 |       needsTotpSetup: true,
  120 |     })
  121 |     await mockRoute(page, 'GET', '/auth/totp/setup', {
  122 |       secret: 'JBSWY3DPEHPK3PXP',
  123 |       otpauthUrl: 'otpauth://totp/Yobbul:amadou@yobbul.sn?secret=JBSWY3DPEHPK3PXP',
  124 |       qrDataUrl: 'data:image/png;base64,iVBOR',
  125 |     })
  126 |     await mockRoute(page, 'POST', '/auth/totp/confirm', {
  127 |       recoveryCodes: ['AAAA-BBBB', 'CCCC-DDDD', 'EEEE-FFFF', 'GGGG-HHHH',
  128 |                       'IIII-JJJJ', 'KKKK-LLLL', 'MMMM-NNNN', 'OOOO-PPPP'],
  129 |     })
  130 | 
  131 |     await page.goto('/auth/login')
  132 |     await page.getByPlaceholder('admin@yobbul.sn').fill(FIXTURES.adminUser.email)
  133 |     await page.getByPlaceholder('••••••••').fill('Sup3rSecret!')
  134 |     await page.getByRole('button', { name: /se connecter/i }).click()
  135 | 
  136 |     // Redirect to setup page
  137 |     await page.waitForURL('**/auth/setup')
  138 |     await expect(page.getByText(/scannez le qr code/i)).toBeVisible()
  139 | 
  140 |     // QR code should be rendered
  141 |     await expect(page.locator('img[src^="data:image"]')).toBeVisible()
  142 | 
  143 |     // Step: advance from QR to code1
  144 |     await page.getByRole('button', { name: /j'ai scanné le code/i }).click()
  145 |     // First code input auto-advances to code2 on 6 chars
  146 |     await page.getByPlaceholder('000000').nth(0).fill('123456')
  147 | 
  148 |     // Step: second code auto-submits on 6 chars
  149 |     await page.getByPlaceholder('000000').nth(0).fill('234567')
  150 | 
  151 |     // Recovery codes screen
  152 |     await expect(page.getByText(/2fa activée avec succès/i)).toBeVisible()
  153 |     await expect(page.getByText('AAAA-BBBB')).toBeVisible()
  154 | 
  155 |     // Download button must be present
  156 |     await expect(page.getByRole('button', { name: /télécharger les codes/i })).toBeVisible()
  157 |   })
  158 | })
  159 | 
```