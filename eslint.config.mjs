import next from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores(["**/.next/**", "**/dist/**", "**/next-env.d.ts", "**/src/generated/**", "playwright-report/**", "test-results/**"]),
  ...tseslint.configs.recommended,
  { files: ["apps/api/test/**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { "@next/next": next },
    rules: { ...next.configs.recommended.rules, ...next.configs["core-web-vitals"].rules },
    settings: { next: { rootDir: "apps/web/" } },
  },
]);
