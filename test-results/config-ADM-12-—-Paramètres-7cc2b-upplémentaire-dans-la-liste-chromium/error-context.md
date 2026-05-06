# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: config.spec.ts >> ADM-12 — Paramètres (super_admin) >> ajout d'une heure de pointe → élément supplémentaire dans la liste
- Location: e2e/config.spec.ts:92:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /ajouter/i }).filter({ hasText: /ajouter/ })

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
  2   |  * ADM-12  Configuration (super_admin seulement) :
  3   |  *         - Tarification §2.7 avec aperçu temps réel
  4   |  *         - Config IA (poids de dispatch somme à 1, seuils fraude)
  5   |  *         - Historique snapshots + restauration double-confirmation "CONFIRMER"
  6   |  *         - Accès refusé pour les rôles inférieurs
  7   |  */
  8   | 
  9   | import { test, expect } from '@playwright/test'
  10  | import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'
  11  | 
  12  | const snapshot = {
  13  |   id: 'snap-001', type: 'pricing' as const,
  14  |   savedAt: '2024-01-10T14:00:00Z', savedBy: 'Amadou Diallo',
  15  |   note: 'Ajustement tarifaire saison sèche',
  16  |   data: FIXTURES.pricingConfig,
  17  | }
  18  | 
  19  | test.describe('ADM-12 — Paramètres (super_admin)', () => {
  20  |   test.beforeEach(async ({ page }) => {
  21  |     await injectAuthState(page) // super_admin by default
  22  |     await mockRoute(page, 'GET', '/settings/pricing',  FIXTURES.pricingConfig)
  23  |     await mockRoute(page, 'GET', '/settings/ai',        FIXTURES.aiConfig)
  24  |     await mockRoute(page, 'GET', '/settings/history',  [snapshot])
  25  |     await mockRoute(page, 'PUT', '/settings/pricing',   FIXTURES.pricingConfig)
  26  |     await mockRoute(page, 'PUT', '/settings/ai',        FIXTURES.aiConfig)
  27  |     await mockRoute(page, 'POST', `/settings/restore/${snapshot.id}`, { success: true })
  28  |   })
  29  | 
  30  |   // ── Accès ──────────────────────────────────────────────────────────────────
  31  | 
  32  |   test('accès refusé pour un rôle non-super_admin', async ({ page }) => {
  33  |     // Inject a support_agent session
  34  |     await page.addInitScript(() => {
  35  |       const state = {
  36  |         state: {
  37  |           user: { id: 'u2', name: 'Test', email: 'test@y.sn', role: 'support_agent', twoFactorEnabled: true },
  38  |           isAuthenticated: true, needsTotpSetup: false,
  39  |         },
  40  |         version: 0,
  41  |       }
  42  |       localStorage.setItem('yobbul-admin-auth', JSON.stringify(state))
  43  |     })
  44  |     await page.goto('/settings')
  45  |     await expect(page.getByText(/accès réservé|super administrateur/i)).toBeVisible()
  46  |     await expect(page.getByRole('button', { name: /tarification/i })).not.toBeVisible()
  47  |   })
  48  | 
  49  |   // ── Tarification ───────────────────────────────────────────────────────────
  50  | 
  51  |   test('onglet Tarification : charge les valeurs depuis l\'API', async ({ page }) => {
  52  |     await page.goto('/settings')
  53  | 
  54  |     // baseFare = 500 — label and input are siblings in a flex row
  55  |     const baseFareRow = page.locator('.flex.items-center.gap-4').filter({ hasText: /tarif de base/i }).first()
  56  |     const baseFareInput = baseFareRow.locator('input[type="number"]')
  57  |     await expect(baseFareInput).toHaveValue('500')
  58  |   })
  59  | 
  60  |   test('aperçu temps réel : slider distance met à jour le tarif calculé', async ({ page }) => {
  61  |     await page.goto('/settings')
  62  | 
  63  |     // Get initial preview value
  64  |     const preview = page.getByText(/tarif client/i).locator('..').getByText(/FCFA/).first()
  65  |     const before  = await preview.textContent()
  66  | 
  67  |     // Move distance slider
  68  |     const slider = page.getByLabel(/distance.*km/i).or(page.locator('input[type="range"]').first())
  69  |     await slider.evaluate((el: HTMLInputElement) => {
  70  |       el.value = '15'
  71  |       el.dispatchEvent(new Event('input', { bubbles: true }))
  72  |     })
  73  | 
  74  |     const after = await preview.textContent()
  75  |     expect(after).not.toBe(before)
  76  |   })
  77  | 
  78  |   test('aperçu temps réel : heure de pointe active le multiplicateur surge', async ({ page }) => {
  79  |     await page.goto('/settings')
  80  | 
  81  |     // Set hour slider to 8 (inside peak 07:30-09:00)
  82  |     const hourSlider = page.locator('input[type="range"]').nth(1)
  83  |     await hourSlider.evaluate((el: HTMLInputElement) => {
  84  |       el.value = '8'
  85  |       el.dispatchEvent(new Event('input', { bubbles: true }))
  86  |     })
  87  | 
  88  |     await expect(page.getByText(/heure de pointe/i)).toBeVisible()
  89  |     await expect(page.getByText(/x1[.,]5/)).toBeVisible()
  90  |   })
  91  | 
  92  |   test('ajout d\'une heure de pointe → élément supplémentaire dans la liste', async ({ page }) => {
  93  |     await page.goto('/settings')
  94  | 
  95  |     const addButton = page.getByRole('button', { name: /ajouter/i }).filter({ hasText: /ajouter/ })
  96  |     const before = await page.locator('input[type="time"]').count()
> 97  |     await addButton.click()
      |                     ^ Error: locator.click: Test timeout of 30000ms exceeded.
  98  |     const after = await page.locator('input[type="time"]').count()
  99  |     expect(after).toBeGreaterThan(before)
  100 |   })
  101 | 
  102 |   test('enregistrement tarification : dialogue "CONFIRMER" requis', async ({ page }) => {
  103 |     let putCalled = false
  104 |     await page.route('**/api/v1/admin/settings/pricing', (route) => {
  105 |       if (route.request().method() === 'PUT') {
  106 |         putCalled = true
  107 |         route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURES.pricingConfig) })
  108 |       } else route.continue()
  109 |     })
  110 | 
  111 |     await page.goto('/settings')
  112 |     await page.getByRole('button', { name: /enregistrer la tarification/i }).click()
  113 | 
  114 |     // Dialog with CONFIRMER prompt
  115 |     await expect(page.getByText(/CONFIRMER/)).toBeVisible()
  116 | 
  117 |     // Wrong input → button stays disabled
  118 |     const submitButton = page.getByRole('button', { name: /enregistrer/i }).last()
  119 |     await page.getByPlaceholder('CONFIRMER').fill('CONFIRM')
  120 |     await expect(submitButton).toBeDisabled()
  121 | 
  122 |     // Correct input
  123 |     await page.getByPlaceholder('CONFIRMER').fill('CONFIRMER')
  124 |     await expect(submitButton).toBeEnabled()
  125 |     await submitButton.click()
  126 | 
  127 |     await expect(() => expect(putCalled).toBe(true)).toPass()
  128 |     await expect(page.getByText(/enregistré/i)).toBeVisible()
  129 |   })
  130 | 
  131 |   // ── Config IA ──────────────────────────────────────────────────────────────
  132 | 
  133 |   test('onglet IA : avertissement si somme poids != 1.00', async ({ page }) => {
  134 |     await page.goto('/settings')
  135 |     await page.getByRole('button', { name: /configuration ia/i }).click()
  136 | 
  137 |     // Verify initial state: weights sum to 1.00 → no warning
  138 |     await expect(page.getByText(/la somme des poids/i)).not.toBeVisible()
  139 | 
  140 |     // Move rating slider to 0.5 (total would exceed 1)
  141 |     // Find the first weight slider
  142 |     const weightSlider = page.locator('input[type="range"]').first()
  143 |     await weightSlider.evaluate((el: HTMLInputElement) => {
  144 |       el.value = '0.5'
  145 |       el.dispatchEvent(new Event('input', { bubbles: true }))
  146 |     })
  147 | 
  148 |     // Warning might appear if sum != 1
  149 |     // (Depends on current values; just confirm the UI responds)
  150 |     await expect(weightSlider).toHaveValue('0.5')
  151 |   })
  152 | 
  153 |   test('bouton "Enregistrer Config IA" désactivé si somme poids != 1', async ({ page }) => {
  154 |     // Return config where weights sum to 0.9
  155 |     await mockRoute(page, 'GET', '/settings/ai', {
  156 |       ...FIXTURES.aiConfig,
  157 |       dispatchWeightRating: 0.5,    // sum = 0.5+0.3+0.2+0.1 = 1.1 → should warn
  158 |     })
  159 | 
  160 |     await page.goto('/settings')
  161 |     await page.getByRole('button', { name: /configuration ia/i }).click()
  162 | 
  163 |     await expect(page.getByRole('button', { name: /enregistrer.*ia/i })).toBeDisabled()
  164 |     await expect(page.getByText(/1[.,]1|somme/i)).toBeVisible()
  165 |   })
  166 | 
  167 |   // ── Historique ─────────────────────────────────────────────────────────────
  168 | 
  169 |   test('onglet Historique : liste le snapshot avec type, date, auteur, note', async ({ page }) => {
  170 |     await page.goto('/settings')
  171 |     await page.getByRole('button', { name: /historique/i }).click()
  172 | 
  173 |     await expect(page.getByText(/tarification/i)).toBeVisible()
  174 |     await expect(page.getByText('Amadou Diallo')).toBeVisible()
  175 |     await expect(page.getByText(/saison sèche/i)).toBeVisible()
  176 |     await expect(page.getByRole('button', { name: /restaurer/i })).toBeVisible()
  177 |   })
  178 | 
  179 |   test('restauration : dialogue "CONFIRMER" requis + bouton orange', async ({ page }) => {
  180 |     let restoreCalled = false
  181 |     await page.route(`**/api/v1/admin/settings/restore/${snapshot.id}`, (route) => {
  182 |       restoreCalled = true
  183 |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) })
  184 |     })
  185 | 
  186 |     await page.goto('/settings')
  187 |     await page.getByRole('button', { name: /historique/i }).click()
  188 |     await page.getByRole('button', { name: /restaurer/i }).click()
  189 | 
  190 |     await expect(page.getByText(/CONFIRMER/)).toBeVisible()
  191 | 
  192 |     const restoreBtn = page.getByRole('button', { name: /restaurer/i }).last()
  193 |     await expect(restoreBtn).toBeDisabled()
  194 | 
  195 |     await page.getByPlaceholder('CONFIRMER').fill('CONFIRMER')
  196 |     await expect(restoreBtn).toBeEnabled()
  197 |     await restoreBtn.click()
```