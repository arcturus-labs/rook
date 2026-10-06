import { defineConfig } from '@playwright/test';
if (!process.env.ROOK_HOME || !process.env.ROOK_PORT || process.env.ROOK_PORT === '7665') throw new Error('Run through scripts/qa.sh with an isolated home and port');
export default defineConfig({
  testDir: './tests', fullyParallel: false, workers: 1, timeout: 45000,
  use: { baseURL: `http://127.0.0.1:${process.env.ROOK_PORT}`, browserName: 'chromium', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
});
