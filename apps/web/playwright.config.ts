import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5174',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      command: 'npm run dev --workspace=@simulated-banking/api',
      cwd: '../..',
      url: 'http://localhost:3002/api/health',
      env: {
        API_PORT: '3002',
        DATABASE_PATH: './data/e2e.sqlite',
        FRONTEND_ORIGIN: 'http://localhost:5174',
        NODE_ENV: 'test',
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'npm run dev --workspace=@simulated-banking/web -- --port 5174 --strictPort --bypass-lock',
      cwd: '../..',
      url: 'http://localhost:5174',
      env: {
        API_PORT: '3002',
        WEB_PORT: '5174',
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
})
