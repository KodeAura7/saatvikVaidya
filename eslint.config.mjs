import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Turns off style rules that Prettier owns. Keep last.
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
    "docs/mockup/**",
    "docs/mockup-v2/**",
    "docs/mockup-v3/**",
    "playwright-report/**",
    "test-results/**",
    "coverage/**",
    "dist/**",
  ]),
]);

export default eslintConfig;
