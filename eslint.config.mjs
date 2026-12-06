import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["**/dist/", "coverage/", "playwright-report/", "test-results/", ".local/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ["**/*.{ts,mjs}"], languageOptions: { globals: globals.node } },
  {
    files: ["client/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    extends: [reactHooks.configs.flat.recommended],
  },
);
