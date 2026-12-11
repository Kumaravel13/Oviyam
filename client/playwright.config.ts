import { defineConfig } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:5173";
const apiURL = process.env.E2E_API_URL ?? "http://127.0.0.1:4000/api/health";

// One entry per server so Playwright waits for the API on :4000 as well as Vite
// on :5173; waiting for the web app alone let data-driven tests start early.
function devServer(command: string, url: string) {
  return { command, cwd: "..", url, reuseExistingServer: true, timeout: 90_000 };
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL,
    // Uses the Chrome installed on the machine instead of downloading a browser.
    channel: process.env.E2E_CHANNEL ?? "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [devServer("npm run dev:server", apiURL), devServer("npm run dev:client", baseURL)],
});
