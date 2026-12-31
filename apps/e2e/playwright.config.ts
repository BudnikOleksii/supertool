import { defineConfig, devices } from '@playwright/test';

import {
  API_ENVIRONMENT,
  API_HEALTH_URL,
  API_PACKAGE_DIR,
  BROWSER_TIME_ZONE,
  BROWSER_SERVER_WS_ENDPOINT,
  HEALTH_AND_FOOD_PACKAGE_DIR,
  HEALTH_AND_FOOD_PORT,
  HEALTH_AND_FOOD_URL,
  OPERATOR_STORAGE_STATE_PATH,
  WEB_ENVIRONMENT,
  WEB_PACKAGE_DIR,
  WEB_PORT,
  WEB_URL,
} from './src/constants/environment';
import { DESKTOP_VIEWPORT } from './src/constants/viewport';

const IS_CI = Boolean(process.env.CI);
const WORKER_COUNT = 4;
const SERVER_START_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 45_000;
const EXPECT_TIMEOUT_MS = 10_000;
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
  workers: WORKER_COUNT,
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
    timezoneId: BROWSER_TIME_ZONE,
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
      command: `pnpm exec next start --port ${WEB_PORT}`,
      cwd: WEB_PACKAGE_DIR,
      env: WEB_ENVIRONMENT,
      url: `${WEB_URL}/sign-in`,
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      name: 'health-and-food',
      command: `pnpm exec next start --port ${HEALTH_AND_FOOD_PORT}`,
      cwd: HEALTH_AND_FOOD_PACKAGE_DIR,
      env: WEB_ENVIRONMENT,
      url: `${HEALTH_AND_FOOD_URL}/sign-in`,
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
