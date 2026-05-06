import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir:       './e2e',
  fullyParallel: false,
  retries:       process.env.CI ? 2 : 0,
  workers:       1,
  reporter: [
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['list'],
  ],
  use: {
    baseURL:    'http://localhost:5173',
    trace:      'on-first-retry',
    screenshot: 'only-on-failure',
    video:      'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command:             'npm run dev',
    url:                 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    timeout:             60_000,
  },
})
