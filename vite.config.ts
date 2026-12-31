import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    include: ["{src,renderer-check}/**/*.test.{ts,tsx}", "eslint.config.test.ts"],
  },
});
