import { defineConfig, devices } from "@playwright/test";
import path from "path";

const EVIDENCE_ROOT =
  process.env.QA_EVIDENCE_DIR ||
  "/Users/admin/.gemini/antigravity/brain/cef6b0bc-27b4-41c3-a955-e86911a9c9bf/scratch/qa-evidence-2026-12-08";

export default defineConfig({
  testDir: "./e2e",
  testMatch: /(user-stories-full-evidence|directives-collab-evidence)\.spec\.ts/,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  outputDir: path.join(EVIDENCE_ROOT, "raw-results"),
  reporter: [
    ["list"],
    ["json", { outputFile: path.join(EVIDENCE_ROOT, "logs", "playwright-results.json") }],
    ["html", { open: "never", outputFolder: path.join(EVIDENCE_ROOT, "html-report") }],
  ],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3001",
    viewport: { width: 1440, height: 900 },
    video: { mode: "on", size: { width: 1280, height: 720 } },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "vi-VN",
  },
});
