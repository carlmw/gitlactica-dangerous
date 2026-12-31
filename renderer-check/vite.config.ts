import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react()],
  build: {
    // One renderer alone is over the default limit of 500 kB.
    chunkSizeWarningLimit: 1500,
  },
  preview: { port: 4180, strictPort: true },
});
