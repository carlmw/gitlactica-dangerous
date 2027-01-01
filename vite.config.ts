import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { credits } from "./credits/plugin.ts";

export default defineConfig({
  plugins: [react(), credits()],
  test: {
    include: ["src/**/*.test.{ts,tsx}", "credits/**/*.test.ts", "eslint.config.test.ts"],
  },
});
