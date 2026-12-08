import { defineConfig } from '@playwright/test';

const python = process.platform === 'win32' ? '../.venv/Scripts/python.exe' : '../.venv/bin/python';

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:5173', viewport: { width: 1440, height: 1000 }, trace: 'retain-on-failure' },
  webServer: [
    { command: `${python} ../manage.py runserver 127.0.0.1:8000 --noreload`, url: 'http://127.0.0.1:8000/api/auth/session/', reuseExistingServer: true },
    { command: 'npm run dev', url: 'http://127.0.0.1:5173', reuseExistingServer: true },
  ],
});
