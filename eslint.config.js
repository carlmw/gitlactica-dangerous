import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["dist", "playwright-report", "test-results"]),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // The galaxy logic is pure, so it can't depend on rendering.
    files: ["src/galaxy/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(three|react|react-dom)(/|$)|^@react-three/",
              message: "src/galaxy must not use three.js or React.",
            },
            {
              regex: "(^|/)\\.\\./(src/)?(scene|hud)(/|$)",
              message: "src/galaxy must not use src/scene or src/hud.",
            },
          ],
        },
      ],
      // no-restricted-imports doesn't check these two forms.
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression, TSImportType",
          message: "Use a normal import in src/galaxy, so lint can check it.",
        },
      ],
    },
  },
);
