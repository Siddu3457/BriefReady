import { defineConfig } from '@playwright/test'

// End-to-end tests for the main journeys and the "a judge will try to break it" cases.
// Run: npx playwright install chromium (once), then npm run e2e.
// Two local servers: one in guest mode (no accounts), one pointed at a fake Supabase address that the tests answer
// themselves, so saving, My briefs and Clients can be tested with a failing database. Nothing touches a real server.
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  timeout: 30_000,
  retries: 0,
  use: { trace: 'off', viewport: { width: 1280, height: 900 } },
  webServer: [
    { command: 'npx vite --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI, env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' } },
    { command: 'npx vite --port 4174 --strictPort', port: 4174, reuseExistingServer: !process.env.CI, env: { VITE_SUPABASE_URL: 'http://fake.supabase.test', VITE_SUPABASE_ANON_KEY: 'test-anon-key' } },
  ],
})
