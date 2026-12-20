import { defineConfig, devices } from '@playwright/test';

import {
  API_ENVIRONMENT,
  API_HEALTH_URL,
  API_URL,
  API_PACKAGE_DIR,
  BROWSER_SERVER_WS_ENDPOINT,
  OPERATOR_STORAGE_STATE_PATH,
  WEB_PACKAGE_DIR,
  WEB_URL,
} from './src/constants/environment';

const IS_CI = Boolean(process.env.CI);
const LOCAL_WORKER_COUNT = 4;
const CI_WORKER_COUNT = 2;
const SERVER_START_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 45_000;
const EXPECT_TIMEOUT_MS = 10_000;
const DESKTOP_VIEWPORT = { width: 1440, height: 900 };
const MOBILE_ONLY_SPEC_PATTERN = /mobile-drawer\.spec\.ts/;
const MOBILE_SPEC_PATTERN = /(?:mobile-drawer|visual)\.spec\.ts/;
const SETUP_PATTERN = /auth\.setup\.ts/;

export default defineConfig({
  testDir: './src',
  outputDir: './test-results',
  snapshotPathTemplate: './baselines/{arg}--{projectName}{ext}',
  globalSetup: './src/setup/global-setup.ts',
  fullyParallel: true,
  forbidOnly: IS_CI,
  retries: 0,
  workers: IS_CI ? CI_WORKER_COUNT : LOCAL_WORKER_COUNT,
  timeout: TEST_TIMEOUT_MS,
  reporter: IS_CI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  expect: {
    timeout: EXPECT_TIMEOUT_MS,
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.01,
    },
  },
  use: {
    baseURL: WEB_URL,
    connectOptions: {
      wsEndpoint: BROWSER_SERVER_WS_ENDPOINT,
      exposeNetwork: '<loopback>',
    },
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: SETUP_PATTERN,
    },
    {
      name: 'desktop',
      testMatch: /\.spec\.ts/,
      testIgnore: MOBILE_ONLY_SPEC_PATTERN,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: DESKTOP_VIEWPORT,
        storageState: OPERATOR_STORAGE_STATE_PATH,
      },
    },
    {
      name: 'mobile',
      testMatch: MOBILE_SPEC_PATTERN,
      dependencies: ['setup'],
      use: {
        ...devices['Pixel 7'],
        storageState: OPERATOR_STORAGE_STATE_PATH,
      },
    },
  ],
  webServer: [
    {
      name: 'api',
      command: 'node dist/main.js',
      cwd: API_PACKAGE_DIR,
      env: API_ENVIRONMENT,
      url: API_HEALTH_URL,
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'web',
      command: 'pnpm exec next start --port 3000',
      cwd: WEB_PACKAGE_DIR,
      env: { NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', API_URL },
      url: `${WEB_URL}/sign-in`,
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
