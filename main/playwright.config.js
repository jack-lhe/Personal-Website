import { defineConfig } from "@playwright/test";

// The tests draw the scene on the graphics card. SOFTWARE_GL=1 draws it on the processor
// instead: that is many times slower, and the tests that time the film or compare pictures
// of the full scene then run out of time.
const software = Boolean(process.env.SOFTWARE_GL);
const card = process.platform === "win32" ? ["--use-angle=d3d11"] : [];

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 3,
  timeout: 60000,
  reporter: "list",
  outputDir: "test-results",
  use: {
    baseURL: "http://localhost:4173",
    viewport: { width: 1280, height: 720 },
    channel: software ? undefined : "chromium", // the full browser: the small headless one has no graphics card
    launchOptions: { args: software ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [...card, "--enable-gpu", "--ignore-gpu-blocklist"] },
  },
  webServer: {
    command: "npm run build && npx vite preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: false,
    timeout: 90000,
  },
});
