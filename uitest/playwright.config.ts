import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.UITEST_PORT ?? 18095)
const baseURL = `http://127.0.0.1:${port}`
const web = process.env.UITEST_WEB ?? '../desktop/frontend/dist'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: [['list']],
  use: {
    baseURL,
    timezoneId: 'Asia/Qyzylorda',
    locale: 'ru-RU',
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: process.env.UITEST_CHROMIUM ? { executablePath: process.env.UITEST_CHROMIUM } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: `go run ./cmd/uitest-server -addr 127.0.0.1:${port} -web "${web}"`,
    cwd: '../backend',
    url: `${baseURL}/healthz`,
    reuseExistingServer: true,
    timeout: 240_000,
  },
})
