# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> ADM-01 — Connexion valide + TOTP >> le token n'est pas écrit dans localStorage
- Location: e2e/auth.spec.ts:42:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: false
Received: true
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic [ref=e3]:
    - complementary [ref=e4]:
      - generic [ref=e6]:
        - generic [ref=e8]: "Y"
        - generic [ref=e9]: YOBBUL
      - paragraph [ref=e10]: Navigation
      - navigation [ref=e11]:
        - link "Dashboard" [ref=e12] [cursor=pointer]:
          - /url: /
          - img [ref=e13]
          - generic [ref=e18]: Dashboard
        - link "Commandes" [ref=e19] [cursor=pointer]:
          - /url: /orders
          - img [ref=e20]
          - generic [ref=e24]: Commandes
        - link "Livreurs" [ref=e25] [cursor=pointer]:
          - /url: /drivers
          - img [ref=e26]
          - generic [ref=e31]: Livreurs
        - link "Clients" [ref=e32] [cursor=pointer]:
          - /url: /clients
          - img [ref=e33]
          - generic [ref=e38]: Clients
        - link "Support" [ref=e39] [cursor=pointer]:
          - /url: /support
          - img [ref=e40]
          - generic [ref=e42]: Support
        - link "Finances" [ref=e43] [cursor=pointer]:
          - /url: /finance
          - img [ref=e44]
          - generic [ref=e46]: Finances
        - link "Analytics" [ref=e47] [cursor=pointer]:
          - /url: /analytics
          - img [ref=e48]
          - generic [ref=e50]: Analytics
        - link "Notifications" [ref=e51] [cursor=pointer]:
          - /url: /notifications
          - img [ref=e52]
          - generic [ref=e55]: Notifications
        - link "Paramètres" [ref=e56] [cursor=pointer]:
          - /url: /settings
          - img [ref=e57]
          - generic [ref=e60]: Paramètres
      - paragraph [ref=e62]: Yobbul Admin v1.0
    - generic [ref=e63]:
      - banner [ref=e64]:
        - generic [ref=e65]: Dashboard
        - button "AD Amadou Diallo super_admin" [ref=e66] [cursor=pointer]:
          - generic [ref=e68]: AD
          - generic [ref=e69]:
            - paragraph [ref=e70]: Amadou Diallo
            - paragraph [ref=e71]: super_admin
      - main [ref=e72]:
        - generic [ref=e74]:
          - generic [ref=e75]:
            - heading "Dashboard" [level=1] [ref=e76]
            - paragraph [ref=e77]: Vue en temps réel — Dakar
          - generic [ref=e78]:
            - generic [ref=e81]:
              - generic [ref=e82]:
                - paragraph [ref=e83]: Commandes en cours
                - paragraph [ref=e84]: "47"
                - paragraph [ref=e85]: ▲ +12% vs hier
              - img [ref=e87]
            - generic [ref=e93]:
              - generic [ref=e94]:
                - paragraph [ref=e95]: Livreurs actifs
                - paragraph [ref=e96]: 38/52
                - paragraph [ref=e97]: ▲ 73% online
              - img [ref=e99]
            - generic [ref=e106]:
              - generic [ref=e107]:
                - paragraph [ref=e108]: Taux de complétion
                - paragraph [ref=e109]: 91%
                - paragraph [ref=e110]: ▼ -2% vs hier
              - img [ref=e112]
            - generic [ref=e117]:
              - generic [ref=e118]:
                - paragraph [ref=e119]: Temps moyen livraison
                - paragraph [ref=e120]: 34 min
                - paragraph [ref=e121]: ▼ +4 min
              - img [ref=e123]
            - generic [ref=e128]:
              - generic [ref=e129]:
                - paragraph [ref=e130]: CA du jour
                - paragraph [ref=e131]: 2.4M FCFA
                - paragraph [ref=e132]: ▲ +18%
              - img [ref=e134]
            - generic [ref=e138]:
              - generic [ref=e139]:
                - paragraph [ref=e140]: Incidents ouverts
                - paragraph [ref=e141]: "3"
                - paragraph [ref=e142]: ▲ -5 vs hier
              - img [ref=e144]
          - generic [ref=e146]:
            - generic [ref=e147]:
              - heading "Commandes 24h" [level=3] [ref=e149]
              - generic [ref=e151]:
                - text: Recharts LineChart —
                - code [ref=e152]: OrdersChart.tsx
            - generic [ref=e153]:
              - heading "CA 30 jours" [level=3] [ref=e155]
              - generic [ref=e157]:
                - text: Recharts BarChart —
                - code [ref=e158]: RevenueChart.tsx
          - generic [ref=e159]:
            - heading "Carte opérationnelle" [level=3] [ref=e161]
            - generic [ref=e163]:
              - text: Leaflet OpsMap —
              - code [ref=e164]: OpsMap.tsx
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
> 55  |     expect(token).toBe(false)
      |                   ^ Error: expect(received).toBe(expected) // Object.is equality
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
  76  |     await expect(page.getByText(/une erreur est survenue|email ou mot de passe/i)).toBeVisible()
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
```