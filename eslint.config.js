import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores([".claude", "**/dist", "playwright-report", "test-results"]),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    files: ["{src,renderer-check}/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
  },
  {
    // The data and the galaxy logic are pure, so they can't depend on rendering.
    files: ["src/{galaxy,history}/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(three|react|react-dom)(/|$)|^@react-three/",
              message: "src/galaxy and src/history must not use three.js or React.",
            },
            {
              regex: "(^|/)\\.\\./(src/)?(scene|hud)(/|$)",
              message: "src/galaxy and src/history must not use src/scene or src/hud.",
            },
          ],
        },
      ],
      // no-restricted-imports doesn't check these two forms.
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression, TSImportType",
          message: "Use a normal import here, so lint can check it.",
        },
      ],
    },
  },
  {
    files: ["**/*.test.{ts,tsx}"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
);
