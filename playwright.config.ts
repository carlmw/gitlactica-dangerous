import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4173";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: url,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Allows WebGL in software on machines with no GPU, such as CI.
        launchOptions: { args: ["--enable-unsafe-swiftshader"] },
      },
    },
  ],
  // Tests the production build.
  webServer: {
    command: "pnpm build && pnpm exec vite preview --port 4173 --strictPort",
    url,
  },
});
