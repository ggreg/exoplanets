import { defineConfig } from "@playwright/test";

// By default the tests build the static export and serve it, i.e. exactly what is deployed.
// Set E2E_BASE_URL to test an already-running server instead.
const external = process.env.E2E_BASE_URL;
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: external ?? "http://localhost:3211", viewport: { width: 1360, height: 900 }, acceptDownloads: true },
  webServer: external ? undefined : { command: "npm run build && python3 -m http.server 3211 -d out 2>/dev/null", url: "http://localhost:3211/", timeout: 300_000, reuseExistingServer: true },
});
