# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: drivers.spec.ts >> ADM-06 — Livreurs >> profil livreur : onglet Informations affiche les données de base
- Location: e2e/drivers.spec.ts:65:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Ibrahima Ba')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for getByText('Ibrahima Ba')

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
          - textbox "admin@yobbul.sn" [ref=e15]
        - generic [ref=e16]:
          - generic [ref=e17]: Mot de passe
          - textbox "••••••••" [ref=e18]
        - button "Se connecter" [ref=e19] [cursor=pointer]
  - region "Notifications alt+T"
```

# Test source

```ts
  1   | /**
  2   |  * ADM-06  Liste livreurs : filtres (statut / niveau / véhicule / note min),
  3   |  *         profil livreur 4 onglets, suspension avec durée + justification
  4   |  */
  5   | 
  6   | import { test, expect } from '@playwright/test'
  7   | import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'
  8   | 
  9   | const driverList = {
  10  |   data: [FIXTURES.driver],
  11  |   total: 1,
  12  | }
  13  | 
  14  | const driverPerf = {
  15  |   stats: { rating: 4.7, onTimeRate: 92, acceptanceRate: 94, completionRate: 97, fraudScore: 5 },
  16  |   deliveryHistory: [],
  17  |   totalRatings: 120,
  18  | }
  19  | 
  20  | const driverMissions = { data: [], total: 0, monthlyTotal: 28 }
  21  | 
  22  | test.describe('ADM-06 — Livreurs', () => {
  23  |   test.beforeEach(async ({ page }) => {
  24  |     await injectAuthState(page)
  25  |     await mockRoute(page, 'GET', '/drivers', driverList)
  26  |     await mockRoute(page, 'GET', `/drivers/${FIXTURES.driver.id}`, FIXTURES.driver)
  27  |     await mockRoute(page, 'GET', `/drivers/${FIXTURES.driver.id}/performance`, driverPerf)
  28  |     await mockRoute(page, 'GET', `/drivers/${FIXTURES.driver.id}/missions`, driverMissions)
  29  |     await mockRoute(page, 'PATCH', `/drivers/${FIXTURES.driver.id}/status`, {
  30  |       ...FIXTURES.driver, status: 'suspended',
  31  |     })
  32  |   })
  33  | 
  34  |   test('liste : affiche nom, note, statut, niveau et type de véhicule', async ({ page }) => {
  35  |     await page.goto('/drivers')
  36  | 
  37  |     await expect(page.getByText('Ibrahima Ba')).toBeVisible()
  38  |     await expect(page.getByText(/4[.,]7/)).toBeVisible()
  39  |     await expect(page.getByText(/actif|active/i)).toBeVisible()
  40  |     await expect(page.getByText(/silver/i)).toBeVisible()
  41  |   })
  42  | 
  43  |   test('filtre par statut "active" → requête avec ?status=active', async ({ page }) => {
  44  |     let capturedUrl = ''
  45  |     await page.route('**/api/v1/admin/drivers**', (route) => {
  46  |       capturedUrl = route.request().url()
  47  |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(driverList) })
  48  |     })
  49  | 
  50  |     await page.goto('/drivers')
  51  |     const statusSelect = page.getByRole('combobox').first()
  52  |     await statusSelect.selectOption('active')
  53  | 
  54  |     await expect(() => expect(capturedUrl).toContain('status=active')).toPass()
  55  |   })
  56  | 
  57  |   test('lien vers la file KYC visible depuis la liste', async ({ page }) => {
  58  |     await mockRoute(page, 'GET', '/drivers/kyc', { data: [], total: 0 })
  59  |     await page.goto('/drivers')
  60  | 
  61  |     await page.getByRole('button', { name: /file kyc/i }).click()
  62  |     await expect(page).toHaveURL(/drivers\/kyc/)
  63  |   })
  64  | 
  65  |   test('profil livreur : onglet Informations affiche les données de base', async ({ page }) => {
  66  |     await page.goto(`/drivers/${FIXTURES.driver.id}`)
  67  | 
> 68  |     await expect(page.getByText('Ibrahima Ba')).toBeVisible()
      |                                                 ^ Error: expect(locator).toBeVisible() failed
  69  |     await expect(page.getByText('+221771234567')).toBeVisible()
  70  |     await expect(page.getByText('DK-1234-A')).toBeVisible()
  71  |   })
  72  | 
  73  |   test('profil livreur : onglet Performance affiche le RadarChart + stats', async ({ page }) => {
  74  |     await page.goto(`/drivers/${FIXTURES.driver.id}`)
  75  | 
  76  |     await page.getByRole('button', { name: /^performance$/i }).click()
  77  | 
  78  |     await expect(page.getByText(/4[.,]7/)).toBeVisible()
  79  |     await expect(page.getByText(/94\s*%|taux.*acceptation/i)).toBeVisible()
  80  |     // Recharts RadarChart renders an SVG
  81  |     await expect(page.locator('svg')).toBeVisible()
  82  |   })
  83  | 
  84  |   test('profil livreur : onglet Gains affiche le total mensuel', async ({ page }) => {
  85  |     await page.goto(`/drivers/${FIXTURES.driver.id}`)
  86  | 
  87  |     await page.getByRole('button', { name: /^gains$/i }).click()
  88  |     await expect(page.getByText(/28|missions.*mois/i)).toBeVisible()
  89  |   })
  90  | 
  91  |   test('suspension : sélection durée + justification → appel PATCH /status', async ({ page }) => {
  92  |     let patchBody: Record<string, unknown> = {}
  93  |     await page.route(`**/api/v1/admin/drivers/${FIXTURES.driver.id}/status`, (route) => {
  94  |       route.request().postDataJSON().then((b: Record<string, unknown>) => { patchBody = b })
  95  |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...FIXTURES.driver, status: 'suspended' }) })
  96  |     })
  97  | 
  98  |     await page.goto(`/drivers/${FIXTURES.driver.id}`)
  99  | 
  100 |     // Open suspend dialog
  101 |     await page.getByRole('button', { name: /^suspendre$/i }).click()
  102 |     await expect(page.getByText(/durée/i)).toBeVisible()
  103 | 
  104 |     // Choose 7 days
  105 |     await page.getByText(/7 jours/i).click()
  106 |     await page.getByPlaceholder(/décrivez la raison/i).fill('Comportement inapproprié signalé par 3 clients.')
  107 |     await page.getByRole('button', { name: /confirmer|suspendre/i }).click()
  108 | 
  109 |     await expect(() => {
  110 |       expect(patchBody.status).toBe('suspended')
  111 |     }).toPass()
  112 |     await expect(page.getByText(/suspendu/i)).toBeVisible()
  113 |   })
  114 | })
  115 | 
```