# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth.spec.ts >> ADM-03 — Configuration 2FA (première connexion) >> flux complet : QR → confirmation deux codes → téléchargement codes de récupération
- Location: e2e/auth.spec.ts:114:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.waitForURL: Test timeout of 30000ms exceeded.
=========================== logs ===========================
waiting for navigation to "**/auth/setup" until "load"
  navigated to "http://localhost:5173/auth/2fa"
============================================================
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic [ref=e4]:
    - img [ref=e6]
    - heading "Vérification 2FA" [level=2] [ref=e9]
    - paragraph [ref=e10]: Entrez le code à 6 chiffres de votre application TOTP
    - textbox "000000" [ref=e11]
    - button "Valider" [disabled]
  - region "Notifications alt+T"
```

# Test source

```ts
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
> 137 |     await page.waitForURL('**/auth/setup')
      |                ^ Error: page.waitForURL: Test timeout of 30000ms exceeded.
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