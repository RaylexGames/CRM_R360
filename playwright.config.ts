import { defineConfig, devices } from "@playwright/test";

const apiPort = process.env.API_PORT ?? "3001";
const apiUrl = `http://127.0.0.1:${apiPort}`;
const webUrl = "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "tests/e2e",
  use: {
    baseURL: webUrl,
    trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE },
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: "pnpm --filter @r360/api start",
      url: `${apiUrl}/api/v1/health`,
      env: { API_PORT: apiPort, API_HOST: "127.0.0.1", SWAGGER_ENABLED: "true" },
    },
    {
      command: "pnpm --filter @r360/web start --port 3000",
      url: webUrl,
      env: { API_BASE_URL: apiUrl },
    },
  ],
});
