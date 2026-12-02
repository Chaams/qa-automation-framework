import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 4173);
const external = process.env.BASE_URL;
const ui = /tests[\\/]e2e[\\/].*\.spec\.ts/;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }], ['junit', { outputFile: process.env.JUNIT_FILE ?? 'results/junit.xml' }]],
  use: {
    baseURL: external ?? `http://localhost:${port}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: external
    ? undefined
    : { command: 'node app/server.mjs', url: `http://localhost:${port}/health`, reuseExistingServer: !process.env.CI, env: { PORT: String(port) } },
  projects: [
    { name: 'api', testMatch: /tests[\\/](api|security)[\\/].*\.spec\.ts/ },
    { name: 'chromium', testMatch: ui, use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: ui, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: ui, use: { ...devices['Desktop Safari'] } },
    { name: 'kafka', testMatch: /tests[\\/]kafka[\\/].*\.spec\.ts/ },
  ],
});
