# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: kyc.spec.ts >> ADM-07 — File KYC >> les dossiers dépassant le SLA (>24 h) apparaissent en premier avec bordure rouge
- Location: e2e/kyc.spec.ts:34:3

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('.space-y-2 > div').first()
Expected substring: "Mamadou Fall"
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" with timeout 5000ms
  - waiting for locator('.space-y-2 > div').first()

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
  2   |  * ADM-07  File KYC : tri SLA (dépassés en premier), score IA, approbation,
  3   |  *         rejet avec raison + confirmation, dossier déjà traité en lecture seule
  4   |  */
  5   | 
  6   | import { test, expect } from '@playwright/test'
  7   | import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'
  8   | 
  9   | const pendingEntry  = FIXTURES.kycEntry
  10  | const approvedEntry = { ...FIXTURES.kycEntry, id: 'kyc-002', status: 'approved', driverName: 'Aliou Cissé' }
  11  | const overdueEntry  = {
  12  |   ...FIXTURES.kycEntry, id: 'kyc-003', driverName: 'Mamadou Fall',
  13  |   submittedAt: new Date(Date.now() - 30 * 3600 * 1000).toISOString(), // 30h ago → overdue
  14  | }
  15  | 
  16  | test.describe('ADM-07 — File KYC', () => {
  17  |   test.beforeEach(async ({ page }) => {
  18  |     await injectAuthState(page)
  19  |     await mockRoute(page, 'GET', '/drivers/kyc', {
  20  |       data: [overdueEntry, pendingEntry, approvedEntry],
  21  |       total: 3,
  22  |     })
  23  |     await mockRoute(page, 'GET', `/drivers/kyc/${pendingEntry.id}`,  pendingEntry)
  24  |     await mockRoute(page, 'GET', `/drivers/kyc/${overdueEntry.id}`,  overdueEntry)
  25  |     await mockRoute(page, 'GET', `/drivers/kyc/${approvedEntry.id}`, approvedEntry)
  26  |     await mockRoute(page, 'PATCH', `/drivers/kyc/${pendingEntry.id}/approve`, {
  27  |       ...pendingEntry, status: 'approved',
  28  |     })
  29  |     await mockRoute(page, 'PATCH', `/drivers/kyc/${pendingEntry.id}/reject`, {
  30  |       ...pendingEntry, status: 'rejected',
  31  |     })
  32  |   })
  33  | 
  34  |   test('les dossiers dépassant le SLA (>24 h) apparaissent en premier avec bordure rouge', async ({ page }) => {
  35  |     await page.goto('/drivers/kyc')
  36  | 
  37  |     // KYC entries are rendered as cards (divs), not table rows
  38  |     const cards = page.locator('.space-y-2 > div')
  39  |     const firstCard = cards.first()
> 40  |     await expect(firstCard).toContainText('Mamadou Fall')
      |                             ^ Error: expect(locator).toContainText(expected) failed
  41  | 
  42  |     // Overdue card has a red visual indicator (border-red-200)
  43  |     await expect(firstCard.locator('[class*="red"]')).toBeVisible()
  44  |   })
  45  | 
  46  |   test('badge score IA coloré affiché dans chaque ligne', async ({ page }) => {
  47  |     await page.goto('/drivers/kyc')
  48  |     // aiScore = 82 → should render with a colored badge
  49  |     await expect(page.getByText(/82/)).toBeVisible()
  50  |   })
  51  | 
  52  |   test('approbation : modal → images docs → multi-step confirm → PATCH approve', async ({ page }) => {
  53  |     let approveCalled = false
  54  |     await page.route(`**/api/v1/admin/drivers/kyc/${pendingEntry.id}/approve`, (route) => {
  55  |       approveCalled = true
  56  |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...pendingEntry, status: 'approved' }) })
  57  |     })
  58  | 
  59  |     await page.goto('/drivers/kyc')
  60  |     // The "Examiner" button opens the review modal for a pending entry
  61  |     await page.getByRole('button', { name: /examiner/i }).first().click()
  62  | 
  63  |     // Review modal opens
  64  |     await expect(page.getByText(/moussa dieng/i)).toBeVisible()
  65  | 
  66  |     // OCR data present
  67  |     await expect(page.getByText(/SN-123456/i)).toBeVisible()
  68  | 
  69  |     // Click through the multi-step: review → confirm approve
  70  |     await page.getByRole('button', { name: /^approuver$/i }).click()
  71  | 
  72  |     // Confirm step
  73  |     await page.getByRole('button', { name: /approuver définitivement/i }).click()
  74  | 
  75  |     await expect(() => expect(approveCalled).toBe(true)).toPass()
  76  |     await expect(page.getByText(/approuvé|approbation/i)).toBeVisible()
  77  |   })
  78  | 
  79  |   test('rejet : saisie raison obligatoire → PATCH reject', async ({ page }) => {
  80  |     let rejectBody: Record<string, unknown> = {}
  81  |     await page.route(`**/api/v1/admin/drivers/kyc/${pendingEntry.id}/reject`, (route) => {
  82  |       rejectBody = route.request().postDataJSON() as Record<string, unknown>
  83  |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...pendingEntry, status: 'rejected' }) })
  84  |     })
  85  | 
  86  |     await page.goto('/drivers/kyc')
  87  |     // Open the review modal via the "Examiner" button
  88  |     await page.getByRole('button', { name: /examiner/i }).first().click()
  89  | 
  90  |     await page.getByRole('button', { name: /^rejeter$/i }).click()
  91  | 
  92  |     // Select a reject reason from the dropdown
  93  |     await page.getByRole('combobox').selectOption('document_blurry')
  94  |     await page.getByRole('button', { name: /confirmer le rejet/i }).click()
  95  | 
  96  |     await expect(() => expect(rejectBody.reason).toBeTruthy()).toPass()
  97  |   })
  98  | 
  99  |   test('dossier déjà approuvé s\'ouvre en lecture seule (boutons désactivés)', async ({ page }) => {
  100 |     await page.goto('/drivers/kyc')
  101 |     // Open the approved entry via "Voir le dossier" button
  102 |     await page.getByRole('button', { name: /voir le dossier/i }).click()
  103 | 
  104 |     // Modal is read-only: action buttons are not shown, footer shows status
  105 |     await expect(page.getByText(/dossier a déjà été traité/i)).toBeVisible()
  106 |     await expect(page.getByRole('button', { name: /^approuver$/i })).not.toBeVisible()
  107 |     await expect(page.getByRole('button', { name: /^rejeter$/i })).not.toBeVisible()
  108 |   })
  109 | })
  110 | 
```